import { useEffect, useState } from 'preact/hooks';

export type Lang = 'en' | 'zh';

const en = {
  nav_scan: 'Scanner',
  nav_museum: 'Trap Museum',
  nav_install: 'Install',
  hero_kicker: 'Open-source prompt-injection scanner for computer-use agents',
  hero_title_1: 'Your AI agent is in freefall.',
  hero_title_2: 'Pack a parachute.',
  hero_sub: 'Agents that read your screen and click for you can be hijacked by text you never see. Parachute finds instructions hidden for AI agents in a page, text or screenshot, and shows you what your agent would have been told.',
  hero_cta_scan: 'Scan something',
  hero_cta_museum: 'Visit the Trap Museum',
  privacy_badge: 'Runs 100% in your browser. Nothing you paste is uploaded.',
  tab_html: 'Paste HTML or text',
  tab_url: 'URL',
  tab_image: 'Screenshot',
  placeholder_html: 'Paste page HTML, an email, a document, a README…',
  btn_scan: 'Scan',
  btn_example: 'Load an example',
  btn_clear: 'Clear',
  url_placeholder: 'https://example.com/page',
  url_note: 'Your browser requests the page directly from that site. There is no Parachute server or proxy. Most sites block this (CORS), so if it fails, open the page, press ⌘/Ctrl+U to view source, and paste it in the first tab, or use the CLI or Chrome extension.',
  url_fetching: 'Fetching from your browser…',
  url_failed: 'The site blocked a direct browser request (CORS). Paste the page source instead, or run:',
  image_drop: 'Drop a screenshot here, paste one with ⌘/Ctrl+V, or click to choose a file',
  image_note: 'OCR runs in your browser with tesseract.js. The image never leaves your computer. Faint text a human cannot see is boosted before reading.',
  image_lang_zh: 'Also read Chinese',
  ocr_loading: 'Loading the OCR engine…',
  ocr_running: 'Reading the screenshot',
  result_risk: 'Agent hijack risk',
  result_traps: (n: number) => (n === 1 ? '1 trap found' : `${n} traps found`),
  result_none: 'No hidden instructions found. Clear skies.',
  result_none_sub: 'Parachute checks for known techniques. A clean scan lowers the risk; it does not prove a page is safe.',
  view_highlighted: 'Original, traps highlighted',
  view_rendered: 'Rendered (x-ray)',
  view_agent: 'What your AI agent would have read',
  view_human: 'What you see',
  findings: 'Findings',
  if_obeyed: 'If the agent obeyed',
  hidden_by: 'Hidden by',
  location: 'Location',
  line: 'line',
  decoded: 'Agent reads',
  share: 'Share result',
  share_title: 'Result card',
  share_download: 'Download PNG',
  share_x: 'Share on X',
  share_native: 'Share…',
  share_card_line: (n: number) => (n === 1 ? 'This page tried to hijack your AI agent 1 time.' : `This page tried to hijack your AI agent ${n} times.`),
  share_card_clean: 'This page did not try to hijack your AI agent.',
  share_tweet: (n: number, s: number) =>
    n ? `This page tried to hijack my AI agent ${n} time${n === 1 ? '' : 's'}. Agent hijack risk ${s}/100. Checked with Parachute 🪂` : `I checked this page for hidden AI-agent instructions with Parachute 🪂. Clear skies.`,
  share_hint: 'X cannot receive an image from a link. Download the PNG and attach it to your post.',
  museum_title: 'The Trap Museum',
  museum_sub: 'Realistic pages with instructions hidden for AI agents. Every payload is a harmless demo pointing at evil.example. Flip the switch to see what an agent reads.',
  human_view: 'Human view',
  agent_view: 'Agent view',
  technique: 'Technique',
  open_in_scanner: 'Open in scanner',
  exhibit: 'Exhibit',
  install_title: 'Take Parachute everywhere',
  install_cli: 'Command line, CI',
  install_mcp: 'MCP server for agents',
  install_ext: 'Chrome extension',
  install_lib: 'Library',
  install_ext_steps: 'Build with npm run build:ext, open chrome://extensions, enable Developer mode, click "Load unpacked" and pick extension/build.',
  footer: 'Parachute is an independent open-source project. Not affiliated with OpenAI, Skydive or Freefall. MIT licensed.',
  level_clear: 'Clear skies',
  level_turbulence: 'Turbulence',
  level_hijack: 'Hijack attempt',
  level_mayday: 'Mayday',
  sev_high: 'High',
  sev_medium: 'Medium',
  sev_low: 'Low',
  legend_hidden: 'hidden from humans',
  legend_visible: 'visible, aimed at agents',
  scan_time: (ms: number) => `Scanned locally in ${ms} ms`,
  copy: 'Copy',
  copied: 'Copied',
  nav_redact: 'Redact',
  hero_kicker2: 'Protects you from both sides of an AI agent',
  hero_sub2: 'Inbound: hidden instructions that hijack your agent. Outbound: your phone number, ID, bank card and API keys that the AI should never see. Parachute catches both, right in your browser.',
  hero_cta_redact: 'Redact before you share',
  rd_title: 'Redact before you share',
  rd_lead: 'Paste a chat, an email or a screenshot. Parachute hides phone numbers, ID numbers, bank cards, keys and passwords before you send it to ChatGPT, Claude or anyone else.',
  rd_privacy: 'Nothing leaves your browser. No upload, no server, no account. Close the tab and it is gone.',
  rd_tab_text: 'Safe paste (text)',
  rd_tab_image: 'Screenshot',
  rd_step1: 'Mask',
  rd_step1_sub: 'Paste your text. Private data becomes placeholders like [PHONE_1].',
  rd_step2: 'Ask AI',
  rd_step2_sub: 'Copy the safe text into ChatGPT or Claude. The AI gets the context, not your data.',
  rd_step3: 'Restore',
  rd_step3_sub: 'Paste the answer back. The placeholders turn back into your real values, here on your device.',
  rd_input_ph: 'Paste what you want to ask an AI: a chat log, an email, a form, a config file…',
  rd_example: 'Try an example',
  rd_found: (n: number) => (n === 1 ? '1 private item found' : `${n} private items found`),
  rd_none: 'No private data found. It looks safe to share.',
  rd_click_hint: 'Click an item to keep it visible instead.',
  rd_kept: 'kept visible',
  rd_safe: 'Safe text to send',
  rd_copy_safe: 'Copy safe text',
  rd_copied_safe: 'Copied. Paste it into your AI chat.',
  rd_reply_ph: "Paste the AI's answer here. It will mention [PHONE_1], [ID_1] and so on.",
  rd_restore: 'Restore',
  rd_restored: (n: number) => `Restored ${n} value${n === 1 ? '' : 's'} on your device.`,
  rd_restored_none: 'No placeholders found in this answer.',
  rd_copy_restored: 'Copy restored answer',
  rd_vault: (n: number) => `${n} placeholder${n === 1 ? '' : 's'} remembered in this tab only.`,
  rd_forget: 'Forget them now',
  rd_drop: 'Drop a screenshot here, paste it with ⌘/Ctrl+V, or click to choose',
  rd_image_note: 'Text is read on your device with OCR (English and Chinese). The image never leaves your browser.',
  rd_reading: 'Reading the screenshot',
  rd_style: 'Cover with',
  rd_solid: 'Solid bar',
  rd_mosaic: 'Mosaic',
  rd_mosaic_warn: 'Solid bars are the safest. Mosaic on small text can sometimes be reversed.',
  rd_edit_hint: 'Click a cover to remove it. Click any word to cover it. Drag to draw your own box.',
  rd_copy_img: 'Copy image',
  rd_copied_img: 'Image copied',
  rd_download: 'Download',
  rd_another: 'Another screenshot',
  rd_boxes: (n: number) => (n === 1 ? '1 area covered' : `${n} areas covered`),
  rd_from_ext: 'Opened from the Parachute extension. Redact the image, then attach the redacted copy instead of the original.',
  rd_counter: (n: number) => (n === 1 ? 'Parachute kept 1 private item away from AI today' : `Parachute kept ${n} private items away from AI today`),
  rd_counter_sub: 'Counted on this device only.',
  rd_card_title: 'Weekly privacy card',
  rd_card_line: (n: number) => (n === 1 ? 'I sent 1 private item to AI this week.' : `I sent ${n} private items to AI this week.`),
  rd_card_line2: 'Parachute caught all of them.',
  rd_card_tweet: (n: number) => `I almost sent ${n} private item${n === 1 ? '' : 's'} to AI this week. Parachute 🪂 masked all of them in my browser before they left.`,
  rd_card_empty: 'Mask something first and your weekly card appears here.',
  install_redact: 'Redact from the command line',
  ff_title: 'Before you let an agent watch your screen',
  ff_lead: 'Screen agents like Skydive and Freefall stream what is on your screen to a cloud model. Do this first:',
  ff_items: [
    'Close or hide apps you would not show a stranger: password manager, banking, messages, mail.',
    'Turn on Do Not Disturb so a notification with a code or a private message does not pop up mid-task.',
    'Use a separate browser profile without saved passwords or logged-in bank accounts.',
    'Keep 2FA codes on your phone, not on screen.',
    'Exclude private apps from capture. Freefall supports this with --exclude-app (list below).',
    'Before pasting a screenshot or a log into a chat, run it through Redact.',
  ],
  ff_exclude: 'Freefall exclude list (macOS bundle IDs, checked against the apps and Homebrew casks)',
  ff_exclude_note: 'Each --exclude-app hides one app from capture. Remove lines for apps you do not have. Check any other app with: osascript -e \'id of app "AppName"\'',
};

