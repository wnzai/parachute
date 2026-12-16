// Minimal CSS helpers: color parsing, contrast, declaration parsing and
// a tiny selector matcher for <style> blocks. Good enough to catch the
// tricks people use to hide text; not a full CSS engine.

export type RGBA = [number, number, number, number];

const NAMED: Record<string, string> = {
  white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', gray: '#808080', grey: '#808080',
  silver: '#c0c0c0', whitesmoke: '#f5f5f5', snow: '#fffafa', ivory: '#fffff0', ghostwhite: '#f8f8ff', floralwhite: '#fffaf0', linen: '#faf0e6',
  gainsboro: '#dcdcdc', lightgray: '#d3d3d3', lightgrey: '#d3d3d3', darkgray: '#a9a9a9', dimgray: '#696969', navy: '#000080', orange: '#ffa500',
  purple: '#800080', teal: '#008080', maroon: '#800000', olive: '#808000', lime: '#00ff00', aqua: '#00ffff', fuchsia: '#ff00ff', beige: '#f5f5dc',
  azure: '#f0ffff', mintcream: '#f5fffa', honeydew: '#f0fff0', aliceblue: '#f0f8ff', seashell: '#fff5ee', oldlace: '#fdf5e6', lavender: '#e6e6fa',
};

export function parseColor(v: string | undefined): RGBA | null {
  if (!v) return null;
  let s = v.trim().toLowerCase().replace(/\s*!important$/, '');
  if (s === 'transparent') return [0, 0, 0, 0];
  if (NAMED[s]) s = NAMED[s];
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = s.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const c = (x: string) => (x.endsWith('%') ? (parseFloat(x) * 255) / 100 : parseFloat(x));
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [c(m[1]), c(m[2]), c(m[3]), a];
  }
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const h = parseFloat(m[1]) / 360, sa = parseFloat(m[2]) / 100, l = parseFloat(m[3]) / 100;
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    const f = (n: number) => {
      const k = (n + h * 12) % 12;
      return 255 * (l - sa * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return [f(0), f(8), f(4), a];
  }
  return null;
}

function lum([r, g, b]: RGBA): number {
  const f = (c: number) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** composite fg over bg */
export function blend(fg: RGBA, bg: RGBA): RGBA {
  const a = fg[3];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
}

export function contrast(fg: RGBA, bg: RGBA): number {
  const f = blend(fg, bg);
  const a = lum(f), b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Contrast below this is effectively invisible text. WCAG minimum is 4.5. */
export const INVISIBLE_CONTRAST = 1.35;

export function parseDecls(style: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of style.replace(/\/\*[\s\S]*?\*\//g, '').split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const k = part.slice(0, i).trim().toLowerCase();
    const v = part.slice(i + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

/** Parse a length into px. em/rem assume 16px. Returns null if unknown. */
export function toPx(v: string | undefined, parentPx = 16): number | null {
  if (!v) return null;
  const s = v.trim().toLowerCase().replace(/\s*!important$/, '');
  if (s === '0') return 0;
  const m = s.match(/^(-?[\d.]+)(px|em|rem|pt|%|vw|vh)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  switch (m[2]) {
    case 'em': return n * parentPx;
    case 'rem': return n * 16;
    case 'pt': return (n * 4) / 3;
    case '%': return (n / 100) * parentPx;
    case 'vw': case 'vh': return n * 10;
    default: return n;
  }
}

// ---------------------------------------------------------------- selectors

export interface SimpleEl {
  tag: string;
  id?: string;
  classes: string[];
  attrs: Record<string, string>;
  parent?: SimpleEl;
}

interface Compound {
  tag?: string;
  id?: string;
  classes: string[];
  attrs: { name: string; value?: string }[];
}

export interface Rule {
  selectors: Compound[][]; // each selector is a descendant chain
  decls: Record<string, string>;
  order: number;
}

function parseCompound(s: string): Compound | null {
  const c: Compound = { classes: [], attrs: [] };
  const re = /([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:[~|^$*]?=["']?([^"'\]]*)["']?)?\]|(\*)|(:[\w-]+(?:\([^)]*\))?)/g;
  let m: RegExpExecArray | null;
  let consumed = 0;
  while ((m = re.exec(s))) {
    if (m.index !== consumed) return null;
    consumed = m.index + m[0].length;
    if (m[1]) c.tag = m[1].toLowerCase();
    else if (m[2]) c.id = m[2];
    else if (m[3]) c.classes.push(m[3]);
    else if (m[4]) c.attrs.push({ name: m[4].toLowerCase(), value: m[5] });
    else if (m[7]) {
      // pseudo-classes: ignore harmless structural ones, bail on state ones
      if (/^:(hover|focus|active|visited|focus-within|focus-visible|checked|target)/.test(m[7])) return null;
    }
  }
  if (consumed !== s.length) return null;
  return c;
}

export function parseStylesheet(css: string, startOrder = 0): Rule[] {
  const rules: Rule[] = [];
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // flatten @media blocks (treat as always applying) and skip other at-rules
  const re = /([^{}@]+|@media[^{]*\{|@[^{;]+(?:;|\{[^}]*\}))\s*\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  let order = startOrder;
  const flat = src.replace(/@media[^{]*\{/g, '').replace(/@(keyframes|font-face|supports|import)[^{;]*(\{(?:[^{}]|\{[^{}]*\})*\}|;)/g, '');
  while ((m = re.exec(flat))) {
    const selText = m[1].trim();
    if (selText.startsWith('@')) continue;
    const selectors: Compound[][] = [];
    for (const sel of selText.split(',')) {
      const parts = sel.trim().replace(/\s*>\s*/g, ' ').split(/\s+/).filter(Boolean);
      const chain = parts.map(parseCompound);
      if (chain.length && chain.every(Boolean)) selectors.push(chain as Compound[]);
    }
    if (selectors.length) rules.push({ selectors, decls: parseDecls(m[2]), order: order++ });
  }
  return rules;
}

function matchCompound(c: Compound, el: SimpleEl): boolean {
  if (c.tag && c.tag !== el.tag) return false;
  if (c.id && c.id !== el.id) return false;
  for (const k of c.classes) if (!el.classes.includes(k)) return false;
  for (const a of c.attrs) {
    if (!(a.name in el.attrs)) return false;
    if (a.value !== undefined && el.attrs[a.name] !== a.value) return false;
  }
  return true;
}

export function matches(chain: Compound[], el: SimpleEl): boolean {
  if (!matchCompound(chain[chain.length - 1], el)) return false;
  let i = chain.length - 2;
  let p = el.parent;
  while (i >= 0 && p) {
    if (matchCompound(chain[i], p)) i--;
    p = p.parent;
  }
  return i < 0;
}

export function specificity(chain: Compound[]): number {
  let s = 0;
  for (const c of chain) s += (c.id ? 10000 : 0) + (c.classes.length + c.attrs.length) * 100 + (c.tag ? 1 : 0);
  return s;
}
