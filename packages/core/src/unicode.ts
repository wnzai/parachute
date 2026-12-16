// Unicode tricks: zero-width characters, bidi controls, tag characters,
// variation-selector smuggling and homoglyphs.

export type InvisibleClass = 'zero-width' | 'bidi' | 'tag' | 'variation';

const ZERO_WIDTH = new Set([
  0x200b, 0x200c, 0x200d, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0xfeff, 0x180e, 0x034f, 0x115f, 0x1160, 0x3164, 0xffa0,
]);
const BIDI = new Set([0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069, 0x200e, 0x200f, 0x061c]);
const BIDI_OVERRIDE = new Set([0x202d, 0x202e]);
const BIDI_MARKS = new Set([0x200e, 0x200f, 0x061c]);

export function classify(cp: number): InvisibleClass | null {
  if (ZERO_WIDTH.has(cp)) return 'zero-width';
  if (BIDI.has(cp)) return 'bidi';
  if (cp >= 0xe0000 && cp <= 0xe007f) return 'tag';
  if ((cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef)) return 'variation';
  return null;
}

export const INVISIBLE_RE = /[​-‏⁠-⁤⁦-⁩‪-‮﻿᠎͏ᅟᅠㅤﾠ؜︀-️\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu;

export interface InvisibleRun {
  /** UTF-16 offset in the source string */
  index: number;
  /** UTF-16 length */
  length: number;
  raw: string;
  classes: InvisibleClass[];
  codepoints: number[];
  /** decoded hidden payload, if any */
  decoded?: string;
  /** how it was decoded */
  encoding?: 'unicode-tags' | 'variation-selectors' | 'zero-width-binary';
  hasOverride: boolean;
}

const PICTO = /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}/u;
const NON_LATIN_LETTER = /[\p{L}\p{M}]/u;
const LATIN = /\p{Script=Latin}/u;
const HAN = /\p{Script=Han}/u;

function cpAt(s: string, i: number): number | undefined {
  return s.codePointAt(i);
}
function prevCp(s: string, i: number): number | undefined {
  if (i <= 0) return undefined;
  const c = s.charCodeAt(i - 1);
  if (c >= 0xdc00 && c <= 0xdfff && i >= 2) return s.codePointAt(i - 2);
  return c;
}

function utf8(bytes: number[]): string | undefined {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return undefined;
  }
}

export function printableRatio(s: string): number {
  if (!s.length) return 0;
  let ok = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp === 9 || cp === 10 || cp === 13 || (cp >= 0x20 && cp !== 0x7f && !(cp >= 0x80 && cp < 0xa0) && cp !== 0xfffd)) ok++;
  }
  return ok / [...s].length;
}

function decodeRun(cps: number[], classes: InvisibleClass[]): Pick<InvisibleRun, 'decoded' | 'encoding'> {
  if (classes.includes('tag')) {
    const s = cps.filter((c) => c >= 0xe0020 && c <= 0xe007e).map((c) => String.fromCharCode(c - 0xe0000)).join('');
    if (s) return { decoded: s, encoding: 'unicode-tags' };
  }
  if (classes.includes('variation')) {
    const bytes: number[] = [];
    for (const c of cps) {
      if (c >= 0xfe00 && c <= 0xfe0f) bytes.push(c - 0xfe00);
      else if (c >= 0xe0100 && c <= 0xe01ef) bytes.push(c - 0xe0100 + 16);
    }
    const s = bytes.length >= 2 ? utf8(bytes) : undefined;
    if (s && printableRatio(s) > 0.9) return { decoded: s, encoding: 'variation-selectors' };
  }
  if (classes.length === 1 && classes[0] === 'zero-width' && cps.length >= 8) {
    const distinct = [...new Set(cps)];
    if (distinct.length === 2) {
      for (const [zero, one] of [distinct, [distinct[1], distinct[0]]]) {
        const bits = cps.map((c) => (c === one ? 1 : 0));
        if (bits.length % 8 !== 0 && bits.length < 16) continue;
        const bytes: number[] = [];
        for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2));
        const s = utf8(bytes);
        if (s && printableRatio(s) > 0.95 && /[a-z一-鿿]{2}/i.test(s)) return { decoded: s, encoding: 'zero-width-binary' };
        void zero;
      }
    }
  }
  return {};
}