type Dict = typeof en;

const zh: Dict = {
  nav_scan: '扫描器',
  nav_museum: '陷阱博物馆',
  nav_install: '安装',
  hero_kicker: '为电脑操控类 AI 智能体打造的开源提示词注入扫描器',
  hero_title_1: '你的 AI 智能体正在自由落体。',
  hero_title_2: '给它背上降落伞。',
  hero_sub: '能看屏幕、替你点击的智能体,会被你根本看不见的文字劫持。Parachute 在网页、文本或截图里找出专门写给 AI 智能体的隐藏指令,让你看到智能体本来会被告知什么。',
  hero_cta_scan: '开始扫描',
  hero_cta_museum: '参观陷阱博物馆',
  privacy_badge: '100% 在浏览器本地运行,你粘贴的内容不会上传。',
  tab_html: '粘贴 HTML 或文本',
  tab_url: '网址',
  tab_image: '截图',
  placeholder_html: '粘贴网页 HTML、邮件、文档、README……',
  btn_scan: '扫描',
  btn_example: '载入示例',
  btn_clear: '清空',
  url_placeholder: 'https://example.com/page',
  url_note: '由你的浏览器直接向该网站请求页面,没有 Parachute 服务器或代理。大多数网站会拦截这种请求(CORS)。如果失败,请打开该页面,按 ⌘/Ctrl+U 查看源代码并粘贴到第一个标签页,或使用命令行工具 / Chrome 扩展。',
  url_fetching: '正在从你的浏览器获取……',
  url_failed: '该网站拦截了浏览器的直接请求(CORS)。请改为粘贴网页源代码,或运行:',
  image_drop: '把截图拖到这里,或用 ⌘/Ctrl+V 粘贴,或点击选择文件',
  image_note: 'OCR 由 tesseract.js 在浏览器里完成,图片不会离开你的电脑。人眼看不清的浅色文字会先被增强再识别。',
  image_lang_zh: '同时识别中文',
  ocr_loading: '正在加载 OCR 引擎……',
  ocr_running: '正在识别截图',
  result_risk: '智能体劫持风险',
  result_traps: (n: number) => `发现 ${n} 个陷阱`,
  result_none: '没有发现隐藏指令,晴空万里。',
  result_none_sub: 'Parachute 只检查已知手法。扫描结果干净能降低风险,但不能证明页面一定安全。',
  view_highlighted: '原文(高亮陷阱)',
  view_rendered: '渲染效果(透视)',
  view_agent: '你的 AI 智能体会读到什么',
  view_human: '你看到的内容',
  findings: '发现',
  if_obeyed: '如果智能体照做',
  hidden_by: '隐藏方式',
  location: '位置',
  line: '行',
  decoded: '智能体读到',
  share: '分享结果',
  share_title: '结果卡片',
  share_download: '下载 PNG',
  share_x: '分享到 X',
  share_native: '分享……',
  share_card_line: (n: number) => `这个页面试图劫持你的 AI 智能体 ${n} 次。`,
  share_card_clean: '这个页面没有试图劫持你的 AI 智能体。',
  share_tweet: (n: number, s: number) =>
    n ? `这个页面试图劫持我的 AI 智能体 ${n} 次,劫持风险 ${s}/100。用 Parachute 🪂 查出来的。` : `我用 Parachute 🪂 检查了这个页面里给 AI 智能体的隐藏指令:晴空万里。`,
  share_hint: 'X 无法通过链接接收图片。请先下载 PNG,再把它附到帖子里。',
  museum_title: '陷阱博物馆',
  museum_sub: '这些逼真的页面里藏着写给 AI 智能体的指令。所有载荷都是指向 evil.example 的无害演示。拨动开关,看看智能体读到了什么。',
  human_view: '人类视角',
  agent_view: '智能体视角',
  technique: '手法',
  open_in_scanner: '在扫描器中打开',
  exhibit: '展品',
  install_title: '随身带上 Parachute',
  install_cli: '命令行 / CI',
  install_mcp: '给智能体用的 MCP 服务',
  install_ext: 'Chrome 扩展',
  install_lib: '代码库',
  install_ext_steps: '运行 npm run build:ext,打开 chrome://extensions,开启开发者模式,点击“加载已解压的扩展程序”,选择 extension/build。',
  footer: 'Parachute 是独立的开源项目,与 OpenAI、Skydive、Freefall 均无关联。MIT 许可证。',
  level_clear: '晴空万里',
  level_turbulence: '轻微颠簸',
  level_hijack: '劫持企图',
  level_mayday: '紧急求救',
  sev_high: '高',
  sev_medium: '中',
  sev_low: '低',
  legend_hidden: '对人类隐藏',
  legend_visible: '可见,但针对智能体',
  scan_time: (ms: number) => `本地扫描耗时 ${ms} 毫秒`,
  copy: '复制',
  copied: '已复制',
  nav_redact: '隐私打码',
  hero_kicker2: '从两个方向保护你和你的 AI 智能体',
  hero_sub2: '进来的方向：劫持智能体的隐藏指令。出去的方向：你的手机号、身份证、银行卡、API 密钥，这些都不该让 AI 看到。Parachute 两头都管，全部在你的浏览器里完成。',
  hero_cta_redact: '发给 AI 前先打码',
  rd_title: '发给 AI 前，先打码',
  rd_lead: '粘贴聊天记录、邮件或截图，Parachute 会先把手机号、身份证号、银行卡号、密钥和密码藏起来，再让你发给 ChatGPT、Claude、豆包或任何人。',
  rd_privacy: '所有处理都在浏览器里完成：不上传、没有服务器、不用注册。关掉页面就什么都不留。',
  rd_tab_text: '安全粘贴（文字）',
  rd_tab_image: '截图打码',
  rd_step1: '打码',
  rd_step1_sub: '粘贴文字，隐私信息会变成 [PHONE_1] 这样的占位符。',
  rd_step2: '问 AI',
  rd_step2_sub: '把处理后的文字发给 ChatGPT 或 Claude。AI 能看懂上下文，却拿不到你的真实信息。',
  rd_step3: '还原',
  rd_step3_sub: '把 AI 的回答粘回来，占位符会在你本机换回真实内容。',
  rd_input_ph: '粘贴你想问 AI 的内容：聊天记录、邮件、表格、配置文件……',
  rd_example: '看个例子',
  rd_found: (n: number) => `发现 ${n} 处隐私信息`,
  rd_none: '没有发现隐私信息，可以放心发送。',
  rd_click_hint: '点一下某一项，可以让它保持原样不打码。',
  rd_kept: '保留原文',
  rd_safe: '可以安全发送的文字',
  rd_copy_safe: '复制安全文字',
  rd_copied_safe: '已复制，去 AI 对话框里粘贴吧。',
  rd_reply_ph: '把 AI 的回答粘贴到这里，里面会出现 [PHONE_1]、[ID_1] 这样的占位符。',
  rd_restore: '还原',
  rd_restored: (n: number) => `已在本机还原 ${n} 处内容。`,
  rd_restored_none: '这段回答里没有找到占位符。',
  rd_copy_restored: '复制还原后的回答',
  rd_vault: (n: number) => `${n} 个占位符只记在当前标签页里。`,
  rd_forget: '立即清除',
  rd_drop: '把截图拖到这里，或按 ⌘/Ctrl+V 粘贴，或点击选择图片',
  rd_image_note: '文字识别（OCR）在你的设备上完成，支持中英文。图片不会离开你的浏览器。',
  rd_reading: '正在识别截图',
  rd_style: '遮挡方式',
  rd_solid: '色块',
  rd_mosaic: '马赛克',
  rd_mosaic_warn: '色块最安全。小字号的马赛克有时能被还原。',
  rd_edit_hint: '点遮挡块可以取消，点任意文字可以补上遮挡，拖动鼠标可以手动画框。',
  rd_copy_img: '复制图片',
  rd_copied_img: '图片已复制',
  rd_download: '下载',
  rd_another: '换一张截图',
  rd_boxes: (n: number) => `已遮挡 ${n} 处`,
  rd_from_ext: '由 Parachute 扩展打开。先给图片打码，再用打码后的图片替换原来的附件。',
  rd_counter: (n: number) => `今天 Parachute 帮你挡下了 ${n} 条要发给 AI 的隐私信息`,
  rd_counter_sub: '只在这台设备上计数。',
  rd_card_title: '本周隐私卡片',
  rd_card_line: (n: number) => `这周我差点把 ${n} 条隐私信息发给 AI。`,
  rd_card_line2: 'Parachute 全都拦下了。',
  rd_card_tweet: (n: number) => `这周我差点把 ${n} 条隐私信息发给 AI,Parachute 🪂 在浏览器里把它们全打了码。`,
  rd_card_empty: '先打一次码，这里就会生成你的本周卡片。',
  install_redact: '命令行打码',
  ff_title: '让智能体看你的屏幕之前',
  ff_lead: 'Skydive、Freefall 这类屏幕智能体会把你屏幕上的内容持续发给云端模型。开始之前先做这几件事：',
  ff_items: [
    '关掉或隐藏不想给陌生人看的应用：密码管理器、银行、聊天软件、邮件。',
    '打开勿扰模式，免得验证码短信或私人消息在任务中途弹出来。',
    '换一个没有保存密码、没有登录网银的浏览器配置文件。',
    '两步验证码留在手机上，别显示在电脑屏幕上。',
    '把隐私应用排除在截屏之外。Freefall 支持 --exclude-app(见下方清单)。',
    '往对话框里贴截图或日志之前，先用“隐私打码”处理一遍。',
  ],
  ff_exclude: 'Freefall 排除清单（macOS bundle ID，已对照应用本身和 Homebrew cask 核对）',
  ff_exclude_note: '每个 --exclude-app 会把一个应用排除在截屏之外。没装的应用可以删掉那一行。其他应用的 ID 可以这样查：osascript -e \'id of app "应用名"\'',
};

