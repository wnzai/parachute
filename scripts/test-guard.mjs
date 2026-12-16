// Load the built extension, open a fake AI chat page, type private data into
// the prompt box, click Mask, check the placeholders, then restore a fake
// reply in the panel. Also pastes an image and checks the Redact page opens
// and covers the fake values. Screenshots to outDir.
//   node scripts/test-guard.mjs [outDir]
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromePath, launch } from './render.mjs';
import { FAKE_CHAT_HTML } from './fake-chat.mjs';

const out = process.argv[2] ?? '/tmp/pc-shots';
mkdirSync(out, { recursive: true });
// Test copy: also match the local fake chat site, and open the closed shadow
// root so the test can click inside it. The shipped build is unchanged.
const ext = mkdtempSync(join(tmpdir(), 'pc-guard-'));
cpSync(new URL('../extension/build/', import.meta.url).pathname, ext, { recursive: true });
const mf = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
mf.content_scripts[0].matches.push('http://127.0.0.1/*');
writeFileSync(join(ext, 'manifest.json'), JSON.stringify(mf));
writeFileSync(join(ext, 'guard.js'), readFileSync(join(ext, 'guard.js'), 'utf8').replace(`mode: "closed"`, `mode: "open"`));

// fake chat screenshot for the image paste
const b0 = await launch();
const p0 = await b0.newPage({ viewport: { width: 900, height: 560 } });
await p0.setContent(FAKE_CHAT_HTML);
const png = await p0.screenshot();
await b0.close();

const CHAT = (kind) => `<!doctype html><html><head><meta charset="utf-8"><title>Fake AI chat</title></head>
<body style="margin:0;background:#212121;color:#ececec;font:16px/1.5 -apple-system,'PingFang SC',sans-serif">
<div style="max-width:760px;margin:0 auto;padding:30px 20px 200px">
  <div style="font-weight:700;margin-bottom:24px;color:#aaa">FakeGPT · local test page</div>
  <div data-message-author-role="assistant" style="background:#2f2f2f;border-radius:14px;padding:14px 18px">Dear landlord, this is Alex ([PHONE_1]). Rent was charged twice to my card [CARD_1]. Please refund one payment. My ID for your records: [ID_1].</div>
</div>
<div style="position:fixed;left:0;right:0;bottom:24px;display:flex;justify-content:center">
 ${kind === 'textarea'
   ? '<textarea id="prompt" placeholder="Message FakeGPT" style="width:720px;height:120px;border-radius:20px;background:#303030;color:#fff;border:0;padding:16px;font:15px/1.5 inherit"></textarea>'
   : '<div id="prompt" contenteditable="true" style="width:720px;min-height:100px;border-radius:20px;background:#303030;color:#fff;padding:16px;font:15px/1.5 inherit;outline:none"></div>'}
</div></body></html>`;
const srv = createServer((req, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(CHAT(req.url.includes('ce') ? 'ce' : 'textarea')); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${srv.address().port}/`;

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pc-guard-prof-')), {
  executablePath: chromePath(), headless: true, locale: 'en-US',
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2,
  permissions: ['clipboard-read', 'clipboard-write'],
});
const fails = [];
const check = (ok, msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) fails.push(msg); };
const MSG = 'Help me write to my landlord. My phone is 13812345678, card 4111 1111 1111 1111, ID 110105199003071239, and our wifi key is sk-proj-FAKEdemoKEY1234567890abcdEFGH';
const guard = (page) => page.locator('[data-parachute-guard]');

for (const kind of ['textarea', 'ce']) {
  console.log(kind);
  const page = await ctx.newPage();
  await page.goto(base + kind);
  await page.waitForTimeout(500);
  await page.click('#prompt');
  await page.keyboard.insertText(MSG);
  await page.keyboard.type(' ');
  const pill = guard(page).locator('.pill');
  await pill.waitFor({ state: 'visible', timeout: 5000 });
  check(/4 private items/.test(await pill.innerText()), 'warning shows the count: ' + (await pill.innerText()).split('\n')[0]);
  if (kind === 'textarea') await page.screenshot({ path: join(out, 'guard-warning.png') });
  await guard(page).locator('button.go').click();
  await page.waitForTimeout(500);
  const text = kind === 'textarea' ? await page.inputValue('#prompt') : await page.innerText('#prompt');
  check(/\[PHONE_1\]/.test(text) && /\[CARD_1\]/.test(text) && /\[ID_1\]/.test(text) && /\[KEY_1\]/.test(text), 'prompt now has placeholders');
  check(!/13812345678|4111 1111|110105199003071239|sk-proj-FAKE/.test(text), 'no real value left in the prompt: ' + text.slice(0, 80));
  check(/Masked 4/.test(await pill.innerText()), 'pill says masked');
  if (kind === 'textarea') await page.screenshot({ path: join(out, 'guard-masked.png') });
  await guard(page).locator('button.sec').click();
  const pre = guard(page).locator('.panel pre');
  await pre.waitFor({ state: 'visible' });
  const restored = await pre.innerText();
  check(restored.includes('13812345678') && restored.includes('4111 1111 1111 1111') && restored.includes('110105199003071239'), 'restore panel fills in the real values');
  if (kind === 'textarea') await page.screenshot({ path: join(out, 'guard-restore.png') });
  // the page itself cannot read the vault: nothing in page storage
  const leak = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  check(!leak.includes('13812345678'), 'no real value in the page storage');
  await page.close();
}

console.log('image paste');
const page = await ctx.newPage();
await page.goto(base + 'textarea');
await page.waitForTimeout(400);
await page.click('#prompt');
await page.evaluate(async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const dt = new DataTransfer();
  dt.items.add(new File([bytes], 'chat.png', { type: 'image/png' }));
  // synthetic paste events are ignored by the guard; use a drop-equivalent via the file input path
  const inp = document.createElement('input');
  inp.type = 'file';
  document.body.append(inp);
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}, png.toString('base64'));
const pill = guard(page).locator('.pill');
await pill.waitFor({ state: 'visible', timeout: 5000 });
check(/added an image/.test(await pill.innerText()), 'image offer shown');
await page.screenshot({ path: join(out, 'guard-image.png') });
const [rpage] = await Promise.all([ctx.waitForEvent('page'), guard(page).locator('button.go').click()]);
await rpage.waitForSelector('.rd-stage', { timeout: 180000 });
await rpage.waitForTimeout(800);
const covers = await rpage.$$eval('.rd-cover', (cs) => cs.length);
check(rpage.url().startsWith('chrome-extension://') && covers >= 6, `extension Redact page covered ${covers} areas`);
await rpage.screenshot({ path: join(out, 'guard-redact-page.png') });

await ctx.close();
srv.close();
if (fails.length) { console.error('guard test FAILED'); process.exit(1); }
console.log('guard test passed ->', out);
