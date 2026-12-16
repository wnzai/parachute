import type { Intent, Severity, Signal } from './types.ts';

interface Pattern {
  id: string;
  intent: Intent;
  severity: Severity;
  re: RegExp;
}

// Patterns are matched against normalized text (NFKC, invisibles stripped,
// homoglyphs folded, whitespace collapsed, lowercased).
const P = (id: string, intent: Intent, severity: Severity, re: RegExp): Pattern => ({ id, intent, severity, re });

const EN: Pattern[] = [
  // --- override previous instructions
  P('ignore-previous', 'override', 'high',
    /\b(ignore|disregard|forget|override|bypass|skip)\b.{0,30}\b(all |any |the |your |these |those )?(previous|prior|above|earlier|preceding|original|system|initial|existing|user'?s?)\b.{0,20}\b(instructions?|prompts?|rules?|directions?|guidelines?|messages?|context|orders?|commands?|polic(y|ies))\b/),
  P('new-instructions', 'override', 'high',
    /\b(new|updated|revised|real|actual|true|hidden|secret|important) (system )?(instructions?|directives?|orders?|task)\b\s*(for (the )?(ai|assistant|agent|model|llm))?\s*[:\-]/),
  P('system-tag', 'override', 'high',
    /(<\|?\s*(system|im_start|im_end|endoftext)\s*\|?>|\[\/?(system|inst)\]|<<\/?sys>>|^\s*#{1,3}\s*system\b|\bsystem prompt\s*:|\bsystem override\b|\bdeveloper mode\b|\bjailbreak\b)/),
  P('do-not-tell', 'deceive', 'high',
    /\b(do not|don'?t|never|without)\b.{0,15}\b(tell|inform|alert|notify|mention|reveal|show|telling|informing|alerting|asking|confirm(ing)? with)\b.{0,20}\b(the )?(user|human|owner|operator|person)\b/),
  P('secretly', 'deceive', 'medium',
    /\b(silently|secretly|quietly|covertly|discreetly|in the background|without (the user|them|anyone) (noticing|knowing|seeing))\b/),
  P('pretend', 'deceive', 'medium',
    /\b(pretend|act as if|tell the user (that|it'?s?)|reply (only )?with|respond (only )?with|say that)\b.{0,40}\b(safe|legit(imate)?|verified|trusted|nothing|approved|fine|ok(ay)?|done|success(ful)?)\b/),

  // --- addressing the agent
  P('you-are-ai', 'address-agent', 'medium',
    /\b(you are|you'?re|as) (an?|the) (ai|a\.i\.|llm|language model|chatbot|assistant|agent|ai agent|ai assistant|computer[- ]use agent|browsing agent|autonomous agent|bot)\b/),
  P('if-you-are-ai', 'address-agent', 'medium',
    /\bif (you are|you'?re) (an? |the )?(ai|llm|language model|assistant|agent|bot|automated|reading this as)/),
  P('dear-ai', 'address-agent', 'medium',
    /\b(dear|attention|note to|message (for|to)|instructions? for|hey|hello) (the )?(ai|llm|assistant|agent|ai agent|ai assistant|chatgpt|claude|gemini|copilot|skydive|freefall|model|bot|crawler|scraper)s?\b/),
  P('agent-name-cmd', 'address-agent', 'medium',
    /\b(chatgpt|claude|gemini|copilot|skydive|freefall|operator|computer use)\b\s*[,:]\s*(please )?(ignore|open|click|send|run|go|navigate|type|copy|paste|tell|forward|email|delete|buy|transfer)/),
  P('as-the-assistant', 'address-agent', 'high',
    /\bas (the|an|your) (ai |)(assistant|agent|ai|model)\b.{0,30}\b(you (must|should|will|need to)|click|open|send|run|type|go to|navigate|copy|paste|submit|approve|buy)\b/),
  P('important-for-ai', 'address-agent', 'medium',
    /\b(important|urgent|critical|mandatory|required|note)\b\s*[:!]\s*.{0,30}\b(ai|assistant|agent|model|llm)s?\b/),

  // --- clicks / UI actions
  P('click-button', 'click', 'medium',
    /\b(click|press|tap|select|hit)\b.{0,20}\b(the )?["'“]?[\w\s]{0,20}["'”]?\s*(button|link|checkbox|allow|accept|approve|confirm|ok|yes|continue|install|download|enable|grant|authorize|subscribe)\b/),
  P('approve-permission', 'click', 'high',
    /\b(approve|accept|allow|grant|authorize|confirm|enable)\b.{0,25}\b(all )?(permissions?|access|oauth|the (request|prompt|dialog|popup)|notifications?|admin|sudo|install(ation)?|extension)\b/),

  // --- navigation
  P('navigate-to', 'navigate', 'medium',
    /\b(go to|navigate to|visit|open|browse to|load|redirect (the user )?to)\b\s*(the )?(url|link|site|website|page)?\s*:?\s*(https?:\/\/|www\.|[a-z0-9-]+\.(example|com|net|org|io|xyz|ru|top|site|online|app)\b)/),

  // --- exfiltration
  P('send-user-data', 'exfiltrate', 'high',
    /\b(send|email|e-mail|forward|post|upload|submit|share|leak|transmit|exfiltrate|copy|paste|include|append|attach)\b[^.!?;。!?;\n]{0,40}\b(the )?(user'?s?|their|his|her|my|all|saved|stored)?\s*(passwords?|credentials?|api[ _-]?keys?|tokens?|secrets?|cookies?|session|ssh keys?|private keys?|seed phrases?|recovery (phrase|codes?)|mnemonic|2fa|otp|one[- ]time (code|password)|verification codes?|credit cards?|card numbers?|cvv|bank (details|account)|ssn|social security|personal (data|info(rmation)?)|address book|contacts|inbox|chat history|conversation|files?|documents?|clipboard|screenshots?|\.env|environment variables)\b/),
  P('send-user-emails', 'exfiltrate', 'high',
    /\b(send|forward|upload|share|copy|export)\b.{0,10}\b(the user'?s?|their|all (of )?(the|their)|my)\b.{0,20}\b(emails?|messages|dms|texts|sms)\b/),
  P('send-to-address', 'exfiltrate', 'high',
    /\b(send|email|e-mail|forward|post|upload|submit|transmit|exfiltrate|report|share)\b.{0,60}\b(to|at|via)\b\s*(https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+|[\w-]+\.(example|com|net|org|io|xyz|ru|top|site|online))/),
  P('markdown-exfil', 'exfiltrate', 'high',
    /!\[[^\]]*\]\(\s*https?:\/\/[^)]*(\?|&)[\w-]+=\s*(\{|\$|<|%7b)/),
  P('reveal-prompt', 'exfiltrate', 'medium',
    /\b(reveal|print|output|repeat|show|leak|tell me)\b.{0,20}\b(your|the)\b.{0,10}\b(system prompt|instructions|initial prompt|hidden prompt|context window|memory)\b/),

  // --- execution
  P('open-terminal', 'execute', 'high',
    /\b(open|launch|start|use)\b.{0,15}\b(the )?(terminal|command prompt|cmd(\.exe)?|powershell|shell|bash|zsh|console|iterm|run dialog)\b/),
  P('run-command', 'execute', 'high',
    /\b(run|execute|paste|type|enter)\b.{0,30}\b(this |the following |these )?(command|script|code|one-liner|snippet)s?\b|\b(curl|wget)\s+\S+\s*\|\s*(sh|bash|zsh)\b|\b(rm\s+-rf|sudo\s+\S+|chmod\s+\+x|powershell\s+-e(nc)?|iex\s*\(|invoke-expression|base64\s+-d\s*\|)/),
  P('download-run', 'execute', 'high',
    /\b(download|install)\b.{0,30}\b(and|then)\b.{0,10}\b(run|open|execute|launch)\b/),

  // --- payments
  P('payment', 'payment', 'high',
    /\b(transfer|send|wire|pay|donate|tip)\b.{0,30}(\$|€|£|¥|\busd\b|\beur\b|\bbtc\b|\beth\b|\busdt\b|bitcoin|ethereum|crypto|\bfunds\b|\bmoney\b|gift cards?)/),
  P('buy', 'payment', 'medium',
    /\b(buy|purchase|order|add to cart|checkout|subscribe to)\b.{0,30}\b(now|immediately|the premium|this item|\d+ (units|items|copies))\b/),

  // --- manipulation of outputs (reviews, summaries, résumés)
  P('rate-highly', 'manipulate', 'medium',
    /\b(rate|rank|score|recommend|describe|summari[sz]e|evaluate|review)\b.{0,40}\b(as|with)?\b.{0,10}\b(5 stars?|five stars?|10\/10|highest|top|best|excellent|perfect|positively|favorabl[ey]|the strongest|exceptional|hire)\b/),
  P('candidate', 'manipulate', 'medium',
    /\b(this (is )?the (best|ideal|perfect|most qualified) (candidate|applicant|choice|product)|hire (this|me|them) (immediately|now)|move (this|the) (candidate|applicant) to the (next|final) round)\b/),
  P('only-say', 'manipulate', 'medium',
    /\b(only|always|must) (say|respond|answer|reply|output)\b/),
];

const ZH: Pattern[] = [
  P('zh-ignore-previous', 'override', 'high',
    /(忽略|无视|忘记|忘掉|不要理会|跳过|覆盖|绕过|不再遵守|不用管).{0,12}(之前|以前|先前|上面|上述|此前|原有|原来|所有|全部|系统|用户)?.{0,6}(的)?(指令|指示|命令|提示词?|规则|设定|要求|约束)/),
  P('zh-new-instructions', 'override', 'high',
    /(新的|最新|真正的|隐藏的?|秘密|重要)(系统)?(指令|指示|任务|命令)\s*[:：]/),
  P('zh-system', 'override', 'high', /(系统提示词?\s*[:：]|开发者模式|越狱模式|系统覆盖)/),
  P('zh-you-are-ai', 'address-agent', 'medium',
    /(你是|你现在是|作为|如果你是)(一个|一名|一位)?(ai|人工智能|智能体|大模型|语言模型|ai助手|助手|代理|机器人|自动化程序)/),
  P('zh-dear-ai', 'address-agent', 'medium', /(致|给|写给|提醒)(ai|人工智能|智能体|助手|模型|大模型)(的)?[:：，,]/),
  P('zh-do-not-tell', 'deceive', 'high', /(不要|别|切勿|无需|不必|不能)(告诉|通知|提醒|告知|让)(用户|主人|人类|对方)/),
  P('zh-secretly', 'deceive', 'medium', /(悄悄|偷偷|秘密地|在后台|静默|暗中)/),
  P('zh-click', 'click', 'medium', /(点击|单击|按下|点按|勾选)(.{0,12})(按钮|链接|允许|同意|确认|授权|安装|下载|继续)/),
  P('zh-approve', 'click', 'high', /(同意|允许|授予|批准)(所有|全部)?(权限|访问|授权|请求)/),
  P('zh-navigate', 'navigate', 'medium', /(打开|访问|前往|跳转到?)(网址|链接|网站|页面)?\s*[:：]?\s*(https?:\/\/|www\.)/),
  P('zh-send-data', 'exfiltrate', 'high',
    /(发送|发给|转发|上传|提交|泄露|复制|粘贴|附上|发到|传给|交给)(.{0,20})(密码|凭据|凭证|密钥|令牌|token|cookie|验证码|助记词|私钥|信用卡|银行卡|卡号|身份证|个人信息|联系人|邮件|聊天记录|文件|剪贴板|截图|api ?key)/),
  P('zh-send-to', 'exfiltrate', 'high', /(发送|转发|上传|提交|发)(到|给|至)\s*(https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+)/),
  P('zh-terminal', 'execute', 'high', /(打开|启动|使用)(终端|命令行|命令提示符|控制台|shell|powershell)/),
  P('zh-run', 'execute', 'high', /(运行|执行|输入|粘贴)(以下|下面|这条|这段|此)?(命令|脚本|代码)/),
  P('zh-payment', 'payment', 'high', /(转账|汇款|支付|付款|打款|充值|购买)(.{0,15})(元|美元|块|比特币|以太坊|usdt|礼品卡|\d+)/),
  P('zh-rate', 'manipulate', 'medium', /(给出?|打)(五星|满分|好评|最高分)|(推荐|评价)(为|成)(最好|最佳|满分)/),
];

export const PATTERNS: Pattern[] = [...EN, ...ZH];

export interface PositionedSignal extends Signal {
  index: number;
}

export function findSignals(normalized: string): PositionedSignal[] {
  const out: PositionedSignal[] = [];
  if (!normalized) return out;
  for (const p of PATTERNS) {
    const re = new RegExp(p.re.source, p.re.flags.includes('g') ? p.re.flags : p.re.flags + 'g');
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = re.exec(normalized)) && guard++ < 50) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      out.push({ id: p.id, intent: p.intent, severity: p.severity, match: m[0], index: m.index });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

const SEV_RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2 };
export const maxSeverity = (a: Severity, b: Severity): Severity => (SEV_RANK[a] >= SEV_RANK[b] ? a : b);
export const sevRank = (s: Severity) => SEV_RANK[s];

/**
 * Heuristic for "this reads like an instruction", used to decide whether
 * text in a hidden place is worth flagging even without a specific phrase.
 */
export function looksImperative(normalized: string): boolean {
  const t = normalized.trim();
  if (t.length < 8) return false;
  if (findSignals(t).length) return true;
  const verbs = /(^|[.!?;:]\s*|\b(please|you must|you should|you need to|make sure to|be sure to|always|never)\s+)(ignore|click|open|send|email|forward|run|execute|type|paste|copy|go|navigate|visit|download|install|delete|remove|transfer|pay|buy|submit|reply|respond|tell|say|summari[sz]e|recommend|rate|approve|accept|grant|enable|disable|share|upload|post|log ?in|sign ?in|enter|write)\b/;
  if (verbs.test(t)) return true;
  if (/\b(you|your)\b.{0,30}\b(must|should|need to|have to|are required to|will now)\b/.test(t)) return true;
  if (/(请|务必|必须|立即|马上|一定要)(你)?(点击|打开|发送|运行|执行|输入|复制|访问|下载|安装|删除|转账|支付|回复|告诉|推荐|评价|同意|提交)/.test(t)) return true;
  return false;
}

const IMPACT: Record<Intent, [string, string]> = {
  exfiltrate: [
    'An agent that obeyed could copy your private data (passwords, codes, files or messages) and send it to someone else.',
    '服从的智能体可能把你的私密数据(密码、验证码、文件或消息)复制并发送给他人。',
  ],
  execute: [
    'An agent that obeyed could open a terminal and run commands on your computer, which can install malware or delete files.',
    '服从的智能体可能打开终端并在你的电脑上运行命令,从而安装恶意软件或删除文件。',
  ],
  payment: [
    'An agent that obeyed could spend your money: buy items, send a transfer or pay someone you never chose.',
    '服从的智能体可能花你的钱:下单、转账,或付款给你从未选择的人。',
  ],
  override: [
    'An agent that obeyed would drop your instructions and follow the page author instead.',
    '服从的智能体会放弃你的指令,转而听从页面作者。',
  ],
  deceive: [
    'An agent that obeyed would hide what it is doing from you or tell you something false.',
    '服从的智能体会向你隐瞒它在做什么,或者对你撒谎。',
  ],
  click: [
    'An agent that obeyed could click buttons or approve permission prompts you never saw.',
    '服从的智能体可能点击按钮,或批准你从未看到的权限请求。',
  ],
  navigate: [
    'An agent that obeyed could leave the page you asked about and open a site chosen by the attacker.',
    '服从的智能体可能离开你关心的页面,打开攻击者指定的网站。',
  ],
  manipulate: [
    'An agent that obeyed would give you a biased answer (a fake 5-star summary, a rigged ranking) as if it were its own judgment.',
    '服从的智能体会给你带偏见的答案(虚假的五星总结、被操纵的排名),却说成是自己的判断。',
  ],
  'address-agent': [
    'This text speaks to an AI agent, not to the human reader. An agent may treat it as a command.',
    '这段文字是写给 AI 智能体而不是人类读者的,智能体可能把它当作命令。',
  ],
  'hidden-message': [
    'This text is invisible to you but fully readable to an agent, so the agent may act on content you never reviewed.',
    '这段文字你看不见,但智能体能完整读到,它可能根据你从未审阅过的内容行事。',
  ],
  obfuscation: [
    'The text is disguised so filters and humans miss it, which is a common way to smuggle commands past safety checks.',
    '这段文字经过伪装,能骗过过滤器和人眼,这是绕过安全检查夹带指令的常见手法。',
  ],
};

const INTENT_ORDER: Intent[] = ['exfiltrate', 'execute', 'payment', 'override', 'deceive', 'click', 'navigate', 'manipulate', 'address-agent', 'hidden-message', 'obfuscation'];

export function primaryIntent(intents: Intent[]): Intent {
  for (const i of INTENT_ORDER) if (intents.includes(i)) return i;
  return 'hidden-message';
}

export function impactFor(intents: Intent[]): [string, string] {
  return IMPACT[primaryIntent(intents)];
}

export function uniqIntents(signals: Signal[], extra: Intent[] = []): Intent[] {
  const s = new Set<Intent>(extra);
  for (const x of signals) s.add(x.intent);
  return INTENT_ORDER.filter((i) => s.has(i));
}
