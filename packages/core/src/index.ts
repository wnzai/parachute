import type { ScanOptions, ScanResult } from './types.ts';
import { analyze, textChunk } from './engine.ts';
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
