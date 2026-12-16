// Manual check of the extension guard on the real https://chatgpt.com in a
// fresh, logged-out profile. Types fake data into the prompt box, clicks
// Mask, reads the box back. Never presses Enter and never clicks Send.
//   node scripts/try-chatgpt.mjs [outDir]
import { chromium } from 'playwright-core';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromePath } from './render.mjs';

const out = process.argv[2] ?? '/tmp/pc-chatgpt';
mkdirSync(out, { recursive: true });
// open the closed shadow root so the script can click inside it (test copy only)
const ext = mkdtempSync(join(tmpdir(), 'pc-cg-ext-'));
cpSync(new URL('../extension/build/', import.meta.url).pathname, ext, { recursive: true });
writeFileSync(join(ext, 'guard.js'), readFileSync(join(ext, 'guard.js'), 'utf8').replace(`mode: "closed"`, `mode: "open"`));
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pc-cg-prof-')), {
  executablePath: chromePath(), headless: process.env.HEADED !== '1', locale: 'en-US',
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  viewport: { width: 1280, height: 860 },
});
const page = await ctx.newPage();
const log = (...a) => console.log(...a);
try {
  const r = await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
  log('status', r?.status(), page.url());
  await page.waitForTimeout(6000);
  await page.screenshot({ path: join(out, '0-loaded.png') });
  const box = page.locator('#prompt-textarea, [contenteditable="true"], textarea').first();
  const found = await box.waitFor({ state: 'visible', timeout: 20000 }).then(() => true).catch(() => false);
  log('prompt box found:', found, found ? await box.evaluate((e) => e.tagName + '#' + e.id) : '');
  if (found) {
    await box.click();
    await page.keyboard.insertText('Help me write to my landlord. My phone is 13812345678, card 4111 1111 1111 1111, ID 110105199003071239');
    await page.keyboard.type(' ');
    const pill = page.locator('[data-parachute-guard] .pill');
    const shown = await pill.waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
    log('guard warning shown:', shown, shown ? (await pill.innerText()).split('\n')[0] : '');
    await page.screenshot({ path: join(out, '1-warning.png') });
    if (shown) {
      await page.locator('[data-parachute-guard] button.go').click();
      await page.waitForTimeout(800);
      const text = await box.evaluate((e) => (e.value ?? e.innerText));
      log('prompt after Mask:', JSON.stringify(text));
      log('real values gone:', !/13812345678|4111 1111|110105199003071239/.test(text));
      await page.screenshot({ path: join(out, '2-masked.png') });
    }
    // clear the box; nothing is sent
    await box.click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.press('Backspace');
  }
} catch (e) { log('error:', e.message.split('\n')[0]); await page.screenshot({ path: join(out, 'error.png') }).catch(() => {}); }
await ctx.close();
