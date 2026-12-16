// Illustrated 3-step "load unpacked" GIFs for Chrome, Edge and Firefox,
// drawn from HTML mockups (not screen recordings of the real browser pages).
//   node scripts/make-install-gifs.mjs  -> web/public/install/{chrome,edge,firefox}.gif
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './render.mjs';

const { GIFEncoder, quantize, applyPalette } = gifenc;
const out = new URL('../web/public/install/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const W = 480, H = 300;
const B = {
  chrome: { url: 'chrome://extensions', toggle: 'Developer mode', btn: 'Load unpacked', pick: 'Select folder', accent: '#1a73e8', side: false },
  edge: { url: 'edge://extensions', toggle: 'Developer mode', btn: 'Load unpacked', pick: 'Select folder', accent: '#0f6cbd', side: true },
  firefox: { url: 'about:debugging#/runtime/this-firefox', toggle: null, btn: 'Load Temporary Add-on…', pick: 'Open', accent: '#7542e5', side: false },
};
const frame = (b, step, on) => `<html><body style="margin:0;width:${W}px;height:${H}px;font:13px -apple-system,Segoe UI,sans-serif;background:#fff;color:#202124;overflow:hidden">
<div style="background:#dee1e6;padding:8px 10px;display:flex;gap:8px;align-items:center"><span style="width:10px;height:10px;border-radius:50%;background:#ff5f57"></span><span style="width:10px;height:10px;border-radius:50%;background:#febc2e"></span><span style="width:10px;height:10px;border-radius:50%;background:#28c840"></span>
<div style="flex:1;background:#fff;border-radius:14px;padding:4px 12px;font-size:12px;${step === 1 ? `box-shadow:0 0 0 2px ${b.accent}` : ''}">${step >= 1 ? b.url : 'Downloads › parachute-extension.zip'}</div></div>
<div style="padding:16px 18px;position:relative;height:240px">
${step === 0 ? `<div style="font-size:15px;font-weight:700;margin-bottom:10px">1. Download and unzip</div>
<div style="display:flex;gap:16px;align-items:center"><div style="width:70px;height:70px;border-radius:10px;background:#f1f3f4;display:grid;place-items:center;font-size:34px">🗜</div><div style="font-size:26px">→</div><div style="width:70px;height:70px;border-radius:10px;background:${on ? '#e8f0fe' : '#f1f3f4'};display:grid;place-items:center;font-size:34px">📁</div></div>
<div style="margin-top:12px;color:#5f6368">parachute-extension.zip → parachute-extension/</div>` : ''}
${step === 1 ? `<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:18px;font-weight:700">Extensions</div>
${b.toggle ? `<label style="display:flex;gap:8px;align-items:center;${on ? `outline:2px solid ${b.accent};outline-offset:4px;border-radius:6px` : ''}">${b.toggle}<span style="width:34px;height:18px;border-radius:9px;background:${on ? b.accent : '#bdc1c6'};position:relative;display:inline-block"><span style="position:absolute;top:2px;${on ? 'right:2px' : 'left:2px'};width:14px;height:14px;border-radius:50%;background:#fff"></span></span></label>` : ''}</div>
<div style="font-size:15px;font-weight:700;margin-top:18px">2. ${b.toggle ? `Open ${b.url} and switch on ${b.toggle}` : `Open ${b.url}`}</div>` : ''}
${step === 2 ? `<div style="font-size:18px;font-weight:700">Extensions</div>
<button style="margin-top:14px;padding:7px 14px;border-radius:6px;border:1px solid ${b.accent};background:${on ? b.accent : '#fff'};color:${on ? '#fff' : b.accent};font-weight:600">${b.btn}</button>
<div style="font-size:15px;font-weight:700;margin-top:16px">3. Click “${b.btn}” and pick the ${b.toggle ? 'folder' : 'zip'}</div>
${on ? `<div style="margin-top:10px;display:flex;gap:10px;align-items:center;background:#f8f9fa;border:1px solid #dadce0;border-radius:10px;padding:10px"><img src="data:image/svg+xml,${encodeURIComponent('<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22><circle cx=%2232%22 cy=%2224%22 r=%2220%22 fill=%22%23ff3b6b%22/></svg>'.replace(/%22/g, '"'))}" width="26"><div><b>Parachute</b><div style="color:#188038">✓ Loaded. Pin it from the 🧩 menu.</div></div></div>` : ''}` : ''}
</div></body></html>`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
for (const [name, b] of Object.entries(B)) {
  const gif = GIFEncoder();
  for (const [step, on, delay] of [[0, false, 900], [0, true, 1300], [1, false, 900], [1, true, 1500], [2, false, 900], [2, true, 2600]]) {
    await page.setContent(frame(b, step, on));
    const png = PNG.sync.read(await page.screenshot());
    const pal = quantize(png.data, 128);
    gif.writeFrame(applyPalette(png.data, pal), W, H, { palette: pal, delay });
  }
  gif.finish();
  writeFileSync(`${out}${name}.gif`, gif.bytes());
}
await browser.close();
console.log('wrote install GIFs to', out);
