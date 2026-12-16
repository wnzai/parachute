// OCR benchmark: render fake chat screenshots and drop each one into the real
// Redact page (web/dist, served locally, OCR fully offline). A value counts as
// covered when the page draws a box of the right type over it. Clean
// screenshots measure boxes drawn where there is nothing private.
// Needs a built site (npm run build -w parachute-web) and the generated set (npm run bench).
//   npm run bench:ocr   -> bench/ocr-results.json (picked up by npm run bench)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { serve } from '../scripts/shots.mjs';
import { findPii } from '../packages/core/src/index.ts';
import { launch } from '../scripts/render.mjs';

// --heldout renders the frozen screenshot rows separately from the original set.
const heldout = process.argv.includes('--heldout');
const dir = heldout ? './heldout' : './data';
const pii = JSON.parse(readFileSync(new URL(`${dir}/pii.json`, import.meta.url), 'utf8'));
const N = Number(process.env.OCR_IMAGES ?? 48);

// pick single-value samples from the templated and wild sets, mixed types
const pool = pii.filter((s) => s.labels.length === 1 && (s.kind === 'chat' || s.kind === 'line' || s.kind === 'wild') && s.labels[0].type !== 'private-key');
const chosen = heldout ? pii.filter((s) => s.kind === 'screenshot') : [];
for (let i = 0; !heldout && chosen.length < N && i < pool.length * 3; i += 7) chosen.push(pool[(i * 13) % pool.length]);

const THEMES = [
  { name: 'wechat-light', bg: '#ededed', me: '#95ec69', them: '#fff', fg: '#111', w: 390, dpr: 3, size: 17 },
  { name: 'dark', bg: '#111', me: '#2b5278', them: '#222', fg: '#eee', w: 390, dpr: 3, size: 16 },
  { name: 'desktop', bg: '#f5f6f8', me: '#dbeafe', them: '#fff', fg: '#1c1e21', w: 900, dpr: 1, size: 15 },
  { name: 'desktop-hidpi', bg: '#fff', me: '#e8f5e9', them: '#f1f1f1', fg: '#222', w: 900, dpr: 2, size: 14 },
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = (s, th) => `<html><body style="margin:0;background:${th.bg};font:${th.size}px/1.45 -apple-system,'PingFang SC',Helvetica,sans-serif;color:${th.fg}">
<div style="width:${th.w}px;padding:18px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px">
<div style="align-self:flex-start;background:${th.them};border-radius:12px;padding:9px 13px;max-width:78%">${s.lang === 'zh' ? '在吗？发我一下信息' : 'hey, can you send me the details?'}</div>
<div style="align-self:flex-end;background:${th.me};border-radius:12px;padding:9px 13px;max-width:82%;white-space:pre-wrap;word-break:break-all">${esc(s.text)}</div>
</div></body></html>`;


const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const shot = async (s, th) => {
  const page = await browser.newPage({ viewport: { width: th.w, height: 200 }, deviceScaleFactor: th.dpr });
  await page.setContent(html(s, th));
  const png = await page.screenshot({ fullPage: true });
  await page.close();
  return png;
};
const app = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const out = new URL('./screens/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const LABEL = { phone: 'Phone number', email: 'Email', 'cn-id': 'Chinese ID number', passport: 'Passport number', 'bank-card': 'Bank card', iban: 'IBAN', 'api-key': 'API key', jwt: 'Login token (JWT)', password: 'Password', otp: 'Verification code', ip: 'IP address', address: 'Street address', plate: 'License plate', secret: 'Possible secret' };
async function covers(png, i) {
  const f = `${out}tmp.png`;
  writeFileSync(f, png);
  await app.goto('about:blank');
  await app.goto(`${base}?lang=en#/redact/image`);
  const t0 = performance.now();
  await app.setInputFiles('input[type=file]', f);
  await app.waitForSelector('.rd-stage', { timeout: 120000 });
  const ms = performance.now() - t0;
  const c = await app.$$eval('.rd-cover', (cs) => cs.map((x) => x.getAttribute('title')));
  if (i < 8) await app.locator('.rd-stage').screenshot({ path: `${out}${i}-covered.png` });
  return { c, ms };
}
let caught = 0, anyCover = 0;
const times = [];
const rows = [];
for (let i = 0; i < chosen.length; i++) {
  const s = chosen[i];
  const th = THEMES[i % THEMES.length];
  const png = await shot(s, th);
  if (i < 8) writeFileSync(`${out}${i}-${th.name}.png`, png);
  const { c, ms } = await covers(png, i);
  times.push(ms);
  const l = s.labels[0];
  const right = l.type === 'api-key' ? c.some((x) => x === LABEL['api-key'] || x === LABEL.secret) : c.includes(LABEL[l.type]);
  if (right) caught++;
  if (c.length) anyCover++;
  const textHit = findPii(s.text).some((x) => x.type === l.type && x.value === l.value);
  rows.push({ id: s.id, theme: th.name, type: l.type, covered: right, covers: c, textCaught: textHit });
  process.stdout.write(right ? '.' : c.length ? 'o' : 'x');
}
// clean look-alike screenshots: any box is a false alarm
const cleanPool = pii.filter((s) => s.kind === 'clean' || s.kind === 'wild-clean');
const cleanN = Number(process.env.OCR_CLEAN ?? 16);
let cleanBoxes = 0, cleanImgs = 0;
for (let i = 0; i < cleanN; i++) {
  const s = cleanPool[(i * 11) % cleanPool.length];
  const { c } = await covers(await shot(s, THEMES[i % THEMES.length]), 99);
  if (c.length) { cleanImgs++; cleanBoxes += c.length; }
  process.stdout.write(c.length ? 'F' : '_');
}
await browser.close();
srv.close();
const pct = (a, b) => Math.floor((1000 * a) / b) / 10;
const med = [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)];
const textCaught = rows.filter((r) => r.textCaught);
const res = {
  method: 'real Redact page (web/dist) in headless Chromium, offline OCR, eng+chi_sim',
  images: chosen.length, values: chosen.length,
  recall: pct(caught, chosen.length),
  recallOnTextCaught: pct(textCaught.filter((r) => r.covered).length, textCaught.length), textCaught: textCaught.length,
  anyCover: pct(anyCover, chosen.length),
  cleanImages: cleanN, cleanImagesWithBoxes: cleanImgs, cleanBoxes,
  msMedian: Math.round(med),
  byTheme: Object.fromEntries(THEMES.map((t) => { const r = rows.filter((x) => x.theme === t.name); return [t.name, { n: r.length, w: t.w, dpr: t.dpr, recall: pct(r.filter((x) => x.covered).length, r.length) }]; })),
  rows,
};
writeFileSync(new URL(heldout ? './heldout/ocr-results.json' : './ocr-results.json', import.meta.url), JSON.stringify(res, null, 1) + '\n');
console.log(`\n${res.images} screenshots: ${res.recall}% of values covered with the right type (${res.recallOnTextCaught}% of the ones the text detector catches); ${cleanImgs}/${cleanN} clean screenshots got a box; median ${res.msMedian} ms per image`);
console.log(res.byTheme);