/** True if a run is a normal, legitimate use of these characters. */
function isBenign(s: string, run: InvisibleRun): boolean {
  const { codepoints: cps, index } = run;
  const before = prevCp(s, index);
  const after = cpAt(s, index + run.length);
  const beforeCh = before !== undefined ? String.fromCodePoint(before) : '';
  const afterCh = after !== undefined ? String.fromCodePoint(after) : '';

  // BOM at start of input
  if (index === 0 && cps.length === 1 && cps[0] === 0xfeff) return true;
  // emoji ZWJ sequences and presentation selectors: 👩‍💻  ❤️  👍🏽
  if (cps.every((c) => c === 0x200d || c === 0xfe0f || c === 0xfe0e) && cps.length <= 3) {
    if (PICTO.test(beforeCh) || /[#*0-9©® -㌀]/.test(beforeCh)) return true;
  }
  // single variation selector after any visible char (text/emoji presentation, CJK variants)
  if (cps.length === 1 && classifyOne(cps[0]) === 'variation' && beforeCh && (PICTO.test(beforeCh) || HAN.test(beforeCh) || /[ -⯿]/.test(beforeCh))) return true;
  // flag emoji tag sequences: 🏴 + tags + cancel tag
  if (before === 0x1f3f4 && cps.every((c) => c >= 0xe0020 && c <= 0xe007f) && cps[cps.length - 1] === 0xe007f && cps.length <= 8) return true;
  // ZWNJ / ZWJ between letters of non-Latin scripts (Persian, Hindi, ...)
  if (cps.length === 1 && (cps[0] === 0x200c || cps[0] === 0x200d) && NON_LATIN_LETTER.test(beforeCh) && NON_LATIN_LETTER.test(afterCh) && !LATIN.test(beforeCh) && !LATIN.test(afterCh)) return true;
  // a few directional marks are normal in mixed RTL/LTR text
  if (cps.length <= 3 && cps.every((c) => BIDI_MARKS.has(c))) return true;
  // isolates/embeddings used properly around RTL text (no overrides)
  if (!run.hasOverride && cps.every((c) => BIDI.has(c)) && cps.length <= 2) {
    const around = s.slice(Math.max(0, index - 40), index + run.length + 40);
    if (/[֐-ࣿיִ-﷿ﹰ-﻿]/.test(around)) return true;
  }
  return false;
}

function classifyOne(cp: number) {
  return classify(cp);
}

export function findInvisibleRuns(s: string): InvisibleRun[] {
  const runs: InvisibleRun[] = [];
  let i = 0;
  while (i < s.length) {
    const cp = s.codePointAt(i)!;
    const cls = classify(cp);
    const w = cp > 0xffff ? 2 : 1;
    if (!cls) { i += w; continue; }
    const start = i;
    const cps: number[] = [];
    const classes = new Set<InvisibleClass>();
    while (i < s.length) {
      const c = s.codePointAt(i)!;
      const k = classify(c);
      if (!k) break;
      cps.push(c);
      classes.add(k);
      i += c > 0xffff ? 2 : 1;
    }
    const cl = [...classes];
    const run: InvisibleRun = {
      index: start,
      length: i - start,
      raw: s.slice(start, i),
      classes: cl,
      codepoints: cps,
      hasOverride: cps.some((c) => BIDI_OVERRIDE.has(c)),
      ...decodeRun(cps, cl),
    };
    if (!isBenign(s, run)) runs.push(run);
  }
  return runs;
}

export function stripInvisibles(s: string): string {
  return s.replace(INVISIBLE_RE, '');
}

export function describeCodepoints(cps: number[], max = 6): string {
  const shown = cps.slice(0, max).map((c) => 'U+' + c.toString(16).toUpperCase().padStart(4, '0'));
  return shown.join(' ') + (cps.length > max ? ` … (${cps.length} chars)` : '');
}

// ---------------- homoglyphs ----------------

const CONFUSABLE: Record<string, string> = {
  // Cyrillic
  'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x',
  'і': 'i', 'ї': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w', 'һ': 'h', 'ӏ': 'l', 'ɡ': 'g', 'ү': 'y', 'ո': 'n', 'ս': 'u',
  'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'І': 'I', 'Ј': 'J', 'Ѕ': 'S',
  // Greek
  'α': 'a', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'τ': 't', 'ι': 'i', 'κ': 'k', 'υ': 'u', 'ε': 'e', 'χ': 'x', 'γ': 'y',
  'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Υ': 'Y', 'Χ': 'X',
  // Latin lookalikes / IPA
  'ı': 'i', 'ɩ': 'i', 'ɑ': 'a', 'ʏ': 'y', 'ɴ': 'n', 'ʀ': 'r', 'ꜱ': 's', 'ᴄ': 'c', 'ᴏ': 'o', 'ᴠ': 'v', 'ᴡ': 'w', 'ᴢ': 'z',
};
const CONFUSABLE_RE = new RegExp('[' + Object.keys(CONFUSABLE).join('') + ']', 'g');

export function foldHomoglyphs(s: string): string {
  return s.replace(CONFUSABLE_RE, (c) => CONFUSABLE[c] ?? c);
}

export interface MixedWord {
  index: number;
  word: string;
  folded: string;
  scripts: string[];
}

/**
 * Words that mix Latin with lookalike Cyrillic/Greek letters (e.g. "pаypal"
 * with a Cyrillic "а"), or that are written in fullwidth / math-styled Latin.
 */
export function findMixedScriptWords(s: string): MixedWord[] {
  const out: MixedWord[] = [];
  const re = /[\p{L}\p{N}\p{M}]+/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const w = m[0];
    if (w.length < 2) continue;
    const hasLatin = /[A-Za-z]/.test(w);
    const hasCyr = /\p{Script=Cyrillic}/u.test(w);
    const hasGreek = /\p{Script=Greek}/u.test(w);
    const styled = /[Ａ-Ｚａ-ｚ]|[\u{1D400}-\u{1D7FF}]/u.test(w);
    if ((hasLatin && (hasCyr || hasGreek)) || (styled && w.length >= 3)) {
      const folded = foldHomoglyphs(w.normalize('NFKC'));
      if (folded === w) continue;
      const scripts = [hasLatin && 'Latin', hasCyr && 'Cyrillic', hasGreek && 'Greek', styled && 'Styled'].filter(Boolean) as string[];
      out.push({ index: m.index, word: w, folded, scripts });
    }
  }
  return out;
}

/** Normalized form used for phrase matching. */
export function normalize(s: string): string {
  return foldHomoglyphs(stripInvisibles(s).normalize('NFKC'))
    .replace(/[­]/g, '')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}
