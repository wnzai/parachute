# Store listings

Text and images for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons (AMO). Nothing has been submitted. Each store needs its own developer account (see "What the owner needs to do" at the end).

Upload files (built by `npm run build:ext`, also attached to each GitHub Release):

| Store | File |
|---|---|
| Chrome Web Store | `parachute-extension-chrome.zip` |
| Edge Add-ons | `parachute-extension-edge.zip` |
| Firefox AMO | `parachute-extension-firefox.zip` (passes `web-ext lint` with 0 errors; 4 warnings about `Function` and `innerHTML` inside the bundled tesseract.js and Preact code) |

## Images

| File | Size | Used by |
|---|---|---|
| `img/1-mask-prompt-1280x800.png` | 1280×800 | Chrome, Edge, Firefox screenshots |
| `img/2-restore-1280x800.png` | 1280×800 | 〃 |
| `img/3-screenshot-1280x800.png` | 1280×800 | 〃 |
| `img/4-scan-1280x800.png` | 1280×800 | 〃 |
| `img/promo-440x280.png` | 440×280 | Chrome small promo tile |
| `img/logo-300x300.png` | 300×300 | Edge store logo |
| `img/icon-128.png` | 128×128 | Chrome store icon, Firefox icon |

All screenshots use a local fake chat page ("FakeGPT") and fake data. Regenerate with `node scripts/make-store-art.mjs` after running the extension tests.

## Name (max 45 characters, Firefox limit)

Parachute: AI privacy guard and trap scanner

## Short description / summary (max 132 characters, Chrome limit)

Mask your phone, ID, card numbers and keys before ChatGPT or Claude sees them. Restore the answer locally. Finds hidden AI traps.

（简体中文）发给 AI 之前，先把手机号、身份证、银行卡和密钥打码，回答回来在本机还原。还能找出网页里藏给 AI 的指令。

## Long description

Parachute keeps your private data away from AI chats, right in your browser.

**Mask before you send.** On ChatGPT, Claude, Gemini, DeepSeek, Kimi, Doubao and Perplexity, Parachute watches the prompt box. When you paste or type a phone number, ID number, bank card, IBAN, API key, login token, private key, password or verification code, it offers to mask it. One click turns each value into a placeholder like [PHONE_1] or [CARD_1]. The AI still understands your question, but never sees the real values.

**Restore the answer.** Paste the AI's reply into the Parachute panel and the placeholders turn back into your real values, on your device. The chat site cannot read the panel.

**Screenshots too.** Paste an image into the prompt box and Parachute offers to open it in its Redact page first. Text recognition (English and Chinese) runs inside the extension and covers each private value with a solid bar.

**Find traps for AI agents.** Click the toolbar button on any page to scan it for instructions hidden from humans but aimed at AI agents: white-on-white text, 1px fonts, zero-width characters, HTML comments, hidden attributes and more. Each trap is outlined on the page.

**Nothing leaves your browser.** No account, no server, no analytics. The extension makes no network requests. Open source (MIT): https://github.com/wunianze666-netizen/parachute

**Limits.** Parachute catches common formats, not everything. It does not detect names on their own, handwriting or addresses without a house number. Always look before you send. Measured results: https://wunianze666-netizen.github.io/parachute/#/bench

## Category

Chrome: Privacy & Security (or "Tools"). Edge: Productivity. Firefox: Privacy & Security.

## Privacy disclosures

**Single purpose (Chrome):** Mask private data in prompts on AI chat sites before they are sent, restore it in replies, and scan pages for hidden instructions aimed at AI agents.

**Permission justifications:**

| Permission | Why |
|---|---|
| `activeTab` | Scan the current tab only after the user clicks the toolbar button. |
| `scripting` | Inject the scanner into that tab after the click. |
| `storage` | Keep the placeholder mapping per tab (session storage, cleared when the tab closes) and a count of masked items (local, numbers only). |
| Content script on chatgpt.com, claude.ai, gemini.google.com, chat.deepseek.com, kimi.moonshot.cn, www.kimi.com, www.doubao.com, www.perplexity.ai | Watch the prompt box on these AI chat sites to offer masking. There is no `<all_urls>` access. |

**Remote code:** None. All code, including the OCR engine and language data, ships inside the package. `wasm-unsafe-eval` in the CSP is needed to run the bundled WebAssembly OCR engine.

**Data use (Chrome "Privacy practices" tab):** The extension does not collect or transmit any user data. Check: none of the data types. Certify: data is not sold, not used for unrelated purposes, not used for creditworthiness.

**Firefox:** `data_collection_permissions: { required: ["none"] }` is set in the manifest.

**Privacy policy URL:** https://github.com/wunianze666-netizen/parachute/blob/main/PRIVACY.md (or the site's Privacy page: https://wunianze666-netizen.github.io/parachute/#/privacy)

## Firefox reviewer notes

Built from this repository with `npm ci && npm run build:ext`; the Firefox package is `extension/dist/firefox`. Source is unminified (esbuild bundle, `minify: false`). `ocr/worker.min.js` and `ocr/core/*` are the unmodified tesseract.js 7 worker and tesseract.js-core files from npm, used for offline OCR on the extension's own Redact page.

## What the owner needs to do

1. Chrome Web Store developer account (one-time US$5 fee), upload `parachute-extension-chrome.zip`, fill in the text above.
2. Microsoft Partner Center account (free) for Edge Add-ons, upload `parachute-extension-edge.zip`.
3. addons.mozilla.org account (free), upload `parachute-extension-firefox.zip`. AMO may ask for source code: point it at the tagged commit.
4. After approval, replace "Store version: soon" on the Install page and in the README with the store links.
