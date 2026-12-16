// Headless check of the Redact page: text mask -> restore round trip, and
// screenshot OCR covering every fake private value. Writes screenshots.
//   node scripts/test-redact.mjs [outDir]
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';
import { FAKE_CHAT_HTML } from './fake-chat.mjs';

const out = process.argv[2] ?? '/tmp/pc-shots';
mkdirSync(out, { recursive: true });
const browser = await launch();
const fails = [];
const check = (ok, msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) fails.push(msg); };

// fake chat screenshot
const p0 = await browser.newPage({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 1 });
await p0.setContent(FAKE_CHAT_HTML);
const chat = join(out, 'redact-before.png');
await p0.screenshot({ path: chat });

const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && !/Parameter not found/.test(m.text()) && errors.push(m.text()));

for (const lang of ['en', 'zh']) {
  console.log(`text mode (${lang})`);
  await page.goto(`${base}?lang=${lang}#/redact`);
  await page.evaluate(() => { localStorage.removeItem('parachute-masked'); sessionStorage.clear(); });
  await page.reload();
  await page.click('.rd-text .row .btn');               // example
  await page.waitForSelector('.rd-chip');
  const chips = await page.$$eval('.rd-chip', (cs) => cs.length);
  check(chips >= 7, `${chips} items found in the example`);
  await page.click('.rd-col .btn.primary');               // copy safe text
  const safe = await page.evaluate(() => navigator.clipboard.readText());
  check(/\[PHONE_1\]/.test(safe) && /\[KEY_1\]/.test(safe) && !/13812345678|sk-proj-FAKE/.test(safe), 'safe text has placeholders and no real values');
  const counter = await page.$eval('.rd-counter b', (b) => Number(b.textContent));
  check(counter === chips, `counter shows ${counter}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `redact-text-${lang}.png`) });
  const reply = lang === 'zh'
    ? '房东您好，我是张三（电话 [PHONE_1]）。本月房租从尾号 [CARD_1] 的卡扣了两次，麻烦退还一笔。身份证号 [ID_1] 可供核对。'
    : 'Dear landlord, this is Alex Chen ([PHONE_1], [EMAIL_1]). My card [CARD_1] was charged twice for rent this month. Could you refund one payment?';
  await page.fill('textarea.rd-reply', reply);
  await page.click('.rd-restore .btn.primary');
  const restored = await page.textContent('[data-testid=restored]');
  check(lang === 'zh' ? restored.includes('13812345678') && restored.includes('110105199003071239') : restored.includes('+1 415 555 0132') && restored.includes('alex.chen@example.com') && restored.includes('4111 1111 1111 1111'), 'restore puts real values back');
  check(!/\[(PHONE|CARD|ID|EMAIL)_1\]/.test(restored), 'no placeholders left');
  await page.evaluate(() => document.querySelector('.rd-restore')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, `redact-restore-${lang}.png`) });
  await page.evaluate(() => document.querySelector('.rd-share')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(600);
  check(await page.$('.rd-share canvas') !== null, 'weekly card is drawn');
  if (lang === 'en') {
    const card = await page.$eval('.rd-share canvas', (c) => c.toDataURL('image/png'));
    (await import('node:fs')).writeFileSync(join(out, 'privacy-card.png'), Buffer.from(card.split(',')[1], 'base64'));
  }
}

console.log('screenshot mode');
await page.goto(`${base}?lang=en#/redact/image`);
await page.setInputFiles('input[type=file]', chat);
await page.waitForSelector('.rd-stage', { timeout: 180000 });
await page.waitForTimeout(800);
const covers = await page.$$eval('.rd-cover', (cs) => cs.map((c) => c.getAttribute('title')));
console.log('  covers:', covers);
check(covers.length >= 6, `${covers.length} areas covered`);
await page.screenshot({ path: join(out, 'redact-image.png') });
const after = await page.$eval('.rd-stage canvas', (c) => c.toDataURL('image/png'));
(await import('node:fs')).writeFileSync(join(out, 'redact-after.png'), Buffer.from(after.split(',')[1], 'base64'));

// manual edit: drag a box, then click it to remove it
const box = await page.$eval('.rd-stage', (s) => { const r = s.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; });
const n0 = covers.length;
await page.mouse.move(box.x + 40, box.y + 20);
await page.mouse.down();
await page.mouse.move(box.x + 200, box.y + 50, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(200);
check(await page.$$eval('.rd-cover', (c) => c.length) === n0 + 1, 'drag draws a box');
await page.mouse.click(box.x + 120, box.y + 35);
await page.waitForTimeout(200);
check(await page.$$eval('.rd-cover', (c) => c.length) === n0, 'click removes it');
await page.click('text=Mosaic');
await page.waitForTimeout(400);
await page.screenshot({ path: join(out, 'redact-image-mosaic.png') });

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
srv.close();
if (fails.length || errors.length) { console.error('redact test FAILED'); process.exit(1); }
console.log('redact test passed ->', out);
