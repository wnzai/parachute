// Record the README hero GIF from a real run of the built site: paste a chat
// with fake private data, Mask, copy the safe text, paste an AI answer that
// uses the placeholders, Restore. One light and one dark version.
//   node scripts/make-hero-gif.mjs  -> docs/readme/run-light.gif, run-dark.gif
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';

const { GIFEncoder, quantize, applyPalette } = gifenc;
const W = 1120, H = 640;
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
// all fake: 555 number, test card, example.com, key says FAKE
const TEXT = 'Write a short email to my landlord. I\'m Alex, phone +1 415 555 0132, email alex.chen@example.com.\nRent was charged twice to my card 4111 1111 1111 1111.\nAlso my script fails: OPENAI_API_KEY=sk-proj-FAKEdemoKEY1234567890abcdEFGH';
const REPLY = 'Dear landlord,\n\nThis is Alex ([PHONE_1], [EMAIL_1]). My card [CARD_1] was charged twice for rent this month. Could you refund one payment?\n\nFor the script: check that [KEY_1] is set in your environment.';

for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'], serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript((t) => { localStorage.setItem('parachute-theme', t); sessionStorage.clear(); }, theme);
  const page = await ctx.newPage();
  const gif = GIFEncoder();
  const grab = async (delay) => {
    const png = PNG.sync.read(await page.screenshot());
    const pal = quantize(png.data, 256, { format: 'rgb565' });
    gif.writeFrame(applyPalette(png.data, pal, 'rgb565'), W, H, { palette: pal, delay });
  };
  const caption = async (s) => page.evaluate((s) => {
    let c = document.getElementById('cap');
    if (!c) { c = document.createElement('div'); c.id = 'cap'; c.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99;background:#05061a;color:#fff;font:800 20px -apple-system,sans-serif;padding:10px 20px;border-radius:999px;box-shadow:0 6px 30px rgba(0,0,0,.4);border:2px solid #19d3c5'; document.body.append(c); }
    c.textContent = s;
  }, s);
  await page.goto(`${base}?lang=en#/redact`);
  await page.waitForSelector('textarea.rd-input');
  await page.evaluate(() => document.querySelector('.rd-text')?.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => scrollBy(0, -12));
  await caption('1 · Paste your text');
  await grab(900);
  // type in a few chunks so the masking visibly happens live
  const parts = TEXT.match(/[\s\S]{1,48}/g);
  let acc = '';
  for (const p of parts) { acc += p; await page.fill('textarea.rd-input', acc); await grab(160); }
  await caption('🙈 Private data is masked on your device');
  await grab(2200);
  await page.screenshot({ path: `/tmp/pc-hero-${theme}-masked.png` });
  await page.click('.rd-col .btn.primary');
  await caption('2 · Copy the safe text into any AI');
  await grab(1800);
  await page.evaluate(() => document.querySelector('.rd-restore')?.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => scrollBy(0, -12));
  await page.fill('textarea.rd-reply', REPLY);
  await caption('3 · Paste the AI answer back');
  await grab(1500);
  await page.click('.rd-restore .btn.primary');
  await page.waitForSelector('[data-testid=restored]');
  await page.evaluate(() => document.querySelector('.rd-restore')?.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => scrollBy(0, -70));
  await caption('🔓 Real values restored, only here');
  await grab(3200);
  await page.screenshot({ path: `/tmp/pc-hero-${theme}-restored.png` });
  gif.finish();
  const out = new URL(`../docs/readme/run-${theme}.gif`, import.meta.url).pathname;
  writeFileSync(out, gif.bytes());
  console.log('wrote', out, (gif.bytes().length / 1e6).toFixed(2), 'MB');
  await ctx.close();
}
await browser.close();
srv.close();
