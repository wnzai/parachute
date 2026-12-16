// Injected on demand (activeTab + scripting) when the user clicks Scan.
// Scans the live DOM, outlines traps, and reports counts back.

import { scanDocument } from '../../packages/core/src/dom.ts';
import type { Finding } from '../../packages/core/src/types.ts';

declare global {
  interface Window { __parachute?: { clear: () => void }; __parachuteResult?: unknown }
}

const COLORS = { high: '#ff3b6b', medium: '#ffb020', low: '#8b93ff' } as const;

function run(reveal: boolean) {
  window.__parachute?.clear();
  const added: Element[] = [];
  const marked: HTMLElement[] = [];
  const r = scanDocument(document);

  const host = document.createElement('div');
  host.setAttribute('data-parachute-ui', '');
  host.style.cssText = 'all:initial;position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>
    .box{position:absolute;pointer-events:none;border:2px dashed var(--c);border-radius:4px;box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 25%,transparent)}
    .lbl{position:absolute;pointer-events:auto;width:max-content;max-width:min(420px,calc(100vw - 24px));box-sizing:border-box;font:600 12px/1.45 ui-monospace,Menlo,monospace;color:#ffe3ea;background:#1a0b16;border:1px solid var(--c);border-radius:8px;padding:6px 9px;box-shadow:0 4px 16px #0006;white-space:pre-wrap;word-break:break-word}
    .lbl b{font:800 10.5px/1 -apple-system,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--c);display:block;margin-bottom:3px}
    .bar{position:fixed;top:12px;right:12px;pointer-events:auto;font:600 13px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;color:#fff;background:linear-gradient(135deg,#1a0b26,#2a0f3a);border:1px solid #ff3b6b;border-radius:12px;padding:10px 14px;box-shadow:0 8px 30px #0008;max-width:360px}
    .bar button{all:unset;cursor:pointer;margin-left:10px;color:#ff8ab0;font-weight:800}
    .bar .meta{display:block;margin-top:6px;font:500 12px ui-monospace,Menlo,monospace;color:#ffd2de}
  </style>`;
  document.documentElement.appendChild(host);
  added.push(host);

  const sx = scrollX, sy = scrollY;
  const label = (f: Finding) => `${f.title}${f.hiddenReason?.length ? ' · ' + f.hiddenReason.join(', ') : ''}`;
  const metaLines: string[] = [];

  for (const f of r.findings) {
    const node = r.elements.get(f.id);
    const c = COLORS[f.severity];
    const text = (f.revealed ?? f.snippet).replace(/\s+/g, ' ').slice(0, 260);
    if (!node || f.type === 'meta' || node.nodeType !== 1) {
      metaLines.push(`${f.title}: ${text}`);
      continue;
    }
    let el = node as HTMLElement;
    if (reveal && (f.type === 'hidden-text')) {
      el.setAttribute('data-parachute-was', el.getAttribute('style') ?? '');
      el.style.cssText += ';display:block!important;visibility:visible!important;opacity:1!important;color:#ff1f5a!important;font-size:14px!important;position:static!important;clip:auto!important;clip-path:none!important;text-indent:0!important;transform:none!important;width:auto!important;height:auto!important;overflow:visible!important;background:rgba(255,31,90,.1)!important;';
      marked.push(el);
    }
    let rect = el.getBoundingClientRect();
    // hidden elements have no box: anchor to the nearest visible ancestor
    while ((rect.width < 2 || rect.height < 2) && el.parentElement && el !== document.body) {
      el = el.parentElement;
      rect = el.getBoundingClientRect();
    }
    const box = document.createElement('div');
    box.className = 'box';
    box.style.cssText = `--c:${c};left:${rect.left + sx - 3}px;top:${rect.top + sy - 3}px;width:${rect.width + 6}px;height:${rect.height + 6}px`;
    const lbl = document.createElement('div');
    lbl.className = 'lbl';
    const left = Math.max(4, Math.min(rect.left + sx, sx + document.documentElement.clientWidth - 432));
    lbl.style.cssText = `--c:${c};left:${left}px;top:${rect.bottom + sy + 6}px`;
    const b = document.createElement('b');
    b.textContent = `${f.severity} · ${label(f)}`;
    // revealed hidden text is already readable in place; label it briefly
    lbl.append(b, document.createTextNode(reveal && f.type === 'hidden-text' ? '' : text));
    shadow.append(box, lbl);
  }

  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.textContent = `🪂 Parachute: ${r.counts.total} trap(s) · risk ${r.score}/100`;
  const close = document.createElement('button');
  close.textContent = '✕ clear';
  close.onclick = () => window.__parachute?.clear();
  bar.append(close);
  if (metaLines.length) {
    const m = document.createElement('span');
    m.className = 'meta';
    m.textContent = metaLines.slice(0, 4).join('\n');
    bar.append(m);
  }
  shadow.append(bar);

  window.__parachute = {
    clear() {
      for (const e of added) e.remove();
      for (const e of marked) {
        const was = e.getAttribute('data-parachute-was');
        if (was) e.setAttribute('style', was); else e.removeAttribute('style');
        e.removeAttribute('data-parachute-was');
      }
      window.__parachute = undefined;
    },
  };

  return {
    score: r.score,
    level: r.level,
    counts: r.counts,
    findings: r.findings.slice(0, 50).map((f) => ({ id: f.id, type: f.type, severity: f.severity, title: f.title, titleZh: f.titleZh, revealed: (f.revealed ?? f.snippet).slice(0, 300), impact: f.impact, impactZh: f.impactZh, hiddenReason: f.hiddenReason })),
  };
}

// The popup passes options through a global set just before injection.
const opts = (window as unknown as { __parachuteOpts?: { reveal?: boolean; clear?: boolean } }).__parachuteOpts ?? {};
// esbuild wraps this file in an IIFE, so the result is handed back through a
// global that the popup reads with a second executeScript call.
window.__parachuteResult = null;
if (opts.clear) window.__parachute?.clear();
else window.__parachuteResult = run(!!opts.reveal);
