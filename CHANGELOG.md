# Changelog

## [0.2.0] - unreleased

### Added
- **New home page**: one-line pitch, an animated before/after of a chat screenshot, "Try it now" (opens Redact with an example already masked) and an Install button that picks the right option for your device.
- **Six languages** on the site: English, 简体中文, 繁體中文, 日本語, 한국어, Español; **dark and light themes**; a mobile menu. Checked at 390px wide.
- **Installable web app (PWA)**: works offline after the first visit (OCR files are kept after the first screenshot), installs on Chrome, Edge, Safari (Add to Dock / Home Screen) and Android, and accepts screenshots shared from the Android gallery.
- **Arena**: five rounds where you try to sneak a fake phone number, ID, card, key or hidden instruction past Parachute. A win gives a share card and a prefilled "Report a bypass" issue.
- **Benchmarks page** and `npm run bench` / `npm run bench:ocr`: 486 synthetic text samples, 130 pages and 48 screenshots, with per-type precision and recall, confidence intervals, speed and a list of limits.
- **`parachute setup`** registers the MCP server with Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI and VS Code (backs up each config first). **`parachute doctor`** says what is missing. **`parachute mcp`** runs the server.
- **Install without npm**: `npx github:wunianze666-netizen/parachute` and `npm i -g <release tarball>`, from a single dependency-free file (`bin/parachute.mjs`).
- **Extension for Chrome, Edge and Firefox** from one build, with store-ready zips and store listing text.
- **Release workflow**: a `v*` tag builds the web app, extension zips, CLI tarball and `SHA256SUMS`, and publishes a GitHub Release.
- Per-page titles and share images for X, WeChat, Weibo and Xiaohongshu; Privacy page; FAQ; README in five more languages; CONTRIBUTING, SECURITY, PRIVACY, DISCLAIMER; issue templates.

### Changed
- Passwords written after 密码 / 口令 with only a space ("密码 qwer1567") are now caught.
- Light theme fixes on the Redact page (restored text and chips were hard to read).
- The extension's name is now "Parachute: AI privacy guard and trap scanner" (Firefox limits names to 45 characters).

## [0.1.0]

First version: Scanner, Trap Museum, Redact (text and screenshots), Chrome extension with the chat-site guard, CLI and MCP server.
