<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>日本語</b> · <a href="README.ko.md">한국어</a> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center"><b>AI に見せる前に、個人情報をマスク。</b><br>チャットを貼り付けるか、スクリーンショットをドロップするだけ。電話番号、ID 番号、カード番号、キー、パスワードを端末の中で隠してから ChatGPT や Claude に送れます。回答はあとで元に戻せます。</p>

<p align="center"><b>インストール不要で試す:</b> <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">wunianze666-netizen.github.io/parachute</a> · スマホ対応、オフラインでも動作</p>

<p align="center"><code>npx github:wunianze666-netizen/parachute setup</code> · Claude Code、Cursor、Codex などに MCP サーバーを追加 · Node.js 18+</p>

<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?include_prereleases&label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="Parachute の Web サイトでの実際の操作：偽の電話番号、メール、カード番号、API キーを含むメッセージを貼ると [PHONE_1] などに置き換わり、プレースホルダーを使った AI の回答を貼り戻すと元の値に戻ります。">
  </picture>
</p>

<p align="center"><a href="https://wunianze666-netizen.github.io/parachute/">Web サイト</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">試す</a> · <a href="#インストール">インストール</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/bench">ベンチマーク</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/arena">アリーナ</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/faq">FAQ</a> · <a href="../../PRIVACY.md">プライバシー</a> · <a href="../../DISCLAIMER.md">免責事項</a></p>

中国語と英語の合成サンプル 486 件で測定：テンプレートのチャット、メール、フォームで **100%**（95% 区間 98.8–100%）、実際の文面に似せた 64 件で **93.7%**、適合率 **100%**、無害な類似テキスト 128 件で誤検出 0 件。スクショ 48 枚で **79.1%** の値を隠せました。単独の人名、手書き文字、番地のない住所は検出できません。

保留データと Presidio 比較の結果は[英語版](../../README.md#measured)に掲載しています。日本語版は後日更新します。

逆方向も守ります：**スキャナー** は、ページ、メール、スクショに隠された AI エージェント向けの指示を、エージェントが読む前に見つけます。

## 使い方

1. **マスク**：テキストかスクショを入れると、個人情報が `[PHONE_1]` や黒塗りに置き換わります。
2. **AI に聞く**：安全なコピーを送ります。AI は質問を理解できますが、本当のデータは見えません。
3. **元に戻す**：回答を貼り戻すと、端末内で元の値に戻ります。

## インストール

| 目的 | 方法 |
|---|---|
| 今すぐ、どの端末でも | [Web サイト](https://wunianze666-netizen.github.io/parachute/) を開くだけ。 |
| スマホやパソコンのアプリとして | サイトで **インストール**（Chrome、Edge）、**共有 → ホーム画面に追加**（iPhone、iPad）、**ファイル → Dock に追加**（Mac の Safari）。オフラインでも動きます。 |
| ブラウザ拡張機能 | Releases から [Chrome](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-chrome.zip)、[Edge](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-edge.zip)、[Firefox](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-firefox.zip) 用 zip をダウンロードし、[インストールページ](https://wunianze666-netizen.github.io/parachute/#/install) の 3 ステップで追加。ストア版は準備中。 |
| コーディングエージェント（MCP） | `npx github:wunianze666-netizen/parachute setup`、確認は `… doctor` |
| コマンドライン | `npm i -g https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute.tgz` のあと `parachute redact chat.txt` |
| npm | `npx parachute-scan`（近日公開） |

`parachute setup` は Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI、VS Code を見つけて MCP サーバーを追加します。変更前に設定ファイルをバックアップし、読めないファイルは上書きしません。`parachute doctor` は足りないものを分かりやすく伝えます。

## 制限事項

- 単独の人名は検出しません（意図的です）。
- 番地のない住所は見逃します。
- 一部の固定電話番号を見逃したり、配送の追跡番号を電話番号と誤認したりすることがあります。
- 短いパスワードやラベルのないもの、空白を含むものは、見逃したり一部しか隠せなかったりすることがあります。
- 手書き文字、紙の写真、小さい・ぼやけた文字はよく読めません。スマホのスクショはパソコンより精度が落ちます。
- テストデータはこのプロジェクトが作った合成データです。数値は上限と考え、送る前に必ず確認してください。

プライバシー：貼り付けた内容は端末から出ません。[PRIVACY.md](../../PRIVACY.md)

詳しい説明は [英語の README](../../README.md) をご覧ください。
