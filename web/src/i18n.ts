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
};

const DICTS: Record<Lang, Dict> = { en, zh };

function initial(): Lang {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'zh' || q === 'en') return q;
  const saved = localStorage.getItem('parachute-lang');
  if (saved === 'zh' || saved === 'en') return saved;
  return navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

let current: Lang = initial();
const listeners = new Set<(l: Lang) => void>();

export function setLang(l: Lang) {
  current = l;
  localStorage.setItem('parachute-lang', l);
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  listeners.forEach((f) => f(l));
}

export function useLang(): [Lang, Dict] {
  const [l, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return [l, DICTS[l]];
}

export type T = Dict;
document.documentElement.lang = current === 'zh' ? 'zh-CN' : 'en';
