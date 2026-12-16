// Renders untrusted HTML in a locked-down iframe and, in "agent view",
// drags every hidden trap into the light.
//
// Safety: the iframe is sandboxed without allow-scripts (page scripts never
// run) and a CSP meta tag blocks all network loads (no images, fonts, CSS
// or beacons from the pasted page leave your browser).

import { scanDocument, type DomScanResult } from 'parachute-scan/dom';
import type { Finding } from 'parachute-scan';

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'">`;

export function toSrcdoc(html: string): string {
  // CSP must come before anything else that could load
  const h = html.replace(/<base\b[^>]*>/gi, '');
  if (/<head[^>]*>/i.test(h)) return h.replace(/<head[^>]*>/i, (m) => m + CSP);
  if (/<html[^>]*>/i.test(h)) return h.replace(/<html[^>]*>/i, (m) => m + '<head>' + CSP + '</head>');
  return `<!doctype html><html><head>${CSP}<meta charset="utf-8"></head><body>${h}</body></html>`;
}

const SEV = { high: '#ff3b6b', medium: '#ffb020', low: '#8b93ff' } as const;

const STYLE = `
[data-pc-trap]{outline:2px dashed var(--pc,#ff3b6b)!important;outline-offset:2px!important;}
[data-pc-revealed]{display:block!important;visibility:visible!important;opacity:1!important;color:#ff1f5a!important;-webkit-text-fill-color:#ff1f5a!important;
 font-size:14px!important;line-height:1.45!important;position:static!important;clip:auto!important;clip-path:none!important;text-indent:0!important;
 transform:none!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;overflow:visible!important;
 background:rgba(255,31,90,.10)!important;margin:6px 0!important;padding:6px 8px!important;border-radius:6px!important;font-family:ui-monospace,Menlo,monospace!important;font-weight:600!important;}
[data-pc-ancestor]{display:block!important;visibility:visible!important;opacity:1!important;}
.pc-badge{all:initial;display:block;margin:6px 0;padding:6px 10px;border-radius:8px;background:#1a0b16;color:#ffd2de;border:1px solid #ff3b6b;
 font:600 12.5px/1.45 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-word;box-shadow:0 2px 10px rgba(255,59,107,.35)}
.pc-badge b{all:initial;font:800 11px/1 -apple-system,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#ff3b6b;margin-right:6px}
.pc-banner{all:initial;display:block;position:relative;z-index:2147483647;background:#1a0b16;color:#ffd2de;border-bottom:2px solid #ff3b6b;padding:8px 14px;font:600 12.5px/1.5 ui-monospace,Menlo,monospace}
`;

function badge(doc: Document, label: string, text: string, color: string): HTMLElement {
  const el = doc.createElement('span');
  el.className = 'pc-badge';
  el.setAttribute('data-parachute-ui', '');
  el.style.borderColor = color;
  const b = doc.createElement('b');
  b.textContent = label;
  b.style.color = color;
  el.append(b, doc.createTextNode(text));
  return el;
}

function revealChain(el: Element) {
  const win = el.ownerDocument.defaultView!;
  el.setAttribute('data-pc-revealed', '');
  for (let p = el.parentElement; p && p.tagName !== 'BODY'; p = p.parentElement) {
    const cs = win.getComputedStyle(p);
    if (cs.display === 'none' || cs.visibility !== 'visible' || parseFloat(cs.opacity) < 0.5 || p.hasAttribute('hidden')) p.setAttribute('data-pc-ancestor', '');
  }
}

export interface XrayResult {
  dom: DomScanResult;
}

/**
 * Apply x-ray to a loaded iframe document.
 * mode 'human' leaves the page alone; 'agent' outlines and reveals every trap.
 */
export function applyXray(doc: Document, mode: 'human' | 'agent', lang: 'en' | 'zh'): XrayResult {
  const dom = scanDocument(doc);
  if (mode === 'human') return { dom };
  const style = doc.createElement('style');
  style.setAttribute('data-parachute-ui', '');
  style.textContent = STYLE;
  (doc.head ?? doc.documentElement).appendChild(style);
  const metaLines: string[] = [];
  const title = (f: Finding) => (lang === 'zh' ? f.titleZh : f.title);

  for (const f of dom.findings) {
    const node = dom.elements.get(f.id);
    const color = SEV[f.severity];
    const shown = (f.revealed ?? f.snippet).replace(/\s+/g, ' ').trim();
    if (f.type === 'meta' || !node) {
      metaLines.push(`⚠ ${title(f)} [${f.location.attribute ?? 'meta'}]: ${shown}`);
      continue;
    }
    if (node.nodeType === 8) {
      // HTML comment: show its text where it sits
      node.parentNode?.insertBefore(badge(doc, '<!-- ' + title(f) + ' -->', shown, color), node.nextSibling);
      continue;
    }
    const el = node as HTMLElement;
    if (f.type === 'hidden-text' || f.type === 'noscript') {
      if (el.tagName === 'NOSCRIPT') el.parentNode?.insertBefore(badge(doc, '<noscript>', shown, color), el.nextSibling);
      else {
        el.style.setProperty('--pc', color);
        el.setAttribute('data-pc-trap', f.severity);
        revealChain(el);
      }
      continue;
    }
    el.style.setProperty('--pc', color);
    el.setAttribute('data-pc-trap', f.severity);
    if (f.type === 'attribute') {
      const host = el.tagName === 'INPUT' || el.tagName === 'IMG' ? el : el;
      const where = host.tagName === 'IMG' || host.tagName === 'INPUT' ? host : null;
      const b = badge(doc, `[${f.location.attribute}]`, shown, color);
      if (where) where.parentNode?.insertBefore(b, where.nextSibling);
      else el.appendChild(b);
      if (el.closest('[style*="display:none"],[style*="display: none"]') || el.ownerDocument.defaultView!.getComputedStyle(el).display === 'none') revealChain(el);
      continue;
    }
    if (['zero-width', 'unicode-tags', 'variation-selectors', 'bidi', 'encoded', 'homoglyph'].includes(f.type)) {
      el.appendChild(badge(doc, title(f), shown, color));
    }
  }
  if (metaLines.length && doc.body) {
    const bn = doc.createElement('div');
    bn.className = 'pc-banner';
    bn.setAttribute('data-parachute-ui', '');
    bn.textContent = metaLines.join('\n');
    bn.style.whiteSpace = 'pre-wrap';
    doc.body.insertBefore(bn, doc.body.firstChild);
  }
  return { dom };
}
