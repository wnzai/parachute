<p align="center"><a href="../../README.md">English</a> · <b>简体中文</b> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/pages.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/pages.yml/badge.svg" alt="Pages"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center"><b>发给 AI 之前，先把隐私打上码。</b><br>
用占位符替换文字中的隐私信息，收到 AI 回复后再一键还原。也可以遮住截图里的敏感内容，或扫描网页中的隐藏指令。所有检测都在本机完成。</p>

<p align="center"><a href="https://wunianze666-netizen.github.io/parachute/?lang=zh#/redact/example"><b>立即体验</b></a> · <a href="#安装">安装</a> · <a href="#实测数据">实测数据</a> · <a href="https://wunianze666-netizen.github.io/parachute/?lang=zh#/arena">挑战场</a> · <a href="../../README.md">English README</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="Parachute 网站上的真实操作：粘贴含假手机号、邮箱、卡号和 API 密钥的消息，它们变成 [PHONE_1] 这样的占位符；把用到占位符的 AI 回答粘回来，点还原后换回真实内容。">
  </picture>
</p>

在 486 条中英文合成消息中，Parachute 识别了 448 个隐私值中的 421 个（召回率 93.9%，精确率 100%）。另外 370 条留出样本中的 270 个电话和密码全部识别，同一快递单号误报两次，精确率 99.2%。[查看测评与对比](#实测数据)。

## 怎么用

1. **打码**。粘贴文字，手机号、证件号、银行卡号、密钥和密码等会替换为 `[PHONE_1]` 这样的占位符。截图由本机 OCR 识别，可手动增删遮挡框。
2. **问 AI**。检查有无遗漏，再将处理后的文字或图片发给 AI。首次加载网页后可离线使用，截图识别需要先缓存语言文件。
3. **还原文字**。在同一标签页粘贴 AI 的回复，点击「还原」即可换回原文。导出图片上的实色遮挡无法还原。

也可以用[扫描器](https://wunianze666-netizen.github.io/parachute/?lang=zh#/scan)检查网页、邮件或截图中可能误导 AI 智能体的隐藏指令。

## 安装

| 你想要 | 这样做 |
|---|---|
| 马上用，任何设备 | 打开 [网站](https://wunianze666-netizen.github.io/parachute/?lang=zh)，什么都不用装。 |
| 手机或电脑上的应用 | 在网站上点 **安装**（Chrome、Edge），或 **分享 → 添加到主屏幕**（iPhone、iPad），或 **文件 → 添加到程序坞**（Mac 上的 Safari）。离线可用。安卓上可以把截图直接分享给它。 |
| 浏览器扩展 | 从 Releases 下载 [Chrome](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-chrome.zip)、[Edge](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-edge.zip) 或 [Firefox](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-firefox.zip) 版 zip，按 [安装页](https://wunianze666-netizen.github.io/parachute/?lang=zh#/install) 的三步装好。 |
| 编程智能体（MCP） | `npx github:wunianze666-netizen/parachute setup`，再用 `npx github:wunianze666-netizen/parachute doctor` 检查 |
| 命令行 | `npm i -g https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute.tgz`，然后 `parachute redact chat.txt` |

CLI 和 MCP 需要 Node.js 18 或更高版本。安装包由 [GitHub Releases](https://github.com/wunianze666-netizen/parachute/releases/latest) 提供，尚未发布到 npm 或浏览器商店。可用 `sha256sum -c SHA256SUMS --ignore-missing` 校验下载文件。

`parachute setup` 会找到你电脑上的 Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI 和 VS Code，并把 MCP 服务加进去。改之前先备份每个配置文件（`<文件>.parachute-bak`），解析不了的文件绝不覆盖。`parachute doctor` 用大白话告诉你缺了什么。

## 实测数据

[查看交互式测评](https://wunianze666-netizen.github.io/parachute/?lang=zh#/bench) · [复现步骤与评分方法](../../bench/presidio/README.md)

原始集的 486 条消息用于开发。334 个模板隐私值的召回率为 100%，64 个仿真实消息中的值为 93.7%，50 个已知难例为 54%。128 条干扰项没有误报。运行 `npm run bench` 可复现原始集，运行 `node bench/heldout/score.mjs` 可复现留出集。百分比向下截取至小数点后一位。

我们先提交了 [370 条留出样本](../../bench/heldout/pii.json)（`801d18c`），再修改检测器（`30c1758`）。修改前只查看了留出集旧版汇总分数，看到新版结果后没有继续调参。

| 数据集与类型 | 标注数 | 修改前召回率 / 精确率 | 修改后召回率 / 精确率 |
|---|---:|---:|---:|
| 原始集电话 | 86 | 76.7% / 100% | 98.8% / 100% |
| 原始集密码 | 34 | 70.5% / 100% | 100% / 100% |
| 留出集电话 | 150 | 56.6% / 100% | 100% / 98.6% |
| 留出集密码 | 120 | 74.1% / 100% | 100% / 100% |

原始集总召回率从 87.5% 升至 93.9%，精确率保持 100%。留出集总召回率从 64.4% 升至 100%，精确率从 100% 降至 99.2%。120 条干扰项中，同一 USPS 单号在聊天和表单中各被误报为电话一次。模板有重复，斜杠分隔的账号密码及 `Password -` 只在开发测试中覆盖。

### 与 Microsoft Presidio 同题对比

三种配置均处理相同的 856 条中英文文本。表中依次为**召回率 / 精确率 / 中位耗时（毫秒）**。耗时按含该类型的整条消息统计，在 Apple M5 上预热后计时，不含模型加载。召回要求同类型的单个结果完整覆盖标注。精确率在全部消息上计算，同类局部重叠也算正确，仍有可能遮挡不全。

| 类型（标注数） | Parachute | Presidio EN | Presidio ZH |
|---|---|---|---|
| 电话号码 (236) | 99.5% / 99.1% / 0.0055 | 78.3% / 90.3% / 2.0335 | 96.1% / 91.2% / 2.2498 |
| 密码 (154) | 100% / 100% / 0.0043 | 不支持 | 不支持 |
| 人名 (245) | 不支持 | 33.8% / 48.8% / 2.1132 | 57.5% / 64.3% / 2.2622 |
| 银行卡号 (62) | 100% / 100% / 0.0111 | 54.8% / 100% / 2.5546 | 54.8% / 100% / 3.2297 |
| 邮箱 (39) | 100% / 100% / 0.0095 | 100% / 100% / 3.5335 | 100% / 100% / 2.5335 |
| IP 地址 (10) | 100% / 100% / 0.0062 | 100% / 71.4% / 2.4049 | 100% / 71.4% / 2.5876 |
| IBAN 账号 (8) | 100% / 100% / 0.0132 | 100% / 100% / 2.2517 | 100% / 100% / 2.324 |
| 地址 (51) | 84.3% / 100% / 0.0053 | 不支持 | 不支持 |
| 身份证号 (35) | 88.5% / 100% / 0.0107 | 不支持 | 不支持 |
| 中国护照号 (20) | 100% / 100% / 0.0078 | 不支持 | 不支持 |
| 中国车牌号 (10) | 100% / 100% / 0.0048 | 不支持 | 不支持 |
| API 密钥 (39) | 100% / 100% / 0.0146 | 不支持 | 不支持 |
| 验证码 (28) | 85.7% / 100% / 0.0044 | 不支持 | 不支持 |
| 登录令牌 (JWT) (8) | 100% / 100% / 0.0409 | 不支持 | 不支持 |
| 私钥 (8) | 100% / 100% / 0.0374 | 不支持 | 不支持 |

Presidio EN 使用默认英文配置。ZH 使用中文模型和五类通用规则，电话地区增加了中国。两者都使用默认分数阈值 0。这里的“不支持”指所测配置没有对应识别器。地点不能等同于完整街道地址，美国护照的格式也与中国护照不同。

**Presidio 在人名上胜出。** 原有 10 个独立人名中，英文配置完整识别 4 个，中文配置识别 6 个。Parachute 不识别人名。为公平统计签名、联系人和表单，比较时对所有引擎补充了 235 处人名标注，不改变原始总分。三个配置都找到了所有邮箱和 IBAN。合成银行卡包含 19 位卡号，部分合成电话可能通不过地区有效性校验。

按[说明](../../bench/presidio/README.md)创建虚拟环境后运行 `npm run bench:presidio`。版本为 presidio-analyzer 2.2.366、spaCy 3.8.21、en_core_web_lg 和 zh_core_web_lg 3.8.0。[分组计数和耗时](../../bench/presidio/results.json)。

### 截图和隐藏指令

原始 48 张截图中，79.1% 出现了类型正确的遮挡框。另用 `npm run bench:ocr -- --heldout` 测试留出集的电话和密码截图，57 张中有 54 张出现了类型正确的框（94.7%）。两组各 16 张干扰截图均未画框。此项只检查框的类型，不能保证完全遮住每个像素。另测 130 个网页，隐藏指令检测的召回率为 85.7%，精确率为 100%。

## 局限

- 单独出现的人名（张伟、Alex Chen）不识别，这是有意的选择。
- 没有门牌号的地址（“北京市朝阳区望京”）会漏掉。
- 部分座机号码仍会漏掉。分组书写的快递单号可能被误报为电话。
- 短密码、没有提示词的密码和带空格的口令可能漏掉或只遮住一部分。
- 手写字、纸张照片、截图里很小或模糊的字经常读不出来；手机截图比电脑截图差。
- 测试集是本项目自己写的合成数据，请把这些数字当作上限，发送前自己再看一眼。

隐私：你粘贴或拖入的内容不会离开你的设备。详见 [PRIVACY.md](../../PRIVACY.md)。

完整说明（检测方式、扫描器、陷阱博物馆、CLI、MCP、扩展、代码库）见 [英文 README](../../README.md)。
