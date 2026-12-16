// Render app icons and per-page Open Graph images (1200x630) into web/public.
// Run once after changing the art or the titles; the PNGs are committed.
//   node scripts/make-pwa-art.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { launch } from './render.mjs';

const pub = new URL('../web/public/', import.meta.url).pathname;
mkdirSync(pub + 'icons', { recursive: true });
mkdirSync(pub + 'og', { recursive: true });
const svg = readFileSync(pub + 'favicon.svg', 'utf8');
const META = JSON.parse(readFileSync(new URL('../web/src/meta.json', import.meta.url), 'utf8'));
const browser = await launch();
const page = await browser.newPage();

const icon = async (size, file, { pad = 0.12, bg = '#05061a', round = 0.22 } = {}) => {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - 2 * pad));
  await page.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;background:${bg};border-radius:${round * 100}%;display:grid;place-items:center">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`);
  await page.screenshot({ path: pub + 'icons/' + file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
};
await icon(192, '192.png');
await icon(512, '512.png');
await icon(512, 'maskable-512.png', { pad: 0.22, round: 0 }); // safe zone for Android masks
await icon(180, 'apple-180.png', { pad: 0.14, round: 0 });

const EMOJI = { home: '🙈', redact: '🙈', scan: '🪂', museum: '🏛', arena: '🥊', install: '⬇️', bench: '📊', faq: '❓', privacy: '🔒' };
await page.setViewportSize({ width: 1200, height: 630 });
for (const [p, row] of Object.entries(META)) for (const lang of ['en', 'zh']) {
  const m = row[lang];
  const title = p === 'home' ? (lang === 'zh' ? '发给 AI 之前，<br>先把隐私打上码。' : 'Mask your private info<br>before AI sees it.') : m.title.replace(/ · Parachute$/, '').replace(/^Parachute[:：]\s*/, '');
  await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;font-family:-apple-system,'PingFang SC','Helvetica Neue',sans-serif;background:linear-gradient(160deg,#05061a 0%,#140c38 60%,#3a1240 100%);color:#fff;position:relative;overflow:hidden">
  <div style="position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:16px;font-weight:800;font-size:36px">${svg.replace('<svg ', '<svg width="60" height="60" ')} Parachute</div>
  <div style="position:absolute;left:64px;top:170px;right:${p === 'home' ? 520 : 64}px;font-weight:900;font-size:${p === 'home' ? 64 : 60}px;line-height:1.12;letter-spacing:-1px">${EMOJI[p]} ${title}</div>
  <div style="position:absolute;left:64px;bottom:58px;right:${p === 'home' ? 520 : 64}px;font-size:24px;line-height:1.4;color:#c9cff5">${lang === 'zh' ? '免费开源 · 在你的设备上运行 · 不上传' : 'Free and open source · runs on your device · nothing uploaded'}</div>
  ${p === 'home' ? `<div style="position:absolute;right:56px;top:120px;width:420px;background:#eef0f4;border-radius:26px;padding:26px;color:#1c1e21;font-size:23px;line-height:1.5;box-shadow:0 20px 50px rgba(0,0,0,.5)">
    <div style="background:#95ec69;border-radius:16px;padding:12px 16px;margin-bottom:12px">${lang === 'zh' ? '电话' : 'Phone'}: <b style="background:#111;color:#19d3c5;border-radius:5px;padding:0 8px;font-family:Menlo,monospace;font-size:19px">[PHONE_1]</b><br>${lang === 'zh' ? '身份证' : 'ID'}: <b style="background:#111;color:#19d3c5;border-radius:5px;padding:0 8px;font-family:Menlo,monospace;font-size:19px">[ID_1]</b></div>
    <div style="background:#95ec69;border-radius:16px;padding:12px 16px">${lang === 'zh' ? '银行卡' : 'Card'}: <b style="background:#111;color:#19d3c5;border-radius:5px;padding:0 8px;font-family:Menlo,monospace;font-size:19px">[CARD_1]</b></div>
    <div style="margin-top:14px;font-weight:800;color:#0f9c91;font-size:20px">🪂 ${lang === 'zh' ? '已打码，可以放心发给 AI' : 'Masked, safe to send to AI'}</div></div>` : ''}
  </body></html>`);
  await page.screenshot({ path: `${pub}og/${p}${lang === 'zh' ? '-zh' : ''}.jpg`, type: 'jpeg', quality: 86 });
}
await browser.close();
console.log('icons and og images written');
