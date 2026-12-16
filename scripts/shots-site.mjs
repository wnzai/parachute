// Screenshot every page on desktop (1360px) and mobile (390px), in English
// and Chinese, and fail on any page error. Serves web/dist locally.
//   node scripts/shots-site.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';

const out = process.argv[2] ?? '/tmp/pc-site';
mkdirSync(out, { recursive: true });
const PAGES = ['', 'redact/example', 'scan', 'museum', 'arena', 'install', 'bench', 'faq', 'privacy'];
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const errors = [];
const VIEWS = [
  ['desktop', { viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1 }],
  ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }],
];
for (const [vname, opts] of VIEWS) for (const lang of ['en', 'zh']) {
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${vname} ${lang}: ${e}`));
  page.on('console', (m) => m.type() === 'error' && !/api\.github\.com|ERR_INTERNET|Failed to load resource/.test(m.text()) && errors.push(`${vname} ${lang}: ${m.text()}`));
  for (const p of PAGES) {
    await page.goto('about:blank');
    await page.goto(`${base}?lang=${lang}#/${p}`);
    await page.waitForTimeout(p === '' ? 1200 : 500);
    const name = `${vname}-${lang}-${(p || 'home').replace('/', '-')}.png`;
    await page.screenshot({ path: join(out, name), fullPage: true });
    // horizontal overflow check on mobile
    if (vname === 'mobile') {
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      if (w > 392) errors.push(`${vname} ${lang} ${p || 'home'}: page is ${w}px wide (overflow)`);
    }
  }
  await ctx.close();
}
await browser.close();
srv.close();
console.log(errors.length ? errors.join('\n') : 'no errors', '->', out);
if (errors.length) process.exit(1);
