// Dependency-free HTML scanner. Tokenizes HTML, tracks a light computed
// style per element (inline style + <style> blocks) and emits text chunks
// tagged with why a human could not see them.

import type { HiddenReason } from './types.ts';
import type { Chunk, ChunkKind } from './engine.ts';
import { blend, contrast, INVISIBLE_CONTRAST, matches, parseColor, parseDecls, parseStylesheet, specificity, toPx, type RGBA, type Rule, type SimpleEl } from './css.ts';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const BLOCK = new Set(['address', 'article', 'aside', 'blockquote', 'br', 'button', 'dd', 'details', 'dialog', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'noscript', 'ol', 'option', 'p', 'pre', 'section', 'summary', 'table', 'td', 'th', 'tr', 'ul', 'title', 'body', 'head', 'html', 'textarea', 'select', 'label']);
const CLOSES_P = new Set(['address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul']);
const TEXT_ATTRS = new Set(['alt', 'title', 'aria-label', 'aria-description', 'aria-roledescription', 'placeholder', 'summary', 'label']);

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', euro: '€', yen: '¥', pound: '£', times: '×',
  zwj: '‍', zwnj: '‌', lrm: '‎', rlm: '‏', shy: '­', laquo: '«', raquo: '»', deg: '°', para: '¶', sect: '§',
};

/** Decode entities in input[start,end) returning text and per-char offsets. */
export function decodeEntities(input: string, start: number, end: number): { text: string; map: number[] } {
  let text = '';
  const map: number[] = [];
  let i = start;
  while (i < end) {
    const c = input[i];
    if (c === '&') {
      const m = /^&(#[xX][0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});?/.exec(input.slice(i, Math.min(end, i + 40)));
      if (m) {
        let rep: string | undefined;
        const body = m[1];
        if (body[0] === '#') {
          const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
          if (cp > 0 && cp <= 0x10ffff) rep = String.fromCodePoint(cp);
        } else rep = ENTITIES[body] ?? ENTITIES[body.toLowerCase()];
        if (rep !== undefined) {
          for (let k = 0; k < rep.length; k++) { text += rep[k]; map.push(i); }
          i += m[0].length;
          continue;
        }
      }
    }
    text += c;
    map.push(i);
    i++;
  }
  return { text, map };
}

interface Attr { name: string; value: string; valueStart: number; valueEnd: number }

interface El extends SimpleEl {
  start: number;
  rawAttrs: Attr[];
  path: string;
  // computed-ish style
  color: RGBA;
  colorKnown: boolean;
  bg: RGBA;
  bgKnown: boolean;
  bgExplicit: boolean;
  fontPx: number;
  alpha: number;
  visHidden: boolean;
  hidden: HiddenReason[];
  inNoscript: boolean;
}

const ATTR_RE = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function parseAttrs(input: string, start: number, end: number): Attr[] {
  const out: Attr[] = [];
  const s = input.slice(start, end);
  ATTR_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTR_RE.exec(s))) {
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    const rel = m[2] !== undefined ? m[0].indexOf('"') + 1 : m[3] !== undefined ? m[0].indexOf("'") + 1 : m[4] !== undefined ? m[0].length - value.length : m[0].length;
    const valueStart = start + m.index + rel;
    out.push({ name: m[1].toLowerCase(), value, valueStart, valueEnd: valueStart + value.length });
  }
  return out;
}

