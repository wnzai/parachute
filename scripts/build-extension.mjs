// Bundle the Chrome extension into extension/build (load it unpacked).
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { launch } from './render.mjs';

const root = new URL('../extension/', import.meta.url).pathname;
const out = root + 'build/';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + 'icons', { recursive: true });
cpSync(root + 'static', out, { recursive: true });

await build({
  entryPoints: { content: root + 'src/content.ts', popup: root + 'src/popup.ts', background: root + 'src/background.ts' },
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'chrome116',
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
});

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
console.log('extension built at', out);
