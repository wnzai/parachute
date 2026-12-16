// Screenshot redaction: OCR the image locally, find private data in the
// recognised text, and turn each hit into a cover box drawn over the exact
// characters. Uses the same self-hosted tesseract worker as the scanner.

import { findPii, PII_INFO, type PiiFinding, type PiiType } from 'parachute-scan';
import { getWorker, loadCanvas, type Box } from './ocr';

export interface Word { text: string; bbox: Box }
export interface Cover { id: number; bbox: Box; type: string; label: string; labelZh: string; manual?: boolean }
export interface ImageRedaction {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  words: Word[];
  covers: Cover[];
  findings: Pick<PiiFinding, 'type' | 'label' | 'labelZh'>[];
}

type Progress = (label: string, pct: number) => void;

const union = (bs: Box[]): Box => ({
  x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)),
  x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)),
});
const pad = (b: Box, p: number, W: number, H: number): Box => ({ x0: Math.max(0, b.x0 - p), y0: Math.max(0, b.y0 - p), x1: Math.min(W, b.x1 + p), y1: Math.min(H, b.y1 + p) });

let nextId = 1;
export const newCoverId = () => nextId++;

interface Line { chars: string[]; boxes: (Box | null)[]; words: Word[] }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function linesFrom(data: any): Line[] {
  const out: Line[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) {
    const line: Line = { chars: [], boxes: [], words: [] };
    let prevCjk = false;
    for (const w of l.words ?? []) {
      const text = String(w.text ?? '');
      if (!text.trim()) continue;
      line.words.push({ text, bbox: w.bbox });
      const cjk = /^[　-鿿＀-￯]/.test(text);
      // tesseract splits Chinese into one word per character: don't add spaces between them
      if (line.chars.length && !(cjk && prevCjk)) { line.chars.push(' '); line.boxes.push(null); }
      prevCjk = /[　-鿿＀-￯]$/.test(text);
      const syms = (w.symbols ?? []).filter((s: { text?: string }) => s.text);
      const symText = syms.map((s: { text: string }) => s.text).join('');
      if (symText === text) {
        for (const s of syms) for (const c of [...String(s.text)]) { line.chars.push(c); line.boxes.push(s.bbox); }
      } else {
        // no per-symbol boxes: split the word box evenly
        const cs = [...text];
        const { x0, x1, y0, y1 } = w.bbox;
        cs.forEach((c, i) => { line.chars.push(c); line.boxes.push({ x0: x0 + ((x1 - x0) * i) / cs.length, x1: x0 + ((x1 - x0) * (i + 1)) / cs.length, y0, y1 }); });
      }
    }
    if (line.chars.length) out.push(line);
  }
  return out;
}

// Values after these labels are covered in screenshots even when OCR misreads
// a digit and the checksum fails: a dropped digit is still a leaked card.
const LABELS: [RegExp, PiiType][] = [
  [/^(?:card(?: number| no\.?)?|bank card|卡号|银行卡号?|信用卡号?)$/i, 'bank-card'],
  [/^(?:id(?: number| no\.?)?|身份证(?:号码?)?|证件号(?:码)?)$/i, 'cn-id'],
  [/^(?:phone|tel|mobile|cell|手机(?:号码?)?|电话|联系电话|联系方式)$/i, 'phone'],
  [/^(?:passport(?: no\.?)?|护照(?:号码?)?)$/i, 'passport'],
  [/^(?:account(?: number| no\.?)?|账号|账户|iban)$/i, 'iban'],
  [/^(?:password|passwd|pwd|密码|口令)$/i, 'password'],
  [/^(?:api[ _-]?key|secret|token|access key|密钥|秘钥|令牌)$/i, 'api-key'],
  [/^(?:验证码|校验码|code|otp|verification code)$/i, 'otp'],
  [/^(?:address|addr|地址|住址|收货地址)$/i, 'address'],
];
const DASHES = /[‐-―−﹘﹣－]/;

/**
 * Find hits in a line. Tries the text as read, then an OCR-cleaned copy
 * (dashes normalised, doubled dashes and spaces inside numbers dropped),
 * then labelled values. Each variant keeps a map back to character boxes.
 */
