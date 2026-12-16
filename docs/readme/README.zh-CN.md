<p align="center"><a href="../../README.md">English</a> · <b>简体中文</b> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center"><b>发给 AI 之前，先把隐私打上码。</b><br>粘贴聊天记录或拖入截图，手机号、身份证号、银行卡号、密钥和密码会在你的设备上被遮住，再发给 ChatGPT、Claude、豆包或任何人。AI 回答后一键还原。</p>

<p align="center"><b>马上试试，不用安装:</b> <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">wunianze666-netizen.github.io/parachute</a> · 手机能用，离线能用</p>

<p align="center"><code>npx github:wunianze666-netizen/parachute setup</code> · 把 MCP 服务加到 Claude Code、Cursor、Codex 等 · Node.js 18+</p>

<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?include_prereleases&label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="Parachute 网站上的真实操作：粘贴含假手机号、邮箱、卡号和 API 密钥的消息，它们变成 [PHONE_1] 这样的占位符；把用到占位符的 AI 回答粘回来，点还原后换回真实内容。">
  </picture>
</p>

<p align="center"><a href="https://wunianze666-netizen.github.io/parachute/">网站</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">试一试</a> · <a href="#安装">安装</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/bench">测评数据</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/arena">挑战场</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/faq">常见问题</a> · <a href="../../PRIVACY.md">隐私</a> · <a href="../../DISCLAIMER.md">免责声明</a></p>

在 486 条中英文合成样本上实测：模板化的聊天、邮件、表单中 **100%** 的隐私信息被识别（95% 区间 98.8–100%），64 条仿真实消息中 **84.3%**（73.5–91.2%），精确率 **100%**，128 条干扰项中误报 0 条。截图：48 张聊天截图中 **79.1%** 的隐私被遮住。单独的人名、手写字和没有门牌号的地址识别不了。

另一个方向：**扫描器** 能在你的 AI 智能体读网页之前，找出网页、邮件或截图里写给它的隐藏指令。

## 怎么用

1. **打码**：粘贴文字或截图，隐私信息变成 `[PHONE_1]`、`[CARD_1]` 或黑条。
2. **问 AI**：把安全的版本发出去，AI 看得懂问题，却看不到真实信息。
3. **还原**：把回答粘回来，占位符在你本机换回真实内容。

## 安装

| 你想要 | 这样做 |
|---|---|
| 马上用，任何设备 | 打开 [网站](https://wunianze666-netizen.github.io/parachute/)，什么都不用装。 |
| 手机或电脑上的应用 | 在网站上点 **安装**（Chrome、Edge），或 **分享 → 添加到主屏幕**（iPhone、iPad），或 **文件 → 添加到程序坞**（Mac 上的 Safari）。离线可用。安卓上可以把截图直接分享给它。 |
| 浏览器扩展 | 从 Releases 下载 [Chrome](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-chrome.zip)、[Edge](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-edge.zip) 或 [Firefox](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-firefox.zip) 版 zip，按 [安装页](https://wunianze666-netizen.github.io/parachute/#/install) 的三步装好。商店版即将上架。 |
| 编程智能体（MCP） | `npx github:wunianze666-netizen/parachute setup`，再用 `… doctor` 检查 |
| 命令行 | `npm i -g https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute.tgz`，然后 `parachute redact chat.txt` |
| npm | `npx parachute-scan`（即将发布） |

`parachute setup` 会找到你电脑上的 Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI 和 VS Code，并把 MCP 服务加进去。改之前先备份每个配置文件（`<文件>.parachute-bak`），解析不了的文件绝不覆盖。`parachute doctor` 用大白话告诉你缺了什么。

## 局限

- 单独出现的人名（张伟、Alex Chen）不识别，这是有意的选择。
- 没有门牌号的地址（“北京市朝阳区望京”）会漏掉。
- 不带区号的座机、用汉字写的号码（一三八……）、每位之间都加了符号的号码会漏掉。
- 没有“密码”标签的密码（“admin / Panda@1314”）会漏掉。
- 手写字、纸张照片、截图里很小或模糊的字经常读不出来；手机截图比电脑截图差。
- 测试集是本项目自己写的合成数据，请把这些数字当作上限，发送前自己再看一眼。

隐私：你粘贴或拖入的内容不会离开你的设备。详见 [PRIVACY.md](../../PRIVACY.md)。

完整说明（检测方式、扫描器、陷阱博物馆、CLI、MCP、扩展、代码库）见 [英文 README](../../README.md)。
