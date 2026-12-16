// Bundle the extension into extension/build (Chrome, load it unpacked) and
// write store-ready zips for Chrome, Edge and Firefox to extension/dist.
// One codebase: only the manifest differs per browser.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { launch } from './render.mjs';

const root = new URL('../extension/', import.meta.url).pathname;
const out = root + 'build/';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + 'icons', { recursive: true });
cpSync(root + 'static', out, { recursive: true });

await build({
  entryPoints: { content: root + 'src/content.ts', popup: root + 'src/popup.ts', background: root + 'src/background.ts', guard: root + 'src/guard.ts', 'redact-page': root + 'src/redact-page.tsx' },
  jsx: 'automatic',
  jsxImportSource: 'preact',
  alias: { 'parachute-scan/dom': new URL('../packages/core/src/dom.ts', import.meta.url).pathname, 'parachute-scan': new URL('../packages/core/src/index.ts', import.meta.url).pathname },
  loader: { '.svg': 'file' },
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'chrome116',
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
});

// local OCR for the Redact page: worker, the LSTM cores tesseract picks
// with oem 1 (plain, SIMD and relaxed SIMD), English + Chinese data
const ocrSrc = new URL('../web/public/ocr/', import.meta.url).pathname;
if (!existsSync(ocrSrc + 'worker.min.js')) await import('../web/scripts/copy-ocr.mjs');
mkdirSync(out + 'ocr/core', { recursive: true });
cpSync(ocrSrc + 'worker.min.js', out + 'ocr/worker.min.js');
cpSync(ocrSrc + 'lang', out + 'ocr/lang', { recursive: true });
for (const f of readdirSync(ocrSrc + 'core')) if (/-lstm\.wasm\.js$/.test(f)) cpSync(ocrSrc + 'core/' + f, out + 'ocr/core/' + f);
cpSync(new URL('../web/src/styles.css', import.meta.url).pathname, out + 'styles.css');

// render the icon from the favicon SVG
const svg = new URL('../web/public/favicon.svg', import.meta.url).pathname;
const { readFileSync } = await import('node:fs');
const browser = await launch();
const page = await browser.newPage();
for (const s of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<html><body style="margin:0;background:transparent">${readFileSync(svg, 'utf8').replace('<svg ', `<svg width="${s}" height="${s}" `)}</body></html>`);
  await page.screenshot({ path: `${out}icons/${s}.png`, omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
}
await browser.close();

// ------------------------------------------------------------------ per-browser zips
const { execFileSync } = await import('node:child_process');
const { writeFileSync } = await import('node:fs');
const dist = root + 'dist/';
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
const base = JSON.parse(readFileSync(out + 'manifest.json', 'utf8'));
const TARGETS = {
  chrome: (m) => m,
  edge: (m) => m,
  firefox: (m) => {
    const f = structuredClone(m);
    // Firefox MV3 runs background code as an event page, not a service worker
    f.background = { scripts: ['background.js'] };
    delete f.minimum_chrome_version;
    f.browser_specific_settings = { gecko: { id: 'parachute@wunianze666-netizen.github.io', strict_min_version: '128.0', data_collection_permissions: { required: ['none'] } } };
    return f;
  },
};
for (const [name, fix] of Object.entries(TARGETS)) {
  const dir = `${dist}${name}/`;
  cpSync(out, dir, { recursive: true });
  writeFileSync(dir + 'manifest.json', JSON.stringify(fix(base), null, 2) + '\n');
  const zip = `${dist}parachute-extension-${name}.zip`;
  execFileSync('zip', ['-qrX', zip, '.'], { cwd: dir });
}
console.log('extension built at', out, '; zips in', dist);
