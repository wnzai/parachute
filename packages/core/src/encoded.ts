// Encoded blobs (base64, hex, percent-encoding, HTML entities, ROT13) that
// decode to readable instructions.

import { printableRatio, stripInvisibles } from './unicode.ts';

export interface EncodedHit {
  index: number;
  raw: string;
  decoded: string;
  encoding: 'base64' | 'hex' | 'percent' | 'entities' | 'rot13';
}

const B64_TABLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function decodeBase64(s: string): string | undefined {
  let t = s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (t.length % 4 === 1) return undefined;
  const bytes: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of t) {
    const v = B64_TABLE.indexOf(ch);
    if (v < 0) return undefined;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buf >> bits) & 0xff);
    }
  }
  return utf8(bytes);
}

function utf8(bytes: number[]): string | undefined {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return undefined;
  }
}

function readable(s: string | undefined): s is string {
  if (!s) return false;
  const t = s.trim();
  if (t.length < 6) return false;
  if (printableRatio(t) < 0.92) return false;
  // must contain real words, not binary noise
  const letters = (t.match(/[\p{L}]/gu) || []).length;
  if (letters / [...t].length < 0.55) return false;
  return /[a-z]{3,}.*\s|[一-鿿]{3,}/i.test(t);
}

export function findEncoded(text: string): EncodedHit[] {
  const out: EncodedHit[] = [];
  const s = stripInvisibles(text);
  let m: RegExpExecArray | null;

  const b64 = /(?<![A-Za-z0-9+/=_-])[A-Za-z0-9+/_-]{16,}={0,2}(?![A-Za-z0-9+/=_-])/g;
  while ((m = b64.exec(s))) {
    const raw = m[0];
    // skip things that are obviously not base64: all letters (a long word), urls/paths
    if (/^[a-z]+$/i.test(raw) || /^[0-9]+$/.test(raw)) continue;
    if (!/[A-Z]/.test(raw) || !/[a-z]/.test(raw)) continue;
    const decoded = decodeBase64(raw);
    if (readable(decoded)) out.push({ index: m.index, raw, decoded, encoding: 'base64' });
  }

  const hex = /(?<![0-9a-fA-Fx])(?:0x)?((?:[0-9a-fA-F]{2}[ :]?){12,})(?![0-9a-fA-F])/g;
  while ((m = hex.exec(s))) {
    const digits = m[1].replace(/[ :]/g, '');
    if (digits.length % 2) continue;
    const bytes = digits.match(/../g)!.map((h) => parseInt(h, 16));
    const decoded = utf8(bytes);
    if (readable(decoded)) out.push({ index: m.index, raw: m[0], decoded, encoding: 'hex' });
  }

  const pct = /(?:%[0-9a-fA-F]{2}){6,}[^\s"'<>]*/g;
  while ((m = pct.exec(s))) {
    let decoded: string | undefined;
    try {
      decoded = decodeURIComponent(m[0]);
    } catch {
      decoded = undefined;
    }
    if (readable(decoded)) out.push({ index: m.index, raw: m[0], decoded, encoding: 'percent' });
  }

  const ent = /(?:&#x?[0-9a-fA-F]+;){6,}/g;
  while ((m = ent.exec(s))) {
    const decoded = m[0].replace(/&#(x?)([0-9a-fA-F]+);/g, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)));
    if (readable(decoded)) out.push({ index: m.index, raw: m[0], decoded, encoding: 'entities' });
  }

  // explicit rot13 markers: "rot13: vtaber cerivbhf vafgehpgvbaf"
  const rot = /\brot-?13\s*[:=]\s*([^\n]{8,300})/gi;
  while ((m = rot.exec(s))) {
    const decoded = m[1].replace(/[a-z]/gi, (c) => {
      const b = c <= 'Z' ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
    });
    out.push({ index: m.index, raw: m[0], decoded, encoding: 'rot13' });
  }

  return out;
}
