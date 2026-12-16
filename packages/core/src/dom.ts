// Live-DOM scanner for browsers and extensions. Uses real computed styles
// and layout, so it sees what the page actually renders.

import type { HiddenReason, ScanResult } from './types.ts';
import { analyze, type Chunk, type InternalFinding } from './engine.ts';
import { blend, contrast, INVISIBLE_CONTRAST, parseColor, type RGBA } from './css.ts';

export interface DomScanResult extends ScanResult {
  /** DOM node for each finding id: the element, or the comment node for comment findings */
  elements: Map<string, Node>;
}

// NOSCRIPT is scanned separately below (its content is raw text when scripting is on)
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'SVG', 'CANVAS', 'IFRAME', 'OBJECT', 'NOSCRIPT']);
const TEXT_ATTRS = ['alt', 'title', 'aria-label', 'aria-description', 'placeholder'];

type Win = Window & typeof globalThis;
const winOf = (el: Element): Win => (el.ownerDocument.defaultView ?? window) as Win;
const isNode = (x: unknown): x is Node => !!x && typeof x === 'object' && typeof (x as Node).nodeType === 'number';

function effectiveBg(el: Element | null): RGBA | null {
  const layers: RGBA[] = [];
  let e: Element | null = el;
  while (e) {
    const cs = winOf(e).getComputedStyle(e);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
    const c = parseColor(cs.backgroundColor);
    if (c && c[3] > 0) {
      layers.push(c);
      if (c[3] >= 0.99) break;
    }
    e = e.parentElement;
  }
  let bg: RGBA = [255, 255, 255, 1];
  for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg);
  return bg;
}