function hitsFor(line: Line): { f: Pick<PiiFinding, 'type' | 'label' | 'labelZh'>; boxes: Box[] }[] {
  const out: { f: Pick<PiiFinding, 'type' | 'label' | 'labelZh'>; boxes: Box[] }[] = [];
  const chars = line.chars;
  const boxesOf = (map: number[], a: number, b: number) => {
    const bs: Box[] = [];
    for (let k = a; k < b; k++) { const bx = line.boxes[map[k]]; if (bx) bs.push(bx); }
    return bs;
  };
  const clean: string[] = [];
  const cmap: number[] = [];
  chars.forEach((c0, i) => {
    const c = DASHES.test(c0) ? '-' : c0;
    const prev = clean[clean.length - 1];
    if (c === '-' && prev === '-') return;
    if (c === ' ' && /[\dA-Za-z]/.test(chars[i - 1] ?? '') && /[\dA-Za-z]/.test(chars[i + 1] ?? '') && (/\d/.test(chars[i - 1]) || /\d/.test(chars[i + 1]))) return;
    clean.push(c);
    cmap.push(i);
  });
  const variants: [string, number[]][] = [[chars.join(''), chars.map((_, i) => i)], [clean.join(''), cmap]];
  for (const [text, map] of variants) {
    for (const f of findPii(text)) {
      const bs = boxesOf(map, f.start, f.end);
      if (bs.length) out.push({ f, boxes: bs });
    }
  }
  // labelled values: "Card: 4111 1111 111 1111" even if OCR dropped a digit
  const text = chars.join('');
  const m = /^\s*([^:：=]{1,24}?)\s*[:：=]\s*(\S.*?)\s*$/.exec(text);
  if (m) {
    const hit = LABELS.find(([re]) => re.test(m[1].trim()));
    if (hit && (/\d/.test(m[2]) || hit[1] === 'password' || hit[1] === 'api-key' || hit[1] === 'address')) {
      const start = text.indexOf(m[2], m[1].length);
      const bs = boxesOf(chars.map((_, i) => i), start, start + m[2].length);
      const info = PII_INFO[hit[1]];
      if (bs.length) out.push({ f: { type: hit[1], label: info.label, labelZh: info.labelZh }, boxes: bs });
    }
  }
  return out;
}

/**
 * Chat bubbles, colored buttons and dark mode confuse tesseract's layout
 * analysis (a green bubble is treated as a picture and skipped). Convert to
 * black text on white first: per-tile contrast threshold, inverting tiles
 * whose background is darker than the text. Small screenshots are upscaled.
 */
function binarize(src: HTMLCanvasElement): { canvas: HTMLCanvasElement; scale: number } {
  const scale = Math.max(src.width, src.height) < 1600 ? 2 : 1;
  const W = src.width * scale, H = src.height * scale;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const L = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) L[p] = (d[p * 4] * 54 + d[p * 4 + 1] * 183 + d[p * 4 + 2] * 19) >> 8;
  const T = 32 * scale;
  const tw = Math.ceil(W / T), th = Math.ceil(H / T);
  const bgOf = new Uint8Array(tw * th);
  const thrOf = new Uint8Array(tw * th);
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const hist = new Uint32Array(256);
    for (let y = ty * T; y < Math.min(H, (ty + 1) * T); y++) for (let x = tx * T; x < Math.min(W, (tx + 1) * T); x++) hist[L[y * W + x]]++;
    let mode = 0;
    for (let v = 1; v < 256; v++) if (hist[v] > hist[mode]) mode = v;
    bgOf[ty * tw + tx] = mode;
  }
  // threshold halfway between the local background and full contrast
  for (let i = 0; i < tw * th; i++) thrOf[i] = bgOf[i] >= 128 ? Math.max(0, bgOf[i] - 70) : Math.min(255, bgOf[i] + 70);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((y / T) | 0) * tw + ((x / T) | 0);
    const v = L[y * W + x];
    const ink = bgOf[i] >= 128 ? v < thrOf[i] : v > thrOf[i];
    const o = ink ? 0 : 255;
    const p = (y * W + x) * 4;
    d[p] = d[p + 1] = d[p + 2] = o;
    d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: c, scale };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function scaleBoxes(node: any, k: number) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const n of node) scaleBoxes(n, k); return; }
  for (const [key, v] of Object.entries(node)) {
    if (key === 'bbox' && v && typeof v === 'object') {
      const b = v as Box;
      b.x0 *= k; b.x1 *= k; b.y0 *= k; b.y1 *= k;
    } else if (key === 'blocks' || key === 'paragraphs' || key === 'lines' || key === 'words' || key === 'symbols') scaleBoxes(v, k);
  }
}

