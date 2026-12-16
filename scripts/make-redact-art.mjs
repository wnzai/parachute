// README art for the Redact feature, all fake data:
//   docs/img/redact-before-after.png  fake chat screenshot, before and after
//   docs/img/redact-demo.gif          Mask -> Ask AI -> Restore in the web app
//   docs/img/redact-*.png             page screenshots
// Needs web/dist (npm run build -w parachute-web).
//   node scripts/make-redact-art.mjs
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';
import { FAKE_CHAT_HTML } from './fake-chat.mjs';

const out = new URL('../docs/img/', import.meta.url).pathname;
const browser = await launch();
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;

// 1. before / after
const p0 = await browser.newPage({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 1 });
await p0.setContent(FAKE_CHAT_HTML);
const beforePath = '/tmp/pc-art-before.png';
await p0.screenshot({ path: beforePath });
const app = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 });
await app.goto(base + '?lang=en#/redact/image');
await app.setInputFiles('input[type=file]', beforePath);
await app.waitForSelector('.rd-stage', { timeout: 180000 });
await app.waitForTimeout(800);
const afterB64 = (await app.$eval('.rd-stage canvas', (c) => c.toDataURL('image/png'))).split(',')[1];
const beforeB64 = readFileSync(beforePath).toString('base64');
const comp = await browser.newPage({ viewport: { width: 1880, height: 700 }, deviceScaleFactor: 1 });
await comp.setContent(`<html><body style="margin:0;background:linear-gradient(135deg,#05061a,#140c38 60%,#3a1240);font:700 26px -apple-system,sans-serif;color:#fff">
<div style="display:flex;gap:40px;padding:34px 30px;align-items:flex-start">
 <div><div style="margin:0 0 12px 4px">Before <span style="color:#ff8ab0;font-weight:600;font-size:20px">· what you were about to send</span></div>
  <img src="data:image/png;base64,${beforeB64}" style="width:900px;border-radius:14px;box-shadow:0 0 0 3px #ff3b6b,0 10px 40px #0009"></div>
 <div><div style="margin:0 0 12px 4px">After <span style="color:#7ff0e5;font-weight:600;font-size:20px">· Parachute, in your browser</span></div>
  <img src="data:image/png;base64,${afterB64}" style="width:900px;border-radius:14px;box-shadow:0 0 0 3px #19d3c5,0 10px 40px #0009"></div>
</div></body></html>`);
await comp.waitForTimeout(300);
await comp.screenshot({ path: join(out, 'redact-before-after.png') });
console.log('wrote redact-before-after.png');

// 2. page screenshots (2x)
const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
const pg = await ctx.newPage();
for (const lang of ['en', 'zh']) {
  await pg.goto(`${base}?lang=${lang}#/redact`);
  await pg.evaluate(() => { localStorage.removeItem('parachute-masked'); sessionStorage.clear(); });
  await pg.reload();
  await pg.click('.rd-text .row .btn');
  await pg.click('.rd-col .btn.primary');
  await pg.waitForTimeout(800);
  await pg.screenshot({ path: join(out, `redact-${lang}.png`) });
}
await pg.goto(`${base}?lang=en#/`);
await pg.waitForTimeout(1000);
await pg.screenshot({ path: join(out, 'home.png') });
await pg.goto(`${base}?lang=en#/install`);
await pg.waitForTimeout(800);
await pg.screenshot({ path: join(out, 'install.png') });
await pg.goto(`${base}?lang=en#/redact`);
await pg.click('.rd-text .row .btn');
await pg.click('.rd-col .btn.primary');
await pg.waitForTimeout(500);
const card = await pg.$eval('.rd-share canvas', (c) => c.toDataURL('image/png'));
writeFileSync(join(out, 'privacy-card.png'), Buffer.from(card.split(',')[1], 'base64'));

// 3. GIF: Mask -> Ask AI -> Restore
const { GIFEncoder, quantize, applyPalette } = gifenc;
const W = 1000, H = 640;
const g = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await g.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
const gif = GIFEncoder();
const grab = async (delay = 120) => {
  const png = PNG.sync.read(await g.screenshot());
  const palette = quantize(png.data, 256, { format: 'rgb565' });
  gif.writeFrame(applyPalette(png.data, palette, 'rgb565'), W, H, { palette, delay });
};
const caption = (text) => g.evaluate((t) => {
  let c = document.getElementById('cap');
  if (!c) { c = document.createElement('div'); c.id = 'cap'; c.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99;background:#19d3c5;color:#03201d;font:800 20px -apple-system,sans-serif;padding:8px 18px;border-radius:999px;white-space:nowrap;box-shadow:0 6px 24px #0008'; document.body.append(c); }
  c.textContent = t;
}, text);
await g.goto(`${base}?lang=en#/redact`);
await g.evaluate(() => { localStorage.removeItem('parachute-masked'); sessionStorage.clear(); document.querySelector('.top')?.remove(); });
await g.addStyleTag({ content: '.rd-head,.rd-steps{display:none!important} .page{padding-top:56px} textarea.rd-input, pre.rd-safe{min-height:270px!important}' });
await g.waitForTimeout(400);
await caption('1 · Paste your text');
const example = await g.evaluate(() => document.querySelector('.rd-text .row .btn') && null);
void example;
// type the example quickly so the detection appears live
const text = `Hi! Help me write to my landlord.
I'm Alex, phone 13812345678, ID 110105199003071239.
Rent hit my card 4111 1111 1111 1111 twice.
Also my script fails with sk-proj-FAKEdemoKEY1234567890abcdEFGH`;
await g.click('textarea.rd-input');
for (const line of text.split('\n')) {
  await g.keyboard.insertText(line + '\n');
  await g.waitForTimeout(60);
  await grab(380);
}
await caption('1 · Mask: private data becomes placeholders');
await grab(1800);
await g.click('.rd-col .btn.primary');
await caption('2 · Copy the safe text and ask any AI');
await g.waitForTimeout(200);
await grab(2000);
await g.evaluate(() => document.querySelector('.rd-restore')?.scrollIntoView({ block: 'start' }));
await g.waitForTimeout(300);
await caption('2 · The AI answers with placeholders');
const reply = 'Dear landlord, this is Alex (phone [PHONE_1]). My rent was charged twice to card [CARD_1] this month. Could you refund one payment? My ID [ID_1] is on the lease.';
await g.click('textarea.rd-reply');
await g.keyboard.insertText(reply);
await grab(1800);
await g.click('.rd-restore .btn.primary');
await caption('3 · Restore: real values come back on your device');
await g.waitForTimeout(300);
await grab(2800);
gif.finish();
writeFileSync(join(out, 'redact-demo.gif'), gif.bytes());
console.log('wrote redact-demo.gif', (gif.bytes().length / 1e6).toFixed(2), 'MB');
await browser.close();
srv.close();