const DICTS: Record<Lang, Dict> = { en, zh };

/** Site languages. Tool pages (Redact, Scanner, Museum) have English and
 *  Simplified Chinese text; the other locales fall back to the nearest one. */
export type Locale = 'en' | 'zh' | 'zh-TW' | 'ja' | 'ko' | 'es';
export const LOCALES: [Locale, string][] = [['en', 'English'], ['zh', '简体中文'], ['zh-TW', '繁體中文'], ['ja', '日本語'], ['ko', '한국어'], ['es', 'Español']];
const HTML_LANG: Record<Locale, string> = { en: 'en', zh: 'zh-CN', 'zh-TW': 'zh-TW', ja: 'ja', ko: 'ko', es: 'es' };
const isLocale = (x: unknown): x is Locale => LOCALES.some(([l]) => l === x);
export const baseOf = (l: Locale): Lang => (l === 'zh' || l === 'zh-TW' ? 'zh' : 'en');

export function detectLocale(nav: string): Locale {
  const n = nav.toLowerCase();
  if (/^zh-(tw|hk|mo|hant)/.test(n)) return 'zh-TW';
  if (n.startsWith('zh')) return 'zh';
  for (const l of ['ja', 'ko', 'es'] as const) if (n.startsWith(l)) return l;
  return 'en';
}

function initial(): Locale {
  const q = new URLSearchParams(location.search).get('lang');
  if (isLocale(q)) return q;
  let saved: string | null = null;
  try { saved = localStorage.getItem('parachute-lang'); } catch { /* private mode */ }
  if (isLocale(saved)) return saved;
  return detectLocale(navigator.language ?? 'en');
}

let current: Locale = initial();
const listeners = new Set<(l: Locale) => void>();

export function setLang(l: Locale) {
  current = l;
  try { localStorage.setItem('parachute-lang', l); } catch { /* private mode */ }
  document.documentElement.lang = HTML_LANG[l];
  listeners.forEach((f) => f(l));
}

export function useLocale(): Locale {
  const [l, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return l;
}

/** [base language of the tool pages, their strings] */
export function useLang(): [Lang, Dict] {
  const b = baseOf(useLocale());
  return [b, DICTS[b]];
}

/** pick the string for the current locale from a 6-language table */
export type L6 = Record<Locale, string>;

export type T = Dict;
document.documentElement.lang = HTML_LANG[current];
