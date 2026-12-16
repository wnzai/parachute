// Store screenshots and tiles at the sizes each store asks for:
//   Chrome Web Store: screenshots 1280x800, small promo tile 440x280
//   Edge Add-ons:     screenshots 1280x800, store logo 300x300
//   Firefox AMO:      screenshots 1280x800 (any size accepted)
// Uses the extension's own pages and the built site, with fake data only.
//   node scripts/make-store-art.mjs  -> docs/store/img
import { readFileSync } from 'node:fs';
import { launch } from './render.mjs';
import { serve } from './shots.mjs';

const out = new URL('../docs/store/img/', import.meta.url).pathname;
const shots = '/tmp/pc-shots/';
const svg = readFileSync(new URL('../web/public/favicon.svg', import.meta.url), 'utf8');
const b64 = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64');
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const frame = async (name, title, sub, img, pos = 'top') => {
  await page.setContent(`<html><body style="margin:0;width:1280px;height:800px;background:linear-gradient(160deg,#05061a,#140c38 60%,#3a1240);font-family:-apple-system,'Helvetica Neue',sans-serif;color:#fff;display:flex;flex-direction:column;align-items:center;overflow:hidden">
  <div style="display:flex;gap:14px;align-items:center;margin-top:34px;font-weight:800;font-size:26px">${svg.replace('<svg ', '<svg width="40" height="40" ')} Parachute</div>
  <div style="font-weight:900;font-size:44px;margin-top:14px;letter-spacing:-.5px">${title}</div>
  <div style="font-size:21px;color:#c9cff5;margin-top:8px">${sub}</div>
  <img src="${img}" style="margin-top:26px;width:1080px;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6);object-fit:cover;object-position:${pos};height:560px">
  </body></html>`);
  await page.screenshot({ path: out + name });
};
await frame('1-mask-prompt-1280x800.png', 'Mask private data in the prompt box', 'Phone, ID, card and key become placeholders before you hit send', b64(shots + 'guard-masked.png'), 'bottom');
await frame('2-restore-1280x800.png', 'Restore the answer on your device', 'Placeholders in the AI reply turn back into your real values', b64(shots + 'guard-restore.png'), 'bottom');
await frame('3-screenshot-1280x800.png', 'Cover private text in screenshots', 'Paste an image: local OCR finds and covers each value', b64(shots + 'guard-redact-page.png'));
await frame('4-scan-1280x800.png', 'Find instructions hidden for AI agents', 'One click outlines hidden text on any page', b64(shots + 'ext.png'));
// small promo tile 440x280 and Edge logo 300x300
await page.setViewportSize({ width: 440, height: 280 });
await page.setContent(`<html><body style="margin:0;width:440px;height:280px;background:linear-gradient(160deg,#05061a,#3a1240);font-family:-apple-system,sans-serif;color:#fff;display:flex;gap:18px;align-items:center;padding:0 30px;box-sizing:border-box">${svg.replace('<svg ', '<svg width="110" height="110" ')}<div><div style="font-weight:900;font-size:34px">Parachute</div><div style="font-size:18px;color:#c9cff5;margin-top:6px;line-height:1.35">Mask your private info<br>before AI sees it.</div></div></body></html>`);
await page.screenshot({ path: out + 'promo-440x280.png' });
await page.setViewportSize({ width: 300, height: 300 });
await page.setContent(`<html><body style="margin:0;width:300px;height:300px;background:#05061a;display:grid;place-items:center">${svg.replace('<svg ', '<svg width="220" height="220" ')}</body></html>`);
await page.screenshot({ path: out + 'logo-300x300.png' });
await page.setViewportSize({ width: 128, height: 128 });
await page.setContent(`<html><body style="margin:0;background:transparent;display:grid;place-items:center;width:128px;height:128px">${svg.replace('<svg ', '<svg width="96" height="96" ')}</body></html>`);
await page.screenshot({ path: out + 'icon-128.png', omitBackground: true });
await browser.close();
srv.close();
console.log('store art ->', out);
