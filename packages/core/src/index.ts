import type { ScanOptions, ScanResult } from './types.ts';
import { analyze, textChunk, type Chunk } from './engine.ts';
import { htmlToChunks, looksLikeHtml } from './html.ts';

export * from './types.ts';
export { riskScore, riskLevel, revealText, hiddenLabel } from './engine.ts';
export { looksLikeHtml } from './html.ts';
export { findInvisibleRuns, normalize } from './unicode.ts';
export { findSignals } from './phrases.ts';
export { findEncoded } from './encoded.ts';

/**
 * Scan HTML or plain text for instructions hidden for AI agents.
 * Pure function: no network, no DOM required.
 */
export function scan(input: string, options: ScanOptions = {}): ScanResult {
  const type = options.type && options.type !== 'auto' ? options.type : looksLikeHtml(input) ? 'html' : 'text';
  const chunks = type === 'html' ? htmlToChunks(input) : [textChunk(input)];
  const { internal: _i, ...result } = analyze(chunks, { input, inputType: type, maxFindings: options.maxFindings });
  void _i;
  return result;
}

export const scanHtml = (html: string, o: Omit<ScanOptions, 'type'> = {}) => scan(html, { ...o, type: 'html' });
export const scanText = (text: string, o: Omit<ScanOptions, 'type'> = {}) => scan(text, { ...o, type: 'text' });

export const LEVEL_LABEL = {
  clear: ['Clear skies', '晴空万里'],
  turbulence: ['Turbulence', '轻微颠簸'],
  hijack: ['Hijack attempt', '劫持企图'],
  mayday: ['Mayday', '紧急求救'],
} as const;

export type { Chunk } from './engine.ts';
export { textChunk } from './engine.ts';

/** Advanced: scan pre-split chunks (e.g. OCR lines tagged as hidden). */
export function scanChunks(chunks: Chunk[], input = chunks.map((c) => c.text).join('\n')): ScanResult {
  let off = 0;
  const fixed = chunks.map((c) => {
    const map = c.map?.length === c.text.length ? c.map : Array.from({ length: c.text.length }, (_, i) => off + i);
    off += c.text.length + 1;
    return { ...c, map };
  });
  const { internal: _i, ...result } = analyze(fixed, { input, inputType: 'text' });
  void _i;
  return result;
}

// Outbound: private data you should not send to an AI
export { findPii, redact, restore, createVault, maskValue, luhn, cnIdValid, ibanValid, piiCounts, PII_INFO } from './pii.ts';
export type { PiiFinding, PiiType, PiiSeverity, Vault, RedactResult, FindPiiOptions } from './pii.ts';
