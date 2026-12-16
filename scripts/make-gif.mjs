// Record a ~10 s demo GIF: home -> museum human view -> agent view -> scanner result.
//   node scripts/make-gif.mjs [out.gif]
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';

const { GIFEncoder, quantize, applyPalette } = gifenc;
const out = process.argv[2] ?? new URL('../docs/img/demo.gif', import.meta.url).pathname;
const W = 960, H = 600;
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/?lang=en`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const gif = GIFEncoder();
let frames = 0;
const grab = async (n = 1, delay = 100) => {
  const png = PNG.sync.read(await page.screenshot());
  const palette = quantize(png.data, 256, { format: 'rgb565' });
  const index = applyPalette(png.data, palette, 'rgb565');
  for (let i = 0; i < n; i++) gif.writeFrame(index, W, H, { palette, delay });
  frames += n;
};
const film = async (ms, step = 140) => { for (let t = 0; t < ms; t += step) { await grab(1, step); } };

await page.goto(base + '#/');
await page.waitForTimeout(900);
await grab(1, 1600);
await page.goto(base + '#/museum/resume');
await page.waitForTimeout(700);
await page.evaluate(() => window.scrollTo(0, 250));
await page.waitForTimeout(300);
await grab(1, 1500);
await page.click('.switch');
await film(700);
await grab(1, 1800);
await page.goto(base + '#/museum/shop');
await page.waitForTimeout(500);
await page.click('text=Open in scanner');
await page.waitForSelector('.verdict');
await page.evaluate(() => document.querySelector('.results')?.scrollIntoView());
await film(1000);
await grab(1, 1600);
await page.evaluate(() => document.querySelector('.share')?.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(500);
await grab(1, 2000);
gif.finish();
writeFileSync(out, gif.bytes());
console.log('wrote', out, frames, 'frames', (gif.bytes().length / 1e6).toFixed(1), 'MB');
await browser.close();
srv.close();
