<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>繁體中文</b> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center"><b>傳給 AI 之前，先把隱私打上碼。</b><br>貼上聊天紀錄或拖入截圖，手機號碼、身分證字號、信用卡號、金鑰和密碼會在你的裝置上被遮住，再傳給 ChatGPT、Claude 或任何人。AI 回答後一鍵還原。</p>

<p align="center"><b>馬上試試，免安裝:</b> <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">wunianze666-netizen.github.io/parachute</a> · 手機能用，離線能用</p>

<p align="center"><code>npx github:wunianze666-netizen/parachute setup</code> · 把 MCP 服務加到 Claude Code、Cursor、Codex 等 · Node.js 18+</p>

<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?include_prereleases&label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="Parachute 網站上的真實操作：貼上含假手機號碼、郵件、卡號和 API 金鑰的訊息，它們變成 [PHONE_1] 這樣的佔位符；把用到佔位符的 AI 回答貼回來，按還原後換回真實內容。">
  </picture>
</p>

<p align="center"><a href="https://wunianze666-netizen.github.io/parachute/">網站</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">試一試</a> · <a href="#安裝">安裝</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/bench">測評數據</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/arena">挑戰場</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/faq">常見問題</a> · <a href="../../PRIVACY.md">隱私</a> · <a href="../../DISCLAIMER.md">免責聲明</a></p>

在 486 筆中英文合成樣本上實測：模板化的聊天、郵件、表單中 **100%** 的隱私資料被辨識（95% 區間 98.8–100%），64 則仿真實訊息中 **93.7%**，精確率 **100%**，128 筆干擾項誤報 0 筆。截圖：48 張聊天截圖中 **79.1%** 的隱私被遮住。單獨的人名、手寫字和沒有門牌號碼的地址辨識不了。

留出集與 Presidio 比較數據請先見[英文版](../../README.md#measured)，本頁將另行更新。

另一個方向：**掃描器** 能在 AI 代理讀網頁之前，找出網頁、郵件或截圖裡寫給它的隱藏指令。

## 怎麼用

1. **打碼**：貼上文字或截圖，隱私資料變成 `[PHONE_1]`、`[CARD_1]` 或黑條。
2. **問 AI**：把安全的版本傳出去，AI 看得懂問題，卻看不到真實資料。
3. **還原**：把回答貼回來，佔位符在你的裝置上換回真實內容。

## 安裝

| 你想要 | 這樣做 |
|---|---|
| 馬上用，任何裝置 | 開啟 [網站](https://wunianze666-netizen.github.io/parachute/)，什麼都不用裝。 |
| 手機或電腦上的應用程式 | 在網站上按 **安裝**（Chrome、Edge），或 **分享 → 加入主畫面**（iPhone、iPad），或 **檔案 → 加入 Dock**（Mac 的 Safari）。離線可用。 |
| 瀏覽器擴充功能 | 從 Releases 下載 [Chrome](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-chrome.zip)、[Edge](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-edge.zip) 或 [Firefox](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-firefox.zip) 版 zip，照 [安裝頁](https://wunianze666-netizen.github.io/parachute/#/install) 的三步裝好。商店版即將上架。 |
| 程式設計代理（MCP） | `npx github:wunianze666-netizen/parachute setup`，再用 `… doctor` 檢查 |
| 命令列 | `npm i -g https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute.tgz`，然後 `parachute redact chat.txt` |
| npm | `npx parachute-scan`（即將發布） |

`parachute setup` 會找到你電腦上的 Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI 和 VS Code 並加入 MCP 服務。修改前會先備份設定檔，無法解析的檔案絕不覆寫。`parachute doctor` 會清楚告訴你缺了什麼。

## 限制

- 單獨的人名不辨識，這是刻意的選擇。
- 沒有門牌號碼的地址會漏掉。
- 部分市話仍會漏掉。分段書寫的物流單號可能被誤判為電話。
- 短密碼、沒有提示詞的密碼或含空格的通關密語可能漏掉或只遮住一部分。
- 手寫字、紙張照片、截圖中很小或模糊的字常讀不出來；手機截圖比電腦截圖差。
- 測試集是本專案自己寫的合成資料，請把數字當作上限，傳送前再看一眼。

隱私：你貼上或拖入的內容不會離開你的裝置。詳見 [PRIVACY.md](../../PRIVACY.md)。

完整說明見 [英文 README](../../README.md)。
