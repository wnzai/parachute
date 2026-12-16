// Render SVGs to PNG and screenshot pages with a local headless Chromium
// (playwright-core + an already-installed Playwright Chromium; no download).
//   node scripts/render.mjs svg <in.svg> <out.png> <w> <h>

import { chromium } from 'playwright-core';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = join(homedir(), 'Library/Caches/ms-playwright');
  const linux = join(homedir(), '.cache/ms-playwright');
  for (const dir of [base, linux]) {
    if (!existsSync(dir)) continue;
    for (const d of readdirSync(dir).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse()) {
      for (const p of [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        'chrome-linux/chrome',
        'chrome-linux64/chrome',
      ]) if (existsSync(join(dir, d, p))) return join(dir, d, p);
    }
  }
  const sys = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (existsSync(sys)) return sys;
  throw new Error('No Chromium found. Set CHROME_PATH.');
}

export async function launch() {
  return chromium.launch({ executablePath: chromePath(), headless: true });
}

export async function svgToPng(svgFile, out, w, h) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const svg = readFileSync(svgFile, 'utf8');
  await page.setContent(`<html><body style="margin:0;background:#000">${svg}</body></html>`);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: w, height: h } });
  await browser.close();
}

if (process.argv[2] === 'svg') {
  const [, , , input, out, w, h] = process.argv;
  await svgToPng(input, out, Number(w), Number(h));
  console.log('wrote', out);
}
