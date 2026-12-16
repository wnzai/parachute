<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <b>한국어</b> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center"><b>AI가 보기 전에 개인정보를 가리세요.</b><br>대화를 붙여넣거나 스크린샷을 끌어다 놓으세요. 전화번호, 신분증 번호, 카드 번호, 키, 비밀번호를 기기 안에서 가린 뒤 ChatGPT나 Claude에 보낼 수 있습니다. 답변은 나중에 되돌릴 수 있습니다.</p>

<p align="center"><b>설치 없이 바로 써보기:</b> <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">wunianze666-netizen.github.io/parachute</a> · 휴대폰 지원, 오프라인 작동</p>

<p align="center"><code>npx github:wunianze666-netizen/parachute setup</code> · Claude Code, Cursor, Codex 등에 MCP 서버 추가 · Node.js 18+</p>

<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?include_prereleases&label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="Parachute 웹사이트에서의 실제 사용: 가짜 전화번호, 이메일, 카드 번호, API 키가 담긴 메시지를 붙여넣으면 [PHONE_1] 같은 자리표시자로 바뀌고, 자리표시자를 쓴 AI 답변을 다시 붙여넣고 되돌리기를 누르면 실제 값이 돌아옵니다.">
  </picture>
</p>

<p align="center"><a href="https://wunianze666-netizen.github.io/parachute/">웹사이트</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">써보기</a> · <a href="#설치">설치</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/bench">벤치마크</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/arena">아레나</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/faq">FAQ</a> · <a href="../../PRIVACY.md">개인정보</a> · <a href="../../DISCLAIMER.md">면책 조항</a></p>

중국어와 영어 합성 샘플 486개로 측정: 템플릿 대화, 이메일, 양식에서 **100%** (95% 구간 98.8–100%), 실제처럼 쓴 메시지 64개에서 **93.7%**, 정밀도 **100%**, 비슷하지만 무해한 텍스트 128개 중 오탐 0개. 스크린샷 48장에서 **79.1%** 를 가렸습니다. 이름만 있는 경우, 손글씨, 번지 없는 주소는 찾지 못합니다.

별도 평가 데이터와 Presidio 비교 결과는 [영어판](../../README.md#measured)에 있습니다. 한국어판에도 추후 반영합니다.

반대 방향도 막습니다: **스캐너** 는 페이지, 이메일, 스크린샷에 숨겨진 AI 에이전트용 지시를 에이전트가 읽기 전에 찾아냅니다.

## 사용 방법

1. **가리기**: 텍스트나 스크린샷을 넣으면 개인정보가 `[PHONE_1]` 또는 검은 막대로 바뀝니다.
2. **AI에게 묻기**: 안전한 사본을 보내세요. AI는 질문을 이해하지만 실제 데이터는 보지 못합니다.
3. **되돌리기**: 답변을 다시 붙여넣으면 기기 안에서 실제 값으로 바뀝니다.

## 설치

| 원하는 것 | 방법 |
|---|---|
| 지금 바로, 어떤 기기든 | [웹사이트](https://wunianze666-netizen.github.io/parachute/)를 여세요. |
| 휴대폰이나 컴퓨터 앱으로 | 사이트에서 **설치**(Chrome, Edge), **공유 → 홈 화면에 추가**(iPhone, iPad), **파일 → Dock에 추가**(Mac Safari). 오프라인에서도 작동합니다. |
| 브라우저 확장 | Releases에서 [Chrome](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-chrome.zip), [Edge](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-edge.zip), [Firefox](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-firefox.zip)용 zip을 받아 [설치 페이지](https://wunianze666-netizen.github.io/parachute/#/install)의 3단계를 따르세요. 스토어 버전은 준비 중입니다. |
| 코딩 에이전트(MCP) | `npx github:wunianze666-netizen/parachute setup`, 확인은 `… doctor` |
| 명령줄 | `npm i -g https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute.tgz` 후 `parachute redact chat.txt` |
| npm | `npx parachute-scan` (곧 공개) |

`parachute setup` 은 Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI, VS Code를 찾아 MCP 서버를 추가합니다. 바꾸기 전에 설정 파일을 백업하고, 읽을 수 없는 파일은 덮어쓰지 않습니다. `parachute doctor` 는 빠진 것을 쉽게 알려 줍니다.

## 한계

- 이름만 있는 경우는 찾지 않습니다(의도된 선택).
- 번지 없는 주소는 놓칩니다.
- 일부 유선전화를 놓치거나 운송장 번호를 전화번호로 잘못 인식할 수 있습니다.
- 짧거나 라벨이 없거나 공백을 포함한 비밀번호는 일부만 가리거나 놓칠 수 있습니다.
- 손글씨, 종이 사진, 작거나 흐린 글씨는 잘 읽지 못합니다. 휴대폰 스크린샷이 컴퓨터보다 정확도가 낮습니다.
- 테스트 데이터는 이 프로젝트가 만든 합성 데이터입니다. 수치를 상한으로 보고 보내기 전에 꼭 확인하세요.

개인정보: 붙여넣은 내용은 기기를 떠나지 않습니다. [PRIVACY.md](../../PRIVACY.md)

자세한 내용은 [영어 README](../../README.md)를 참고하세요.
