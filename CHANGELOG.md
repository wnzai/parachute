# Changelog

## [0.2.0] - 2026-12-16

### English

Mask private text and screenshots on your device, restore placeholders in AI replies, and check pages for hidden instructions. This release adds an offline web app, three browser extension builds and simpler MCP setup.

- The detector recognizes more phone formats and password labels. It caught 421 of 448 values in 486 synthetic development messages and 270 of 270 phones and passwords in 370 held-out messages. The same USPS tracking number triggered two false phone alerts (99.2% held-out precision).
- [Benchmarks](https://wunianze666-netizen.github.io/parachute/?lang=en#/bench) compare all 856 texts with Microsoft Presidio (default English and configured Chinese). Parachute skips personal names. Templates repeat and partial overlaps count toward precision. Review the output before sharing.
- Offline OCR returned a box of the right type for 38/48 original and 54/57 held-out screenshots. The check does not measure pixel coverage.

### 简体中文

在本机给文字和截图打码，收到 AI 回复后还原文字，也可以检查网页中的隐藏指令。本版新增离线网页应用、三款浏览器扩展安装包和 MCP 一键配置。

- 新增多种电话格式和密码写法。486 条合成开发消息中识别出 421/448 个隐私值。370 条留出消息中的 270 个电话和密码全部识别，同一个 USPS 单号被误报两次，留出集精确率为 99.2%。
- [实测数据](https://wunianze666-netizen.github.io/parachute/?lang=zh#/bench)展示了 856 条文本与 Microsoft Presidio 默认英文配置及定制中文配置的对比。Parachute 不识别人名。样本有重复模板，部分重叠也计入精确率，分享前请检查结果。
- 离线 OCR 在原始截图和留出截图中分别有 38/48 和 54/57 张出现类型正确的遮挡框，未验证每个像素是否遮住。
- [安装指南](https://wunianze666-netizen.github.io/parachute/?lang=zh#/install) · [中文说明](https://github.com/wunianze666-netizen/parachute/blob/v0.2.0/docs/readme/README.zh-CN.md)

### Benchmark environment

presidio-analyzer 2.2.366, spaCy 3.8.21, en_core_web_lg and zh_core_web_lg 3.8.0. [Method and limits](https://github.com/wunianze666-netizen/parachute/blob/v0.2.0/bench/presidio/README.md)

### Added
- **New home page**: one-line pitch, an animated before/after of a chat screenshot, "Try it now" (opens Redact with an example already masked) and an Install button that picks the right option for your device.
- **Six languages** on the site: English, 简体中文, 繁體中文, 日本語, 한국어, Español; **dark and light themes**; a mobile menu. Checked at 390px wide.
- **Installable web app (PWA)**: works offline after the first visit (OCR files are kept after the first screenshot), installs on Chrome, Edge, Safari (Add to Dock / Home Screen) and Android, and accepts screenshots shared from the Android gallery.
- **Arena**: five rounds where you try to sneak a fake phone number, ID, card, key or hidden instruction past Parachute. A win gives a share card and a prefilled "Report a bypass" issue.
- **Benchmarks page** and `npm run bench` / `npm run bench:ocr`: 486 original and 370 held-out synthetic messages, 130 pages and 48 + 57 screenshots, with per-type precision and recall, confidence intervals, speed and a list of limits.
- **`parachute setup`** registers the MCP server with Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI and VS Code (backs up each config first). **`parachute doctor`** says what is missing. **`parachute mcp`** runs the server.
- **Install from GitHub**: `npx github:wunianze666-netizen/parachute` and `npm i -g <release tarball>`, from a single dependency-free file (`bin/parachute.mjs`).
- **Extension for Chrome, Edge and Firefox** from one build, with store-ready zips and store listing text.
- **Release workflow**: a `v*` tag builds the web app, extension zips, CLI tarball and `SHA256SUMS`, and publishes a GitHub Release.
- Per-page titles and share images for X, WeChat, Weibo and Xiaohongshu; Privacy page; FAQ; README in five more languages; CONTRIBUTING, SECURITY, PRIVACY, DISCLAIMER; issue templates.

### Changed
- Passwords written after 密码 / 口令 with only a space ("密码 qwer1567") are now caught.
- Light theme fixes on the Redact page (restored text and chips were hard to read).
- The extension's name is now "Parachute: AI privacy guard and trap scanner" (Firefox limits names to 45 characters).

## [0.1.0]

First version: Scanner, Trap Museum, Redact (text and screenshots), Chrome extension with the chat-site guard, CLI and MCP server.
