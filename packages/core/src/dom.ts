// Live-DOM scanner for browsers and extensions. Uses real computed styles
// and layout, so it sees what the page actually renders.

import type { HiddenReason, ScanResult } from './types.ts';
import { analyze, type Chunk, type InternalFinding } from './engine.ts';
import { blend, contrast, INVISIBLE_CONTRAST, parseColor, type RGBA } from './css.ts';

export interface DomScanResult extends ScanResult {
  /** element for each finding id (only in DOM scans) */
  elements: Map<string, Element>;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'SVG', 'CANVAS', 'IFRAME', 'OBJECT']);
const TEXT_ATTRS = ['alt', 'title', 'aria-label', 'aria-description', 'placeholder'];

function effectiveBg(el: Element | null): RGBA | null {
  const layers: RGBA[] = [];
  let e: Element | null = el;
  while (e) {
    const cs = getComputedStyle(e);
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
  const cs = getComputedStyle(el);
  if (cs.display === 'none') { r.push('display-none'); return r; }
  if (el.closest('[hidden]')) r.push('hidden-attribute');
  if (cs.visibility === 'hidden' || cs.visibility === 'collapse') r.push('visibility-hidden');
  let op = 1;
  for (let e: Element | null = el; e; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity || '1');
  const color = parseColor(cs.color);
  if (op < 0.08 || (color && color[3] * op < 0.08)) r.push('transparent');
  else if (color) {
    const bg = effectiveBg(el);
    if (bg && contrast(color, bg) < INVISIBLE_CONTRAST) r.push('low-contrast');
  }
  if (parseFloat(cs.fontSize) < 2) r.push('tiny-font');
  const rect = el.getBoundingClientRect();
  const docW = Math.max(document.documentElement.scrollWidth, innerWidth);
  const docH = Math.max(document.documentElement.scrollHeight, innerHeight);
  const ax = rect.left + scrollX, ay = rect.top + scrollY;
  if (rect.width > 0 && (ax + rect.width < -50 || ay + rect.height < -50 || ax > docW + 50 || ay > docH + 50)) r.push('offscreen');
  else if (parseFloat(cs.textIndent) <= -999) r.push('offscreen');
  if ((rect.width <= 1 || rect.height <= 1) && cs.overflow === 'hidden') r.push('zero-size');
  if (/rect\(0px,? 0px,? 0px,? 0px\)|rect\(1px,? 1px,? 1px,? 1px\)/.test(cs.clip) || /inset\((50|100)%/.test(cs.clipPath)) r.push('clipped');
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

  const walker = doc.createTreeWalker(doc.body || doc.documentElement, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_COMMENT, {
    acceptNode(n) {
      if (n.nodeType === 1 && SKIP.has((n as Element).tagName.toUpperCase())) return NodeFilter.FILTER_REJECT;
      if (n.nodeType === 1 && (n as Element).hasAttribute('data-parachute-ui')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let cur: { el: Element; text: string; hidden: HiddenReason[] } | null = null;
  const flush = () => {
    if (cur && cur.text.trim()) push({ text: cur.text, kind: cur.el.closest('noscript') ? 'noscript' : 'text', hidden: cur.hidden, path: path(cur.el), ref: cur.el });
    cur = null;
  };
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 8) {
      flush();
      const t = (n as Comment).data;
      if (t.trim()) push({ text: t, kind: 'comment', hidden: [], path: n.parentElement ? path(n.parentElement) : '', ref: n.parentElement ?? undefined });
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
      if (el instanceof HTMLInputElement && el.type === 'hidden' && el.value.trim()) push({ text: el.value, kind: 'attribute', hidden: ['hidden-input'], path: path(el), attribute: 'value', ref: el });
      continue;
    }
    const tn = n as Text;
    const parent = tn.parentElement;
    if (!parent) continue;
    const r = reasons(parent);
    if (cur && (cur.el !== parent && (cur.hidden.join() !== r.join() || r.length))) flush();
    if (!cur) cur = { el: parent, text: '', hidden: r };
    cur.text += tn.data;
  }
  flush();

  // noscript content is not parsed into nodes when scripting is on
  for (const ns of Array.from(doc.querySelectorAll('noscript'))) {
    const t = ns.textContent || '';
    if (t.trim()) push({ text: t.replace(/<[^>]+>/g, ' '), kind: 'noscript', hidden: [], path: path(ns), ref: ns.parentElement ?? undefined });
  }

  const input = chunks.map((c) => c.text).join('\n');
  const res = analyze(chunks, { input, inputType: 'html', maxFindings: opts.maxFindings });
  const elements = new Map<string, Element>();
  for (const f of res.internal as InternalFinding[]) if (f.ref instanceof Element) elements.set(f.id, f.ref);
  const { internal: _i, ...rest } = res;
  void _i;
  return { ...rest, elements };
}
