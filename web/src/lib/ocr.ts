// In-browser OCR with tesseract.js. All assets (worker, wasm, language
// data) are served from this site's own /ocr folder: no CDN, no upload.
//
// Two passes: a normal pass reads what a human sees; a "faint" pass keeps
// only pixels that differ slightly from the local background, which
// reveals near-invisible text a vision model can still pick up.

import { scanChunks, type Chunk, type ScanResult } from 'parachute-scan';

export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface OcrLine { text: string; bbox: Box; hidden: boolean; conf: number }
export interface OcrScan {
  lines: OcrLine[];
  width: number;
  height: number;
  result: ScanResult;
  /** finding id -> indexes into lines */
  linesOf: Record<string, number[]>;
  imageUrl: string;
}

type Progress = (label: string, pct: number) => void;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const workers = new Map<string, Promise<any>>();

export async function getWorker(langs: string, onProgress?: Progress) {
  let w = workers.get(langs);
  if (!w) {
    w = (async () => {
      const { createWorker } = await import('tesseract.js');
      const base = new URL('./ocr/', document.baseURI).href;
      return createWorker(langs, 1, {
        workerPath: base + 'worker.min.js',
        corePath: base + 'core',
        langPath: base + 'lang',
        workerBlobURL: false,
        gzip: true,
        logger: (m: { status: string; progress: number }) => onProgress?.(m.status, m.progress),
      });
    })();
    workers.set(langs, w);
    w.catch(() => workers.delete(langs));
  }
  return w;
}

export async function loadCanvas(file: Blob, max = 2600): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  // keep OCR fast on huge retina screenshots
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

/** Keep only faint pixels (slightly different from the local background). */
export function faintPass(src: HTMLCanvasElement, maxDiff = 40): { canvas: HTMLCanvasElement; faintPixels: number } {
  const { width: W, height: H } = src;
  const img = src.getContext('2d')!.getImageData(0, 0, W, H);
  const d = img.data;
  const B = 24;
  const bw = Math.ceil(W / B), bh = Math.ceil(H / B);
  const bg = new Int32Array(bw * bh);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const counts = new Map<number, number>();
      let best = 0, bestN = 0;
      for (let y = by * B; y < Math.min(H, (by + 1) * B); y += 2) {
        for (let x = bx * B; x < Math.min(W, (bx + 1) * B); x += 2) {
          const i = (y * W + x) * 4;
          const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
          const n = (counts.get(k) ?? 0) + 1;
          counts.set(k, n);
          if (n > bestN) { bestN = n; best = k; }
        }
      }
      bg[by * bw + bx] = best;
    }
  }
  const diff = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = bg[((y / B) | 0) * bw + ((x / B) | 0)];
      const i = (y * W + x) * 4;
      diff[y * W + x] = Math.min(255, Math.max(Math.abs(d[i] - (k >> 16)), Math.abs(d[i + 1] - ((k >> 8) & 255)), Math.abs(d[i + 2] - (k & 255))));
    }
  }
  // strong pixels (normal text, edges), dilated, so anti-aliased edges of
  // normal text are not mistaken for faint text
  const strong = new Uint8Array(W * H);
  const R = 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (diff[y * W + x] <= maxDiff) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < H && xx >= 0 && xx < W) strong[yy * W + xx] = 1;
    }
  }
  const out = new ImageData(W, H);
  let faint = 0;
  for (let p = 0; p < W * H; p++) {
    const v = diff[p] >= 1 && diff[p] <= maxDiff && !strong[p] ? 0 : 255;
    if (!v) faint++;
    out.data[p * 4] = out.data[p * 4 + 1] = out.data[p * 4 + 2] = v;
    out.data[p * 4 + 3] = 255;
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  c.getContext('2d')!.putImageData(out, 0, 0);
  return { canvas: c, faintPixels: faint };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function linesFrom(data: any, hidden: boolean): OcrLine[] {
  const out: OcrLine[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) {
    const text = String(l.text ?? '').trim();
    if (!text) continue;
    out.push({ text, bbox: l.bbox, hidden, conf: l.confidence ?? 0 });
  }
  return out;
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export async function ocrScan(file: Blob, opts: { chinese: boolean; onProgress?: Progress }): Promise<OcrScan> {
  const langs = opts.chinese ? 'eng+chi_sim' : 'eng';
  const worker = await getWorker(langs, opts.onProgress);
  const canvas = await loadCanvas(file);
  opts.onProgress?.('pass 1/2', 0);
  const r1 = await worker.recognize(canvas, {}, { blocks: true, text: true });
  const visible = linesFrom(r1.data, false).filter((l) => l.conf > 30);
  const seen = new Set(visible.map((l) => squash(l.text)));

  opts.onProgress?.('pass 2/2', 0.5);
  const faint = faintPass(canvas);
  let hidden: OcrLine[] = [];
  if (faint.faintPixels > 40) {
    const r2 = await worker.recognize(faint.canvas, {}, { blocks: true, text: true });
    hidden = linesFrom(r2.data, true).filter((l) => {
      const s = squash(l.text);
      return l.conf > 55 && s.length >= 6 && !seen.has(s) && /\p{L}{3,}/u.test(l.text);
    });
  }

  const lines = [...visible, ...hidden].sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);
  const chunks: Chunk[] = lines.map((l) => ({ text: l.text, kind: 'text', hidden: l.hidden ? ['low-contrast'] : [], map: [] }));
  const result = scanChunks(chunks);
  // map findings to lines by offset
  const starts: number[] = [];
  let off = 0;
  for (const l of lines) { starts.push(off); off += l.text.length + 1; }
  const linesOf: Record<string, number[]> = {};
  for (const f of result.findings) {
    const a = f.location.offset, b = a + f.location.length;
    linesOf[f.id] = lines.map((_, i) => i).filter((i) => starts[i] < b && starts[i] + lines[i].text.length > a);
  }
  return { lines, width: canvas.width, height: canvas.height, result, linesOf, imageUrl: canvas.toDataURL('image/png') };
}