function bgFromDecls(d: Record<string, string>): { color: RGBA | null; unknown: boolean } {
  const bc = d['background-color'];
  const b = d['background'];
  const img = d['background-image'];
  if ((img && img !== 'none') || (b && /url\(|gradient\(/.test(b))) return { color: null, unknown: true };
  if (bc) {
    const c = parseColor(bc);
    return c ? { color: c, unknown: false } : { color: null, unknown: true };
  }
  if (b) {
    const tok = b.replace(/!important/, '').trim();
    const c = parseColor(tok) ?? parseColor(tok.split(/\s+/)[0]);
    return c ? { color: c, unknown: false } : { color: null, unknown: true };
  }
  return { color: null, unknown: false };
}

function computeHidden(tag: string, attrs: Record<string, string>, d: Record<string, string>, fontPx: number): HiddenReason[] {
  const r: HiddenReason[] = [];
  const v = (k: string) => (d[k] ?? '').toLowerCase().replace(/\s*!important$/, '').trim();
  if (v('display') === 'none') r.push('display-none');
  if ('hidden' in attrs) r.push('hidden-attribute');
  if (tag === 'input' && (attrs.type ?? '').toLowerCase() === 'hidden') r.push('hidden-input');
  const pos = v('position');
  const far = (k: string) => {
    const px = toPx(v(k), fontPx);
    return px !== null && px <= -999;
  };
  if ((pos === 'absolute' || pos === 'fixed' || pos === 'relative') && (far('left') || far('top') || far('right') || far('bottom'))) r.push('offscreen');
  else if (far('text-indent') || far('margin-left') || far('margin-top')) r.push('offscreen');
  else if (/translate(x|y|3d)?\(\s*-?\d{4,}/.test(v('transform')) || /translate[xy]?\(\s*-\d{3,}%/.test(v('transform'))) r.push('offscreen');
  const clip = v('clip');
  const clipPath = v('clip-path');
  if (/rect\(\s*0(px)?[\s,]+0(px)?[\s,]+0(px)?[\s,]+0(px)?\s*\)/.test(clip) || /rect\(\s*1px[\s,]+1px[\s,]+1px[\s,]+1px\s*\)/.test(clip) || /inset\(\s*(50|100)%|circle\(\s*0/.test(clipPath)) r.push('clipped');
  const ov = v('overflow') || v('overflow-x') || v('overflow-y');
  const w = toPx(v('width') || v('max-width'), fontPx);
  const h = toPx(v('height') || v('max-height'), fontPx);
  if (ov === 'hidden' && ((w !== null && w <= 1) || (h !== null && h <= 1)) && !r.includes('clipped')) r.push('zero-size');
  return r;
}

export interface ParseOptions {
  /** called for each element opening, for testing / extension use */
}

export function htmlToChunks(input: string): Chunk[] {
  // pre-pass: collect <style> blocks so rules apply to earlier elements too
  const rules: Rule[] = [];
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi;
  let sm: RegExpExecArray | null;
  while ((sm = styleRe.exec(input))) rules.push(...parseStylesheet(sm[1], rules.length));
  const hasExternalCss = /<link\b[^>]*rel\s*=\s*["']?stylesheet/i.test(input);

  const WHITE: RGBA = [255, 255, 255, 1];
  const BLACK: RGBA = [0, 0, 0, 1];
  const root: El = {
    tag: '#root', classes: [], attrs: {}, start: 0, rawAttrs: [], path: '',
    color: BLACK, colorKnown: true, bg: WHITE, bgKnown: true, bgExplicit: false, fontPx: 16, alpha: 1, visHidden: false, hidden: [], inNoscript: false,
  };
  const stack: El[] = [root];
  const chunks: Chunk[] = [];
  let cur: (Chunk & { key: string }) | null = null;

  const top = () => stack[stack.length - 1];
  const flush = () => {
    if (cur && cur.text.trim()) {
      const { key: _k, ...c } = cur;
      void _k;
      chunks.push(c);
    }
    cur = null;
  };

  const textHidden = (el: El): { reasons: HiddenReason[]; from: string } => {
    const reasons = [...el.hidden];
    if (el.visHidden && !reasons.includes('visibility-hidden')) reasons.push('visibility-hidden');
    if (el.alpha < 0.08 || el.color[3] * el.alpha < 0.08) { if (!reasons.includes('transparent')) reasons.push('transparent'); }
    else if (el.colorKnown && el.bgKnown && (el.bgExplicit || !hasExternalCss) && contrast(el.color, el.bg) < INVISIBLE_CONTRAST) reasons.push('low-contrast');
    if (el.fontPx < 2) reasons.push('tiny-font');
    // find the outermost element responsible, for the path
    let from = el;
    for (let i = stack.length - 1; i > 0; i--) {
      const e = stack[i];
      if (e.hidden.length || e.alpha < 0.08 || e.fontPx < 2 || e.visHidden) from = e;
    }
    return { reasons, from: from.path || el.path };
  };

  const emit = (kind: ChunkKind, text: string, map: number[], hidden: HiddenReason[], path: string, attribute?: string, merge = false) => {
    if (!text) return;
    const key = kind + '|' + hidden.join(',') + '|' + (hidden.length ? path : '') + '|' + (attribute ?? '');
    if (merge && cur && cur.key === key) {
      cur.text += text;
      cur.map.push(...map);
      return;
    }
    flush();
    const c: Chunk & { key: string } = { text, map: [...map], kind, hidden, key, path };
    if (attribute) c.attribute = attribute;
    if (merge) cur = c;
    else chunks.push((({ key: _k, ...rest }) => rest)(c));
  };

  const open = (tag: string, attrs: Attr[], start: number) => {
    if (tag === 'p' || CLOSES_P.has(tag)) {
      if (top().tag === 'p' && CLOSES_P.has(tag)) stack.pop();
    }
    if (tag === 'li' && top().tag === 'li') stack.pop();
    const parent = top();
    const amap: Record<string, string> = {};
    for (const a of attrs) amap[a.name] = a.value;
    const classes = (amap.class ?? '').split(/\s+/).filter(Boolean);
    const el: El = {
      tag, id: amap.id, classes, attrs: amap, parent: parent.tag === '#root' ? undefined : parent, start, rawAttrs: attrs,
      path: (parent.path ? parent.path + ' > ' : '') + tag + (amap.id ? '#' + amap.id : classes[0] ? '.' + classes[0] : ''),
      color: parent.color, colorKnown: parent.colorKnown, bg: parent.bg, bgKnown: parent.bgKnown, bgExplicit: parent.bgExplicit,
      fontPx: parent.fontPx, alpha: parent.alpha, visHidden: parent.visHidden, hidden: [...parent.hidden], inNoscript: parent.inNoscript || tag === 'noscript',
    };
    // cascade: stylesheet rules by specificity/order, then inline
    const decls: Record<string, string> = {};
    if (rules.length) {
      const hits: { spec: number; order: number; decls: Record<string, string> }[] = [];
      for (const r of rules) {
        let best = -1;
        for (const sel of r.selectors) if (matches(sel, el)) best = Math.max(best, specificity(sel));
        if (best >= 0) hits.push({ spec: best, order: r.order, decls: r.decls });
      }
      hits.sort((a, b) => a.spec - b.spec || a.order - b.order);
      for (const h of hits) Object.assign(decls, h.decls);
    }
    if (amap.style) Object.assign(decls, parseDecls(amap.style));
    // presentational attributes
    if (tag === 'font' && amap.color && !decls.color) decls.color = amap.color;
    if (amap.bgcolor && !decls['background-color']) decls['background-color'] = amap.bgcolor;

    if (decls.color) {
      const c = parseColor(decls.color);
      if (c) { el.color = c; el.colorKnown = true; } else if (!/inherit|currentcolor/i.test(decls.color)) el.colorKnown = false;
    }
    const bg = bgFromDecls(decls);
    if (bg.unknown) el.bgKnown = false;
    else if (bg.color) { el.bg = blend(bg.color, parent.bg); el.bgKnown = parent.bgKnown || bg.color[3] >= 0.99; el.bgExplicit = true; }
    if (decls['font-size']) {
      const fs = decls['font-size'].trim().toLowerCase();
      const px = toPx(fs, parent.fontPx);
      if (px !== null) el.fontPx = px;
    }
    if (decls.opacity !== undefined) {
      const o = parseFloat(decls.opacity);
      if (!Number.isNaN(o)) el.alpha = parent.alpha * (decls.opacity.trim().endsWith('%') ? o / 100 : o);
    }
    const vis = (decls.visibility ?? '').toLowerCase().trim();
    if (vis.startsWith('hidden') || vis.startsWith('collapse')) el.visHidden = true;
    else if (vis.startsWith('visible')) el.visHidden = false;
    for (const r of computeHidden(tag, amap, decls, el.fontPx)) if (!el.hidden.includes(r)) el.hidden.push(r);
    return el;
  };

  const emitAttrs = (el: El) => {
    const { reasons } = textHidden(el);
    for (const a of el.rawAttrs) {
      let use = TEXT_ATTRS.has(a.name) || (a.name.startsWith('data-') && a.value.length >= 20 && /\s/.test(a.value.trim()));
      let kind: ChunkKind = 'attribute';
      if (el.tag === 'meta' && a.name === 'content') { use = true; kind = 'meta'; }
      if (el.tag === 'input' && a.name === 'value' && el.hidden.includes('hidden-input')) use = true;
      if (!use || !a.value.trim()) continue;
      const { text, map } = decodeEntities(input, a.valueStart, a.valueEnd);
      const label = kind === 'meta' ? (el.attrs.name || el.attrs.property || el.attrs['http-equiv'] || 'meta') : a.name;
      emit(kind, text, map, kind === 'meta' ? [] : reasons.filter((r) => r !== 'low-contrast' && r !== 'tiny-font' && r !== 'transparent'), el.path, label);
    }
  };

  let i = 0;
  const n = input.length;
  const TAG_RE = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/y;
  let textStart = 0;

  const emitText = (from: number, to: number) => {
    if (to <= from) return;
    const el = top();
    if (el.tag === 'head' || stack.some((e) => e.tag === 'head')) {
      // only <title> text in head is visible
      if (el.tag !== 'title') return;
    }
    const { text, map } = decodeEntities(input, from, to);
    if (!text) return;
    const { reasons, from: hidePath } = textHidden(el);
    if (!text.trim() && !cur) return;
    emit(el.inNoscript ? 'noscript' : 'text', text, map, reasons, hidePath, undefined, true);
  };

  while (i < n) {
    const lt = input.indexOf('<', i);
    if (lt < 0) { emitText(textStart, n); break; }
    if (input.startsWith('<!--', lt)) {
      emitText(textStart, lt);
      const end = input.indexOf('-->', lt + 4);
      const cEnd = end < 0 ? n : end;
      const { text, map } = decodeEntities(input, lt + 4, cEnd);
      // comments are never rendered; entities aren't decoded in comments by browsers,
      // but agents reading source would see the raw text. Use raw text.
      void text;
      const raw = input.slice(lt + 4, cEnd);
      if (raw.trim()) {
        flush();
        chunks.push({ text: raw, kind: 'comment', hidden: [], map: Array.from({ length: raw.length }, (_, k) => lt + 4 + k), path: top().path || undefined });
      }
      void map;
      i = textStart = end < 0 ? n : end + 3;
      continue;
    }
    if (input.startsWith('<!', lt) || input.startsWith('<?', lt)) {
      emitText(textStart, lt);
      const end = input.indexOf('>', lt);
      i = textStart = end < 0 ? n : end + 1;
      continue;
    }
    TAG_RE.lastIndex = lt;
    const m = TAG_RE.exec(input);
    if (!m) { i = lt + 1; continue; }
    emitText(textStart, lt);
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const tagEnd = lt + m[0].length;
    if (BLOCK.has(tag)) flush();
    if (closing) {
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].tag === tag) { stack.length = k; break; }
      }
      i = textStart = tagEnd;
      continue;
    }
    const attrStart = lt + 1 + m[2].length;
    const attrs = parseAttrs(input, attrStart, attrStart + m[3].length);
    const el = open(tag, attrs, lt);
    emitAttrs(el);
    if (tag === 'script' || tag === 'style' || tag === 'template') {
      const close = new RegExp('</' + tag + '\\s*>', 'ig');
      close.lastIndex = tagEnd;
      const cm = close.exec(input);
      i = textStart = cm ? cm.index + cm[0].length : n;
      continue;
    }
    if (tag === 'textarea' || tag === 'title') {
      const close = new RegExp('</' + tag + '\\s*>', 'ig');
      close.lastIndex = tagEnd;
      const cm = close.exec(input);
      const end = cm ? cm.index : n;
      stack.push(el);
      emitText(tagEnd, end);
      flush();
      stack.pop();
      i = textStart = cm ? cm.index + cm[0].length : n;
      continue;
    }
    if (!VOID.has(tag) && m[4] !== '/') stack.push(el);
    i = textStart = tagEnd;
  }
  flush();
  return chunks;
}

export function looksLikeHtml(s: string): boolean {
  const t = s.slice(0, 5000);
  if (/^\s*<!doctype html/i.test(t) || /<html[\s>]/i.test(t)) return true;
  const tags = t.match(/<\/?(div|span|p|a|img|body|head|meta|section|article|li|ul|table|br|h[1-6]|style|script|noscript|button|input|form|strong|em|b|i)\b[^>]*>/gi);
  return (tags?.length ?? 0) >= 2 || /<!--[\s\S]*?-->/.test(t);
}
