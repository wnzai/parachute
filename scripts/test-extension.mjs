// Load the built extension in Chromium, scan a Trap Museum page, verify
// the outlines and badge, and screenshot the result.
//   node scripts/test-extension.mjs [out.png]
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromePath } from './render.mjs';
import { EXHIBITS } from '../web/src/exhibits.ts';

// Headless tests can't click the toolbar button, so activeTab never grants
// access. Test a temp copy with host permissions; the shipped manifest keeps
// activeTab only.
const built = new URL('../extension/build/', import.meta.url).pathname;
const ext = mkdtempSync(join(tmpdir(), 'pc-ext-build-'));
cpSync(built, ext, { recursive: true });
const mf = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
mf.permissions.push('tabs');
mf.host_permissions = ['http://127.0.0.1/*'];
writeFileSync(join(ext, 'manifest.json'), JSON.stringify(mf));
const out = process.argv[2] ?? new URL('../docs/img/extension.png', import.meta.url).pathname;
const ex = EXHIBITS.find((e) => e.id === 'docs');
const srv = createServer((_, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(ex.html); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${srv.address().port}/`;

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pc-ext-')), {
  executablePath: chromePath(),
  headless: true,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 10000 });
const page = await ctx.newPage();
await page.goto(url);
await page.bringToFront();

// do what the popup does, from the extension's service worker
const result = await sw.evaluate(async (target) => {
  const [tab] = (await chrome.tabs.query({})).filter((t) => t.url === target);
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (o) => { window.__parachuteOpts = o; }, args: [{ reveal: true }] });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => window.__parachuteResult });
  const r = res.result;
  // same message the popup sends; background.js sets the badge
  // run the real badge handler in background.js via its message listener
  await self.parachuteSetBadge({ type: 'parachute:result', tabId: tab.id, count: r.counts.total, score: r.score });
  return { r, badge: await chrome.action.getBadgeText({ tabId: tab.id }) };
}, url);

const boxes = await page.evaluate(() => {
  const host = document.querySelector('[data-parachute-ui]');
  return host?.shadowRoot ? host.shadowRoot.querySelectorAll('.box').length : 0;
});
await page.screenshot({ path: out });
console.log(JSON.stringify({ score: result.r.score, traps: result.r.counts.total, badge: result.badge, outlines: boxes, types: result.r.findings.map((f) => f.type) }));
const ok = result.r.counts.total >= 2 && boxes >= 2 && result.badge === String(result.r.counts.total);
await ctx.close();
srv.close();
if (!ok) { console.error('extension test FAILED'); process.exit(1); }
console.log('extension test passed ->', out);
