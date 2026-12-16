// Serve web/dist and capture screenshots of each page.
//   node scripts/shots.mjs [outDir]
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { launch } from './render.mjs';

const root = new URL('../web/dist/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.gif': 'image/gif' };

export function serve(port = 0) {
  return new Promise((res) => {
    const srv = createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = join(root, p);
      if (!f.startsWith(root)) { rsp.writeHead(403); return rsp.end(); }
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
      if (!existsSync(f)) { rsp.writeHead(404); return rsp.end('not found'); }
      const type = TYPES[extname(f)] ?? 'application/octet-stream';
      // gzip text like GitHub Pages does, so Lighthouse numbers are comparable
      if (/^(text|application\/(json|javascript))|svg/.test(type) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
        rsp.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip' });
        return rsp.end(gzipSync(readFileSync(f)));
      }
      rsp.writeHead(200, { 'content-type': type });
      rsp.end(readFileSync(f));
    }).listen(port, '127.0.0.1', () => res(srv));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = process.argv[2] ?? new URL('../docs/img/', import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = async (name, opts = {}) => { await page.waitForTimeout(1200); await page.screenshot({ path: join(out, name), ...opts }); console.log('shot', name); };

  await page.goto(base + '?lang=en#/');
  await shot('home.png');
  await page.goto(base + '?lang=en#/museum/shop');
  await shot('museum-human.png');
  await page.click('.switch');
  await shot('museum-agent.png');
  await page.goto(base + '?lang=en#/museum/email');
  await page.click('.switch');
  await shot('museum-email-agent.png', { fullPage: true });
  await page.goto(base + '?lang=en#/museum/shop');
  await page.click('text=Open in scanner');
  await page.waitForSelector('.verdict');
  await page.evaluate(() => document.querySelector('.results')?.scrollIntoView());
  await shot('scanner.png');
  await shot('scanner-full.png', { fullPage: true });
  const card = await page.$('.card-canvas');
  const dataUrl = await card.evaluate((c) => c.toDataURL('image/png'));
  (await import('node:fs')).writeFileSync(join(out, 'result-card.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
  await page.goto(base + '?lang=zh#/museum/meeting');
  await page.click('.switch');
  await shot('museum-zh.png');
  await page.goto(base + '?lang=en#/install');
  await shot('install.png');
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
  srv.close();
}
