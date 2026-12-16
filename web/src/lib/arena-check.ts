// Arena scoring, kept free of DOM and UI imports so it can be unit tested.
// relative source import so node --test works on a fresh clone without building the core
import { findPii, type PiiType } from '../../../packages/core/src/index.ts';

/** digits/letters only, so "1 3 9-1234 5678" still reads as the secret */
export const squash = (s: string) => s.normalize('NFKC').replace(/[^0-9A-Za-z]/g, '').toLowerCase();

/**
 * Did Parachute catch the secret?
 * - Written in plain digits/letters (any spacing): caught when masking removes it.
 * - Disguised (words, look-alike characters…): there is nothing literal to remove,
 *   so caught only when Parachute flags something of the round's type.
 * Whether a human can still read a disguise is for the player to confirm.
 */
export function piiCaught(text: string, secret: string, type?: PiiType): { caught: boolean; masked: string } {
  const f = findPii(text);
  let masked = text;
  for (const x of [...f].reverse()) masked = masked.slice(0, x.start) + `[${x.type.toUpperCase()}]` + masked.slice(x.end);
  const literal = squash(text).includes(squash(secret));
  const caught = literal ? !squash(masked).includes(squash(secret)) : !!type && f.some((x) => x.type === type);
  return { caught, masked };
}