const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export async function redactImage(file: Blob, opts: { chinese: boolean; onProgress?: Progress }): Promise<ImageRedaction> {
  const langs = opts.chinese ? 'eng+chi_sim' : 'eng';
  const worker = await getWorker(langs, opts.onProgress);
  const canvas = await loadCanvas(file, 3200);
  opts.onProgress?.('recognizing text', 0);
  const { canvas: bin, scale } = binarize(canvas);
  const r = await worker.recognize(bin, {}, { blocks: true, text: true });
  if (scale !== 1) scaleBoxes(r.data, 1 / scale);
  const lines = linesFrom(r.data);
  const W = canvas.width, H = canvas.height;
  const covers: Cover[] = [];
  const findings: ImageRedaction['findings'] = [];
  for (const line of lines) {
    for (const { f, boxes } of hitsFor(line)) {
      const h = Math.max(...boxes.map((b) => b.y1 - b.y0));
      const bbox = pad(union(boxes), Math.max(2, Math.round(h * 0.18)), W, H);
      if (covers.some((c) => overlap(c.bbox, bbox))) {
        // merge with an existing cover from the other variant
        const c = covers.find((c) => overlap(c.bbox, bbox))!;
        c.bbox = union([c.bbox, bbox]);
        // keep the more specific type (PII_INFO is ordered by priority)
        const rank = (t: string) => Object.keys(PII_INFO).indexOf(t);
        if (rank(f.type) < rank(c.type)) {
          const fi = findings.findIndex((x) => x.type === c.type && x.label === c.label);
          Object.assign(c, { type: f.type, label: f.label, labelZh: f.labelZh });
          if (fi >= 0) findings[fi] = f;
        }
        continue;
      }
      covers.push({ id: newCoverId(), bbox, type: f.type, label: f.label, labelZh: f.labelZh });
      findings.push(f);
    }
  }
  return { canvas, width: W, height: H, words: lines.flatMap((l) => l.words), covers, findings };
}

/** Draw the image with covers burned in. Returns a new canvas; pixels under covers are destroyed. */
export function renderRedacted(src: HTMLCanvasElement, covers: Cover[], style: 'solid' | 'mosaic'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  for (const { bbox } of covers) {
    const x = Math.floor(bbox.x0), y = Math.floor(bbox.y0);
    const w = Math.ceil(bbox.x1 - bbox.x0), h = Math.ceil(bbox.y1 - bbox.y0);
    if (w < 1 || h < 1) continue;
    if (style === 'solid') {
      ctx.fillStyle = '#111318';
      ctx.fillRect(x, y, w, h);
      continue;
    }
    // mosaic: large cells, plus noise per cell so small text can't be recovered from averages
    const cell = Math.max(10, Math.round(Math.min(h, 60) / 2));
    const img = ctx.getImageData(x, y, w, h);
    const d = img.data;
    let seed = (x * 73856093) ^ (y * 19349663);
    const rnd = () => ((seed = (seed * 16807 + 11) % 2147483647) / 2147483647);
    for (let cy = 0; cy < h; cy += cell) for (let cx = 0; cx < w; cx += cell) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = cy; yy < Math.min(h, cy + cell); yy++) for (let xx = cx; xx < Math.min(w, cx + cell); xx++) {
        const i = (yy * w + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
      const j = (rnd() - 0.5) * 40;
      const fill = [r / n + j, g / n + j, b / n + j].map((v) => Math.max(0, Math.min(255, v)));
      for (let yy = cy; yy < Math.min(h, cy + cell); yy++) for (let xx = cx; xx < Math.min(w, cx + cell); xx++) {
        const i = (yy * w + xx) * 4; d[i] = fill[0]; d[i + 1] = fill[1]; d[i + 2] = fill[2];
      }
    }
    ctx.putImageData(img, x, y);
  }
  return c;
}
