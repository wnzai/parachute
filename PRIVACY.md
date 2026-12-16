# Privacy

**Short version: nothing you paste, type or drop into Parachute leaves your device.** There is no Parachute server that receives data, no account, no analytics, no cookies and no third-party scripts.

## What is stored, where, and for how long

| What | Where | How long |
|---|---|---|
| Text and screenshots you redact or scan | Browser memory only | Until you close the tab |
| Placeholder mapping (`[PHONE_1]` → the real value) | `sessionStorage` of that tab | Until you close the tab, or click "Forget them now" |
| Daily count of masked items, by type (numbers only, no values) | `localStorage` on this device | 30 days, then dropped |
| Arena rounds you won (round numbers only) | `localStorage` on this device | Until you clear site data |
| Language and theme choice | `localStorage` on this device | Until you clear site data |
| App files and the OCR engine (for offline use) | Browser cache (service worker) | Until you clear site data |
| A screenshot shared into the Android app | Browser cache, one entry | Deleted as soon as the Redact page opens it |
| Extension: placeholder mapping per tab | Extension session storage | Until the tab or the browser closes |
| Extension: total count of masked items | Extension local storage | Until you remove the extension |

## Network requests

- **Website and installed app:** load their own files from GitHub Pages (`wunianze666-netizen.github.io`). The OCR engine and language data are served from the same place, not a CDN.
- **Star count:** the footer asks `api.github.com` for the repository's star count, at most once an hour. It sends no data you entered. GitHub sees your IP address, as with any visit to GitHub.
- **Scanner, URL tab:** your browser requests the URL you typed, directly from that site. There is no proxy.
- **Share and report links** (Arena, share cards) open X or GitHub only when you click them, with the text shown to you first.
- **Extension:** makes no network requests. It runs only on the AI chat sites listed in its manifest, plus the tab you click it on.
- **CLI and MCP server:** run on your computer. Only `scan_url` (and the CLI with a URL argument) makes a request, one GET to that URL. `parachute setup` and `parachute doctor` make no network requests, except that the `npx github:…` form downloads Parachute itself from GitHub.

## How to check

Turn on airplane mode after your first visit and reload: masking still works. Or open your browser's developer tools, go to the Network tab and mask something: no request carries your text or image.

## Contact

Questions: open an issue at https://github.com/wunianze666-netizen/parachute/issues (do not include real private data).
