# Write docs/readme/README.<lang>.md from one template and the benchmark
# numbers in bench/results.json. Run after npm run bench.
#   python3 scripts/make-readme-i18n.py
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
r = json.loads((root / 'bench/results.json').read_text())
P, I, O = r['pii'], r['injection'], r['ocr']
SITE = 'https://wunianze666-netizen.github.io/parachute/'
REL = 'https://github.com/wunianze666-netizen/parachute/releases/latest/download'
LANGS = [('en', 'English', '../../README.md'), ('zh-CN', '简体中文', 'README.zh-CN.md'), ('zh-TW', '繁體中文', 'README.zh-TW.md'), ('ja', '日本語', 'README.ja.md'), ('ko', '한국어', 'README.ko.md'), ('es', 'Español', 'README.es.md')]
def bar(cur):
    return '<p align="center">' + ' · '.join(f'<b>{n}</b>' if l == cur else f'<a href="{href}">{n}</a>' for l, n, href in LANGS) + '</p>'

T = {
 'zh-CN': dict(
  line='发给 AI 之前，先把隐私打上码。',
  sub='粘贴聊天记录或拖入截图，手机号、身份证号、银行卡号、密钥和密码会在你的设备上被遮住，再发给 ChatGPT、Claude、豆包或任何人。AI 回答后一键还原。',
  try_='马上试试，不用安装', try2='手机能用，离线能用',
  setup='把 MCP 服务加到 Claude Code、Cursor、Codex 等', alt='Parachute 网站上的真实操作：粘贴含假手机号、邮箱、卡号和 API 密钥的消息，它们变成 [PHONE_1] 这样的占位符；把用到占位符的 AI 回答粘回来，点还原后换回真实内容。',
  links=['网站', '试一试', '安装', '测评数据', '挑战场', '常见问题', '隐私', '免责声明'],
  measured=f'在 {P["samples"]} 条中英文合成样本上实测：模板化的聊天、邮件、表单中 **{P["recallMain"]}%** 的隐私信息被识别（95% 区间 {P["recallMainCI"][0]}–{P["recallMainCI"][1]}%），{P["wildLabels"]} 条仿真实消息中 **{P["recallWild"]}%**（{P["recallWildCI"][0]}–{P["recallWildCI"][1]}%），精确率 **{P["precision"]}%**，{P["clean"]} 条干扰项中误报 {P["cleanFlagged"]} 条。截图：{O["images"]} 张聊天截图中 **{O["recall"]}%** 的隐私被遮住。单独的人名、手写字和没有门牌号的地址识别不了。',
  scanner='另一个方向：**扫描器** 能在你的 AI 智能体读网页之前，找出网页、邮件或截图里写给它的隐藏指令。',
  h_how='怎么用', how=['**打码**：粘贴文字或截图，隐私信息变成 `[PHONE_1]`、`[CARD_1]` 或黑条。', '**问 AI**：把安全的版本发出去，AI 看得懂问题，却看不到真实信息。', '**还原**：把回答粘回来，占位符在你本机换回真实内容。'],
  h_install='安装', inst=[('马上用，任何设备', f'打开 [网站]({SITE})，什么都不用装。'), ('手机或电脑上的应用', '在网站上点 **安装**（Chrome、Edge），或 **分享 → 添加到主屏幕**（iPhone、iPad），或 **文件 → 添加到程序坞**（Mac 上的 Safari）。离线可用。安卓上可以把截图直接分享给它。'), ('浏览器扩展', f'从 Releases 下载 [Chrome]({REL}/parachute-extension-chrome.zip)、[Edge]({REL}/parachute-extension-edge.zip) 或 [Firefox]({REL}/parachute-extension-firefox.zip) 版 zip，按 [安装页]({SITE}#/install) 的三步装好。商店版即将上架。'), ('编程智能体（MCP）', '`npx github:wunianze666-netizen/parachute setup`，再用 `… doctor` 检查'), ('命令行', f'`npm i -g {REL}/parachute.tgz`，然后 `parachute redact chat.txt`'), ('npm', '`npx parachute-scan`（即将发布）')],
  setup_note='`parachute setup` 会找到你电脑上的 Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI 和 VS Code，并把 MCP 服务加进去。改之前先备份每个配置文件（`<文件>.parachute-bak`），解析不了的文件绝不覆盖。`parachute doctor` 用大白话告诉你缺了什么。',
  h_limits='局限', limits=['单独出现的人名（张伟、Alex Chen）不识别，这是有意的选择。', '没有门牌号的地址（“北京市朝阳区望京”）会漏掉。', '不带区号的座机、用汉字写的号码（一三八……）、每位之间都加了符号的号码会漏掉。', '没有“密码”标签的密码（“admin / Panda@1314”）会漏掉。', '手写字、纸张照片、截图里很小或模糊的字经常读不出来；手机截图比电脑截图差。', '测试集是本项目自己写的合成数据，请把这些数字当作上限，发送前自己再看一眼。'],
  more='完整说明（检测方式、扫描器、陷阱博物馆、CLI、MCP、扩展、代码库）见 [英文 README](../../README.md)。', table=['你想要', '这样做'],
  privacy='隐私：你粘贴或拖入的内容不会离开你的设备。详见 [PRIVACY.md](../../PRIVACY.md)。'),
 'zh-TW': dict(
  line='傳給 AI 之前，先把隱私打上碼。',
  sub='貼上聊天紀錄或拖入截圖，手機號碼、身分證字號、信用卡號、金鑰和密碼會在你的裝置上被遮住，再傳給 ChatGPT、Claude 或任何人。AI 回答後一鍵還原。',
  try_='馬上試試，免安裝', try2='手機能用，離線能用',
  setup='把 MCP 服務加到 Claude Code、Cursor、Codex 等', alt='Parachute 網站上的真實操作：貼上含假手機號碼、郵件、卡號和 API 金鑰的訊息，它們變成 [PHONE_1] 這樣的佔位符；把用到佔位符的 AI 回答貼回來，按還原後換回真實內容。',
  links=['網站', '試一試', '安裝', '測評數據', '挑戰場', '常見問題', '隱私', '免責聲明'],
  measured=f'在 {P["samples"]} 筆中英文合成樣本上實測：模板化的聊天、郵件、表單中 **{P["recallMain"]}%** 的隱私資料被辨識（95% 區間 {P["recallMainCI"][0]}–{P["recallMainCI"][1]}%），{P["wildLabels"]} 則仿真實訊息中 **{P["recallWild"]}%**，精確率 **{P["precision"]}%**，{P["clean"]} 筆干擾項誤報 {P["cleanFlagged"]} 筆。截圖：{O["images"]} 張聊天截圖中 **{O["recall"]}%** 的隱私被遮住。單獨的人名、手寫字和沒有門牌號碼的地址辨識不了。',
  scanner='另一個方向：**掃描器** 能在 AI 代理讀網頁之前，找出網頁、郵件或截圖裡寫給它的隱藏指令。',
  h_how='怎麼用', how=['**打碼**：貼上文字或截圖，隱私資料變成 `[PHONE_1]`、`[CARD_1]` 或黑條。', '**問 AI**：把安全的版本傳出去，AI 看得懂問題，卻看不到真實資料。', '**還原**：把回答貼回來，佔位符在你的裝置上換回真實內容。'],
  h_install='安裝', inst=[('馬上用，任何裝置', f'開啟 [網站]({SITE})，什麼都不用裝。'), ('手機或電腦上的應用程式', '在網站上按 **安裝**（Chrome、Edge），或 **分享 → 加入主畫面**（iPhone、iPad），或 **檔案 → 加入 Dock**（Mac 的 Safari）。離線可用。'), ('瀏覽器擴充功能', f'從 Releases 下載 [Chrome]({REL}/parachute-extension-chrome.zip)、[Edge]({REL}/parachute-extension-edge.zip) 或 [Firefox]({REL}/parachute-extension-firefox.zip) 版 zip，照 [安裝頁]({SITE}#/install) 的三步裝好。商店版即將上架。'), ('程式設計代理（MCP）', '`npx github:wunianze666-netizen/parachute setup`，再用 `… doctor` 檢查'), ('命令列', f'`npm i -g {REL}/parachute.tgz`，然後 `parachute redact chat.txt`'), ('npm', '`npx parachute-scan`（即將發布）')],
  setup_note='`parachute setup` 會找到你電腦上的 Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI 和 VS Code 並加入 MCP 服務。修改前會先備份設定檔，無法解析的檔案絕不覆寫。`parachute doctor` 會清楚告訴你缺了什麼。',
  h_limits='限制', limits=['單獨的人名不辨識，這是刻意的選擇。', '沒有門牌號碼的地址會漏掉。', '不帶區碼的市話、用國字寫的號碼、每位數字之間都加符號的號碼會漏掉。', '沒有「密碼」標籤的密碼會漏掉。', '手寫字、紙張照片、截圖中很小或模糊的字常讀不出來；手機截圖比電腦截圖差。', '測試集是本專案自己寫的合成資料，請把數字當作上限，傳送前再看一眼。'],
  more='完整說明見 [英文 README](../../README.md)。', table=['你想要', '這樣做'],
  privacy='隱私：你貼上或拖入的內容不會離開你的裝置。詳見 [PRIVACY.md](../../PRIVACY.md)。'),
 'ja': dict(
  line='AI に見せる前に、個人情報をマスク。',
  sub='チャットを貼り付けるか、スクリーンショットをドロップするだけ。電話番号、ID 番号、カード番号、キー、パスワードを端末の中で隠してから ChatGPT や Claude に送れます。回答はあとで元に戻せます。',
  try_='インストール不要で試す', try2='スマホ対応、オフラインでも動作',
  setup='Claude Code、Cursor、Codex などに MCP サーバーを追加', alt='Parachute の Web サイトでの実際の操作：偽の電話番号、メール、カード番号、API キーを含むメッセージを貼ると [PHONE_1] などに置き換わり、プレースホルダーを使った AI の回答を貼り戻すと元の値に戻ります。',
  links=['Web サイト', '試す', 'インストール', 'ベンチマーク', 'アリーナ', 'FAQ', 'プライバシー', '免責事項'],
  measured=f'中国語と英語の合成サンプル {P["samples"]} 件で測定：テンプレートのチャット、メール、フォームで **{P["recallMain"]}%**（95% 区間 {P["recallMainCI"][0]}–{P["recallMainCI"][1]}%）、実際の文面に似せた {P["wildLabels"]} 件で **{P["recallWild"]}%**、適合率 **{P["precision"]}%**、無害な類似テキスト {P["clean"]} 件で誤検出 {P["cleanFlagged"]} 件。スクショ {O["images"]} 枚で **{O["recall"]}%** の値を隠せました。単独の人名、手書き文字、番地のない住所は検出できません。',
  scanner='逆方向も守ります：**スキャナー** は、ページ、メール、スクショに隠された AI エージェント向けの指示を、エージェントが読む前に見つけます。',
  h_how='使い方', how=['**マスク**：テキストかスクショを入れると、個人情報が `[PHONE_1]` や黒塗りに置き換わります。', '**AI に聞く**：安全なコピーを送ります。AI は質問を理解できますが、本当のデータは見えません。', '**元に戻す**：回答を貼り戻すと、端末内で元の値に戻ります。'],
  h_install='インストール', inst=[('今すぐ、どの端末でも', f'[Web サイト]({SITE}) を開くだけ。'), ('スマホやパソコンのアプリとして', 'サイトで **インストール**（Chrome、Edge）、**共有 → ホーム画面に追加**（iPhone、iPad）、**ファイル → Dock に追加**（Mac の Safari）。オフラインでも動きます。'), ('ブラウザ拡張機能', f'Releases から [Chrome]({REL}/parachute-extension-chrome.zip)、[Edge]({REL}/parachute-extension-edge.zip)、[Firefox]({REL}/parachute-extension-firefox.zip) 用 zip をダウンロードし、[インストールページ]({SITE}#/install) の 3 ステップで追加。ストア版は準備中。'), ('コーディングエージェント（MCP）', '`npx github:wunianze666-netizen/parachute setup`、確認は `… doctor`'), ('コマンドライン', f'`npm i -g {REL}/parachute.tgz` のあと `parachute redact chat.txt`'), ('npm', '`npx parachute-scan`（近日公開）')],
  setup_note='`parachute setup` は Claude Code、Claude Desktop、Cursor、Codex、Windsurf、Gemini CLI、VS Code を見つけて MCP サーバーを追加します。変更前に設定ファイルをバックアップし、読めないファイルは上書きしません。`parachute doctor` は足りないものを分かりやすく伝えます。',
  h_limits='制限事項', limits=['単独の人名は検出しません（意図的です）。', '番地のない住所は見逃します。', '国番号のない固定電話、漢字で書いた番号、1 桁ごとに記号を挟んだ番号は見逃します。', 'ラベルのないパスワードは見逃します。', '手書き文字、紙の写真、小さい・ぼやけた文字はよく読めません。スマホのスクショはパソコンより精度が落ちます。', 'テストデータはこのプロジェクトが作った合成データです。数値は上限と考え、送る前に必ず確認してください。'],
  more='詳しい説明は [英語の README](../../README.md) をご覧ください。', table=['目的', '方法'],
  privacy='プライバシー：貼り付けた内容は端末から出ません。[PRIVACY.md](../../PRIVACY.md)'),
 'ko': dict(
  line='AI가 보기 전에 개인정보를 가리세요.',
  sub='대화를 붙여넣거나 스크린샷을 끌어다 놓으세요. 전화번호, 신분증 번호, 카드 번호, 키, 비밀번호를 기기 안에서 가린 뒤 ChatGPT나 Claude에 보낼 수 있습니다. 답변은 나중에 되돌릴 수 있습니다.',
  try_='설치 없이 바로 써보기', try2='휴대폰 지원, 오프라인 작동',
  setup='Claude Code, Cursor, Codex 등에 MCP 서버 추가', alt='Parachute 웹사이트에서의 실제 사용: 가짜 전화번호, 이메일, 카드 번호, API 키가 담긴 메시지를 붙여넣으면 [PHONE_1] 같은 자리표시자로 바뀌고, 자리표시자를 쓴 AI 답변을 다시 붙여넣고 되돌리기를 누르면 실제 값이 돌아옵니다.',
  links=['웹사이트', '써보기', '설치', '벤치마크', '아레나', 'FAQ', '개인정보', '면책 조항'],
  measured=f'중국어와 영어 합성 샘플 {P["samples"]}개로 측정: 템플릿 대화, 이메일, 양식에서 **{P["recallMain"]}%** (95% 구간 {P["recallMainCI"][0]}–{P["recallMainCI"][1]}%), 실제처럼 쓴 메시지 {P["wildLabels"]}개에서 **{P["recallWild"]}%**, 정밀도 **{P["precision"]}%**, 비슷하지만 무해한 텍스트 {P["clean"]}개 중 오탐 {P["cleanFlagged"]}개. 스크린샷 {O["images"]}장에서 **{O["recall"]}%** 를 가렸습니다. 이름만 있는 경우, 손글씨, 번지 없는 주소는 찾지 못합니다.',
  scanner='반대 방향도 막습니다: **스캐너** 는 페이지, 이메일, 스크린샷에 숨겨진 AI 에이전트용 지시를 에이전트가 읽기 전에 찾아냅니다.',
  h_how='사용 방법', how=['**가리기**: 텍스트나 스크린샷을 넣으면 개인정보가 `[PHONE_1]` 또는 검은 막대로 바뀝니다.', '**AI에게 묻기**: 안전한 사본을 보내세요. AI는 질문을 이해하지만 실제 데이터는 보지 못합니다.', '**되돌리기**: 답변을 다시 붙여넣으면 기기 안에서 실제 값으로 바뀝니다.'],
  h_install='설치', inst=[('지금 바로, 어떤 기기든', f'[웹사이트]({SITE})를 여세요.'), ('휴대폰이나 컴퓨터 앱으로', '사이트에서 **설치**(Chrome, Edge), **공유 → 홈 화면에 추가**(iPhone, iPad), **파일 → Dock에 추가**(Mac Safari). 오프라인에서도 작동합니다.'), ('브라우저 확장', f'Releases에서 [Chrome]({REL}/parachute-extension-chrome.zip), [Edge]({REL}/parachute-extension-edge.zip), [Firefox]({REL}/parachute-extension-firefox.zip)용 zip을 받아 [설치 페이지]({SITE}#/install)의 3단계를 따르세요. 스토어 버전은 준비 중입니다.'), ('코딩 에이전트(MCP)', '`npx github:wunianze666-netizen/parachute setup`, 확인은 `… doctor`'), ('명령줄', f'`npm i -g {REL}/parachute.tgz` 후 `parachute redact chat.txt`'), ('npm', '`npx parachute-scan` (곧 공개)')],
  setup_note='`parachute setup` 은 Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI, VS Code를 찾아 MCP 서버를 추가합니다. 바꾸기 전에 설정 파일을 백업하고, 읽을 수 없는 파일은 덮어쓰지 않습니다. `parachute doctor` 는 빠진 것을 쉽게 알려 줍니다.',
  h_limits='한계', limits=['이름만 있는 경우는 찾지 않습니다(의도된 선택).', '번지 없는 주소는 놓칩니다.', '국가번호 없는 유선전화, 한자로 쓴 번호, 숫자마다 기호를 넣은 번호는 놓칩니다.', '라벨 없는 비밀번호는 놓칩니다.', '손글씨, 종이 사진, 작거나 흐린 글씨는 잘 읽지 못합니다. 휴대폰 스크린샷이 컴퓨터보다 정확도가 낮습니다.', '테스트 데이터는 이 프로젝트가 만든 합성 데이터입니다. 수치를 상한으로 보고 보내기 전에 꼭 확인하세요.'],
  more='자세한 내용은 [영어 README](../../README.md)를 참고하세요.', table=['원하는 것', '방법'],
  privacy='개인정보: 붙여넣은 내용은 기기를 떠나지 않습니다. [PRIVACY.md](../../PRIVACY.md)'),
 'es': dict(
  line='Oculta tus datos privados antes de que la IA los vea.',
  sub='Pega un chat o suelta una captura. Teléfonos, números de identidad, tarjetas, claves y contraseñas se tapan en tu dispositivo antes de enviar nada a ChatGPT, Claude o quien sea. Luego restauras la respuesta.',
  try_='Pruébalo ya, sin instalar', try2='funciona en el móvil y sin conexión',
  setup='añade el servidor MCP a Claude Code, Cursor, Codex y más', alt='Uso real en la web de Parachute: se pega un mensaje con un teléfono, un correo, una tarjeta y una clave falsos; cada uno pasa a ser [PHONE_1] o similar; se pega la respuesta de la IA con los marcadores y Restaurar pone los valores reales.',
  links=['Web', 'Pruébalo', 'Instalar', 'Resultados', 'Arena', 'Preguntas', 'Privacidad', 'Aviso legal'],
  measured=f'Medido con {P["samples"]} muestras sintéticas en chino e inglés: **{P["recallMain"]}%** de los datos privados detectados en chats, correos y formularios de plantilla (intervalo 95% {P["recallMainCI"][0]}–{P["recallMainCI"][1]}%), **{P["recallWild"]}%** en {P["wildLabels"]} mensajes escritos como reales, precisión **{P["precision"]}%** y {P["cleanFlagged"]} falsas alarmas en {P["clean"]} textos parecidos pero inofensivos. Capturas: **{O["recall"]}%** de los valores tapados en {O["images"]} capturas de chat. No detecta nombres sueltos, letra manuscrita ni direcciones sin número.',
  scanner='También en la otra dirección: el **Escáner** encuentra instrucciones ocultas para agentes de IA en páginas, correos o capturas antes de que tu agente las lea.',
  h_how='Cómo funciona', how=['**Ocultar**: pega texto o una captura; los datos privados pasan a `[PHONE_1]` o a una barra negra.', '**Preguntar a la IA**: envía la copia segura. La IA entiende la pregunta, pero no ve tus datos reales.', '**Restaurar**: pega la respuesta; los marcadores vuelven a tus valores reales, en tu dispositivo.'],
  h_install='Instalar', inst=[('Usarlo ya, en cualquier dispositivo', f'Abre [la web]({SITE}). Nada que instalar.'), ('Una app en el móvil o el ordenador', 'En la web: **Instalar** (Chrome, Edge), **Compartir → Añadir a pantalla de inicio** (iPhone, iPad), **Archivo → Añadir al Dock** (Safari en Mac). Funciona sin conexión.'), ('La extensión del navegador', f'Descarga el zip para [Chrome]({REL}/parachute-extension-chrome.zip), [Edge]({REL}/parachute-extension-edge.zip) o [Firefox]({REL}/parachute-extension-firefox.zip) y sigue los 3 pasos de la [página de instalación]({SITE}#/install). En las tiendas: pronto.'), ('Tu agente de código (MCP)', '`npx github:wunianze666-netizen/parachute setup`, y `… doctor` para comprobar'), ('Línea de comandos', f'`npm i -g {REL}/parachute.tgz` y luego `parachute redact chat.txt`'), ('npm', '`npx parachute-scan` (pronto)')],
  setup_note='`parachute setup` busca Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI y VS Code y añade el servidor MCP a cada uno. Hace copia de cada archivo de configuración antes de cambiarlo y nunca sobrescribe uno que no pueda leer. `parachute doctor` dice claramente qué falta.',
  h_limits='Límites', limits=['No detecta nombres sueltos (es una decisión: parecen palabras normales).', 'Se le escapan las direcciones sin número.', 'Se le escapan fijos sin prefijo, números escritos en caracteres chinos y números con un símbolo entre cada cifra.', 'Se le escapan contraseñas sin etiqueta.', 'Letra manuscrita, fotos de papel y texto pequeño o borroso en capturas a menudo no se leen. Las capturas de móvil van peor que las de ordenador.', 'El conjunto de prueba es sintético y lo escribió este proyecto. Toma los números como un máximo y revisa antes de enviar.'],
  more='Documentación completa en el [README en inglés](../../README.md).', table=['Quieres', 'Haz esto'],
  privacy='Privacidad: lo que pegas o sueltas no sale de tu dispositivo. [PRIVACY.md](../../PRIVACY.md)'),
}
for lang, t in T.items():
    L = t['links']
    href = [SITE, SITE + '#/redact/example', '#' + t['h_install'].lower().replace(' ', '-'), SITE + '#/bench', SITE + '#/arena', SITE + '#/faq', '../../PRIVACY.md', '../../DISCLAIMER.md']
    md = f'''{bar(lang)}

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center"><b>{t['line']}</b><br>{t['sub']}</p>

<p align="center"><b>{t['try_']}:</b> <a href="{SITE}#/redact/example">wunianze666-netizen.github.io/parachute</a> · {t['try2']}</p>

<p align="center"><code>npx github:wunianze666-netizen/parachute setup</code> · {t['setup']} · Node.js 18+</p>

<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?include_prereleases&label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="{t['alt']}">
  </picture>
</p>

<p align="center">{' · '.join(f'<a href="{h}">{n}</a>' for n, h in zip(L, href))}</p>

{t['measured']}

{t['scanner']}

## {t['h_how']}

''' + '\n'.join(f'{i + 1}. {x}' for i, x in enumerate(t['how'])) + f'''

## {t['h_install']}

| {t['table'][0]} | {t['table'][1]} |
|---|---|
''' + ''.join(f'| {a} | {b} |\n' for a, b in t['inst']) + f'''
{t['setup_note']}

## {t['h_limits']}

''' + '\n'.join(f'- {x}' for x in t['limits']) + f'''

{t['privacy']}

{t['more']}
'''
    (root / f'docs/readme/README.{lang}.md').write_text(md)
print('wrote', len(T), 'translations')
