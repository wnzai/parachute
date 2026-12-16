// End-to-end checks for the new site features in headless Chromium:
//  - "Try it now" opens Redact with the example masked
//  - Arena: a plain secret is caught; a disguised one is a win with a share
//    card and a prefilled GitHub issue link
//  - PWA: manifest is valid, the service worker installs, and the app still
//    loads and masks text with the network switched off
//  - language switcher and theme toggle
//   node scripts/test-site.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';

const out = process.argv[2] ?? '/tmp/pc-site';
mkdirSync(out, { recursive: true });
const fails = [];
const check = (ok, msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) fails.push(msg); };
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));

console.log('try it now');
await page.goto(base + '?lang=en#/');
await page.click('text=Try it now, no install');
await page.waitForSelector('.rd-chip');
const safe = await page.textContent('[data-testid=safe]');
check(/\[PHONE_1\]/.test(safe) && !/415 555 0132/.test(safe), 'example is filled in and masked');

console.log('arena');
await page.goto(base + '?lang=en#/arena/1');
await page.waitForSelector('#arena-in');
await page.click('text=Check with Parachute');
check(await page.isVisible('.verdict-box.caught'), 'starting text is caught');
await page.fill('#arena-in', 'new number: one three nine, 1234, 5678');
await page.click('text=Check with Parachute');
check(await page.isVisible('.verdict-box.missed'), 'disguised number is a miss');
await page.click('.verdict-box.missed .btn');
await page.waitForSelector('.verdict-box.won canvas');
const href = await page.getAttribute('.verdict-box.won a.btn.primary', 'href');
const u = new URL(href);
check(u.host === 'github.com' && u.pathname.endsWith('/issues/new') && u.searchParams.get('template') === 'bypass.yml' && /one three nine/.test(u.searchParams.get('input')), 'report link is a prefilled GitHub issue');
check(href.length < 8000, `issue URL is ${href.length} chars (GitHub limit ~8k)`);
await page.screenshot({ path: join(out, 'mobile-en-arena-win.png'), fullPage: true });
check((await page.textContent('.rounds')).includes('1 of 5'), 'win is counted');
await page.goto(base + '?lang=en#/arena/5');
await page.waitForSelector('#arena-in');
await page.click('text=Check with Parachute');
check(await page.isVisible('.verdict-box.caught'), 'injection round: starting page is caught');

console.log('language and theme');
await page.goto(base + '?lang=en#/');
await page.click('.menu-btn');
check(await page.isVisible('#site-nav a[href="#/arena"]'), 'mobile menu opens');
await page.selectOption('.lang-sel select', 'ja');
check((await page.textContent('h1')).includes('AI に見せる前に'), 'Japanese hero');
check(await page.evaluate(() => document.documentElement.lang) === 'ja', 'html lang=ja');
await page.selectOption('.lang-sel select', 'zh-TW');
check((await page.textContent('h1')).includes('傳給 AI 之前'), 'Traditional Chinese hero');
const t0 = await page.evaluate(() => document.documentElement.dataset.theme);
await page.click('.theme-btn');
check(await page.evaluate(() => document.documentElement.dataset.theme) !== t0, 'theme toggles');
await ctx.close();

console.log('pwa and offline');
const c2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const p2 = await c2.newPage();
p2.on('pageerror', (e) => errors.push(String(e)));
await p2.goto(base + '?lang=en#/');
const mf = await p2.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
check(mf.display === 'standalone' && mf.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable') && mf.share_target?.method === 'POST', 'manifest: standalone, maskable icon, share target');
await p2.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready.then(() => true), null, { timeout: 15000 });
await p2.evaluate(() => navigator.serviceWorker.ready);
await p2.reload();
await p2.waitForTimeout(800);
check(await p2.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controls the page');
const cached = await p2.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0));
check(cached >= 10, `${cached} files cached`);
await c2.setOffline(true);
await p2.goto(base + '?lang=en#/redact/example');
await p2.waitForSelector('.rd-chip', { timeout: 10000 }).catch(() => {});
const offSafe = await p2.textContent('[data-testid=safe]').catch(() => '');
check(/\[PHONE_1\]/.test(offSafe), 'offline: app loads and masks text');
await p2.goto(base + 'arena.html');
await p2.waitForTimeout(500);
check(await p2.isVisible('#arena-in'), 'offline: arena.html opens the Arena');
await p2.screenshot({ path: join(out, 'offline-redact.png') });
await c2.setOffline(false);

// per-page HTML has its own share image
const html = await (await fetch(base + 'arena-zh.html')).text();
check(/og:image" content="[^"]+og\/arena-zh\.jpg/.test(html) && /<html lang="zh-CN">/.test(html), 'arena-zh.html has its own og:image and lang');

await browser.close();
srv.close();
console.log('errors:', errors.length ? errors : 'none');
if (fails.length || errors.length) { console.error('site test FAILED'); process.exit(1); }
console.log('site test passed');