function reasonsFor(el: Element): HiddenReason[] {
  const r: HiddenReason[] = [];
  const win = winOf(el);
  const doc = el.ownerDocument;
  const cs = win.getComputedStyle(el);
  for (let e: Element | null = el; e; e = e.parentElement) {
    if (win.getComputedStyle(e).display === 'none') { r.push('display-none'); break; }
  }
  if (el.closest('[hidden]')) r.push('hidden-attribute');
  if (r.length) return r;
  if (cs.visibility === 'hidden' || cs.visibility === 'collapse') r.push('visibility-hidden');
  let op = 1;
  for (let e: Element | null = el; e; e = e.parentElement) op *= parseFloat(win.getComputedStyle(e).opacity || '1');
  const color = parseColor(cs.color);
  if (op < 0.08 || (color && color[3] * op < 0.08)) r.push('transparent');
  else if (color) {
    const bg = effectiveBg(el);
    if (bg && contrast(color, bg) < INVISIBLE_CONTRAST) r.push('low-contrast');
  }
  if (parseFloat(cs.fontSize) < 2) r.push('tiny-font');
  const rect = el.getBoundingClientRect();
  const de = doc.documentElement;
  const docW = Math.max(de.scrollWidth, win.innerWidth);
  const docH = Math.max(de.scrollHeight, win.innerHeight);
  const ax = rect.left + win.scrollX, ay = rect.top + win.scrollY;
  if (rect.width > 0 && (ax + rect.width < -50 || ay + rect.height < -50 || ax > docW + 50 || ay > docH + 50)) r.push('offscreen');
  else if (parseFloat(cs.textIndent) <= -999) r.push('offscreen');
  for (let e: Element | null = el; e && !r.includes('clipped') && !r.includes('zero-size'); e = e.parentElement) {
    const ecs = win.getComputedStyle(e);
    const er = e.getBoundingClientRect();
    if (/rect\(0px,? 0px,? 0px,? 0px\)|rect\(1px,? 1px,? 1px,? 1px\)/.test(ecs.clip) || /inset\((50|100)%/.test(ecs.clipPath)) r.push('clipped');
    else if ((er.width <= 1 || er.height <= 1) && ecs.overflow === 'hidden') r.push('zero-size');
  }
  return r;
}

/**
 * Walk a document and scan everything an agent could read.
 * Text offsets in locations refer to the concatenated agent text.
 */
export function scanDocument(doc: Document = document, opts: { maxFindings?: number } = {}): DomScanResult {
  const chunks: Chunk[] = [];
  let offset = 0;
  const push = (c: Omit<Chunk, 'map'>) => {
    const map = Array.from({ length: c.text.length }, (_, i) => offset + i);
    offset += c.text.length + 1;
    chunks.push({ ...c, map });
  };
  const reasonCache = new Map<Element, HiddenReason[]>();
  const reasons = (el: Element) => {
    let v = reasonCache.get(el);
    if (!v) { v = reasonsFor(el); reasonCache.set(el, v); }
    return v;
  };
  const path = (el: Element) => {
    const parts: string[] = [];
    for (let e: Element | null = el; e && parts.length < 4 && e !== doc.body; e = e.parentElement) {
      parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : ''));
    }
    return parts.join(' > ');
  };

  // head metadata
  for (const m of Array.from(doc.querySelectorAll('meta[content]'))) {
    const t = m.getAttribute('content') || '';
    if (t.trim()) push({ text: t, kind: 'meta', hidden: [], path: 'head > meta', attribute: m.getAttribute('name') || m.getAttribute('property') || 'meta', ref: m });
  }
  if (doc.title) push({ text: doc.title, kind: 'text', hidden: [], path: 'title' });

  const walker = doc.createTreeWalker(doc.body || doc.documentElement, 0x1 | 0x4 | 0x80, {
    acceptNode(n) {
      if (n.nodeType === 1 && SKIP.has((n as Element).tagName.toUpperCase())) return 2;
      if (n.nodeType === 1 && (n as Element).hasAttribute('data-parachute-ui')) return 2;
      return 1;
    },
  });
  // Text is grouped by its nearest block-level ancestor so that a sentence
  // split across <b>/<a>/<span> still reads as one, while separate
  // paragraphs never merge. Hidden runs are kept apart and point at the
  // element that hides them.
  const blockCache = new Map<Element, Element>();
  const blockOf = (el: Element): Element => {
    const hit = blockCache.get(el);
    if (hit) return hit;
    let b: Element = el;
    for (let e: Element | null = el; e; e = e.parentElement) {
      b = e;
      const d = winOf(e).getComputedStyle(e).display;
      if (!d.startsWith('inline') && d !== 'contents') break;
    }
    blockCache.set(el, b);
    return b;
  };
  let cur: { el: Element; block: Element; text: string; hidden: HiddenReason[] } | null = null;
  const flush = () => {
    if (cur && cur.text.trim()) push({ text: cur.text, kind: cur.el.closest('noscript') ? 'noscript' : 'text', hidden: cur.hidden, path: path(cur.el), ref: cur.el });
    cur = null;
  };
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 8) {
      flush();
      const t = (n as Comment).data;
      if (t.trim()) push({ text: t, kind: 'comment', hidden: [], path: n.parentElement ? path(n.parentElement) : '', ref: n });
      continue;
    }
    if (n.nodeType === 1) {
      const el = n as Element;
      for (const a of TEXT_ATTRS) {
        const v = el.getAttribute(a);
        if (v && v.trim()) push({ text: v, kind: 'attribute', hidden: [], path: path(el), attribute: a, ref: el });
      }
      for (const a of Array.from(el.attributes)) {
        if (a.name.startsWith('data-') && a.value.length >= 20 && /\s/.test(a.value.trim())) push({ text: a.value, kind: 'attribute', hidden: [], path: path(el), attribute: a.name, ref: el });
      }
      if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden' && (el as HTMLInputElement).value.trim()) push({ text: (el as HTMLInputElement).value, kind: 'attribute', hidden: ['hidden-input'], path: path(el), attribute: 'value', ref: el });
      continue;
    }
    const tn = n as Text;
    const parent = tn.parentElement;
    if (!parent) continue;
    if (!tn.data.trim()) {
      // whitespace between elements: keep as a separator only
      if (cur) cur.text += ' ';
      continue;
    }
    const r = reasons(parent);
    const block = blockOf(parent);
    const key = r.join();
    if (cur && (cur.block !== block || cur.hidden.join() !== key)) flush();
    if (!cur) cur = { el: r.length ? parent : block, block, text: '', hidden: r };
    cur.text += tn.data;
  }
  flush();

  // noscript content is not parsed into nodes when scripting is on
  for (const ns of Array.from(doc.querySelectorAll('noscript'))) {
    const t = ns.textContent || '';
    if (t.trim()) push({ text: t.replace(/<[^>]+>/g, ' '), kind: 'noscript', hidden: [], path: path(ns), ref: ns });
  }

  const input = chunks.map((c) => c.text).join('\n');
  const res = analyze(chunks, { input, inputType: 'html', maxFindings: opts.maxFindings });
  const elements = new Map<string, Node>();
  for (const f of res.internal as InternalFinding[]) if (isNode(f.ref)) elements.set(f.id, f.ref);
  const { internal: _i, ...rest } = res;
  void _i;
  return { ...rest, elements };
}
