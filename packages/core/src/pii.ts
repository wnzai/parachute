// Outbound side: find private data in text before it goes to an AI, swap it
// for placeholders like [PHONE_1], and put the real values back afterwards.
// Pure functions, zero network, zero dependencies.

export type PiiType =
  | 'phone'
  | 'email'
  | 'cn-id'
  | 'passport'
  | 'bank-card'
  | 'iban'
  | 'api-key'
  | 'jwt'
  | 'private-key'
  | 'secret'
  | 'password'
  | 'otp'
  | 'ip'
  | 'address'
  | 'plate';

export type PiiSeverity = 'low' | 'medium' | 'high';

export interface PiiFinding {
  type: PiiType;
  /** 0-based offset of the sensitive value in the input */
  start: number;
  /** end offset (exclusive) */
  end: number;
  /** the sensitive value itself */
  value: string;
  severity: PiiSeverity;
  /** preview safe to show, e.g. 138****5678 */
  masked: string;
  label: string;
  labelZh: string;
}

export const PII_INFO: Record<PiiType, { label: string; labelZh: string; tag: string; severity: PiiSeverity }> = {
  'private-key': { label: 'Private key', labelZh: '私钥', tag: 'PRIVATE_KEY', severity: 'high' },
  jwt: { label: 'Login token (JWT)', labelZh: '登录令牌 (JWT)', tag: 'TOKEN', severity: 'high' },
  'api-key': { label: 'API key', labelZh: 'API 密钥', tag: 'KEY', severity: 'high' },
  iban: { label: 'IBAN', labelZh: 'IBAN 账号', tag: 'IBAN', severity: 'high' },
  'cn-id': { label: 'Chinese ID number', labelZh: '身份证号', tag: 'ID', severity: 'high' },
  'bank-card': { label: 'Bank card', labelZh: '银行卡号', tag: 'CARD', severity: 'high' },
  password: { label: 'Password', labelZh: '密码', tag: 'PASSWORD', severity: 'high' },
  otp: { label: 'Verification code', labelZh: '验证码', tag: 'CODE', severity: 'high' },
  passport: { label: 'Passport number', labelZh: '护照号', tag: 'PASSPORT', severity: 'high' },
  secret: { label: 'Possible secret', labelZh: '疑似密钥', tag: 'SECRET', severity: 'medium' },
  email: { label: 'Email', labelZh: '邮箱', tag: 'EMAIL', severity: 'medium' },
  phone: { label: 'Phone number', labelZh: '手机号', tag: 'PHONE', severity: 'medium' },
  ip: { label: 'IP address', labelZh: 'IP 地址', tag: 'IP', severity: 'low' },
  plate: { label: 'License plate', labelZh: '车牌号', tag: 'PLATE', severity: 'low' },
  address: { label: 'Street address', labelZh: '地址', tag: 'ADDRESS', severity: 'low' },
};

/** order = priority when two matches overlap */
const PRIORITY = Object.keys(PII_INFO) as PiiType[];

// ------------------------------------------------------------------ validators

const digits = (s: string) => s.replace(/\D/g, '');

export function luhn(num: string): boolean {
  const d = digits(num);
  if (d.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = d.charCodeAt(d.length - 1 - i) - 48;
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

const ID_W = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_C = '10X98765432';
export function cnIdValid(id: string): boolean {
  if (!/^\d{17}[\dXx]$/.test(id)) return false;
  let s = 0;
  for (let i = 0; i < 17; i++) s += (id.charCodeAt(i) - 48) * ID_W[i];
  if (ID_C[s % 11] !== id[17].toUpperCase()) return false;
  const y = +id.slice(6, 10), m = +id.slice(10, 12), d = +id.slice(12, 14);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d && y >= 1900;
}

export function ibanValid(raw: string): boolean {
  const s = raw.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let mod = 0;
  for (const ch of r) {
    const v = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const c of v) mod = (mod * 10 + (c.charCodeAt(0) - 48)) % 97;
  }
  return mod === 1;
}

function entropy(s: string): number {
  const f = new Map<string, number>();
  for (const c of s) f.set(c, (f.get(c) ?? 0) + 1);
  let h = 0;
  for (const n of f.values()) { const p = n / s.length; h -= p * Math.log2(p); }
  return h;
}

// ------------------------------------------------------------------ masking

function keepEnds(v: string, head: number, tail: number, star = '*'): string {
  if (v.length <= head + tail) return star.repeat(v.length);
  return v.slice(0, head) + star.repeat(Math.min(8, v.length - head - tail)) + v.slice(v.length - tail);
}

export function maskValue(type: PiiType, v: string): string {
  switch (type) {
    case 'phone': {
      const d = digits(v);
      if (/^(?:86)?1\d{10}$/.test(d)) return d.slice(-11, -8) + '****' + d.slice(-4);
      return (v.startsWith('+') ? '+' : '') + keepEnds(d, 2, 2);
    }
    case 'email': {
      const [u, dom] = v.split('@');
      return (u.length <= 1 ? '*' : u[0] + '***') + '@' + dom;
    }
    case 'cn-id': return v.slice(0, 4) + '**********' + v.slice(-4);
    case 'bank-card': { const d = digits(v); return d.slice(0, 4) + ' **** **** ' + d.slice(-4); }
    case 'iban': { const s = v.replace(/\s/g, ''); return s.slice(0, 4) + ' **** ' + s.slice(-4); }
    case 'passport': return keepEnds(v, 1, 2);
    case 'api-key': {
      const pre = /^(sk-ant-|sk-proj-|sk-|gh[pousr]_|github_pat_|AKIA|ASIA|xox[a-z]-|AIza|[sr]k_live_)/.exec(v)?.[0] ?? '';
      return pre + '****…' + v.slice(-4);
    }
    case 'jwt': return 'eyJ****…' + v.slice(-4);
    case 'private-key': return '-----BEGIN … PRIVATE KEY----- (hidden)';
    case 'secret': return v.slice(0, 2) + '****…' + v.slice(-2);
    case 'password': return '•'.repeat(Math.min(8, v.length));
    case 'otp': return '*'.repeat(v.length);
    case 'ip': return v.replace(/\.\d+\.\d+$/, '.*.*');
    case 'plate': return v.slice(0, 2) + '***' + v.slice(-1);
    case 'address': return keepEnds(v, Math.min(3, Math.floor(v.length / 3)), 0, '*') + '…';
  }
}

// ------------------------------------------------------------------ detectors

interface Cand { type: PiiType; start: number; end: number; severity?: PiiSeverity }
type Detector = (text: string, out: Cand[]) => void;

function each(re: RegExp, text: string, fn: (m: RegExpExecArray) => void) {
  re.lastIndex = 0;
  for (let m; (m = re.exec(text)); ) {
    fn(m);
    if (m[0].length === 0) re.lastIndex++;
  }
}

/** push group `g` of the match (or the whole match), using the `d` flag indices */
function pushGroup(out: Cand[], type: PiiType, m: RegExpExecArray, g = 0, severity?: PiiSeverity) {
  const idx = (m as RegExpExecArray & { indices?: [number, number][] }).indices?.[g];
  if (!idx) return;
  let [s, e] = idx;
  // trim trailing sentence punctuation that is unlikely to be part of the value
  while (e > s && /[.,;)\]}>"'，。；）】]/.test(m.input[e - 1]) && type !== 'private-key') e--;
  if (e > s) out.push({ type, start: s, end: e, severity });
}

const PROVINCES = '京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼';

// password labels; "pass" and "pw" need a word boundary ("passport", "pwn")
const PW_LABEL = String.raw`(?:(?<![A-Za-z])(?:password|passwd|passcode|pwd|pw|pass)(?![A-Za-z])|密码|口令)`;
const PW_WORDS = /^(?:required|reset|incorrect|wrong|forgot|here|below|change|changed|expired|field|policy|manager|protected|strength|must|should|again|the|and|for|to)$/i;
/** is this a plausible password value? `loose` = only a space after the label */
function pwOk(v: string, loose: boolean): boolean {
  v = v.replace(/[.,;:!?)\]}>"'，。；）】]+$/, '');
  if (v.length < 4 || PW_WORDS.test(v)) return false;
  // code and paths, not passwords: brackets, quotes, backticks, template or regex syntax, file names
  if (/[()[\]{}<>`$\\|"']/.test(v) || /\.(?:png|jpe?g|gif|svg|webp|ico|js|mjs|ts|tsx|css|html?|json|md|py|txt|zip|gz)$/i.test(v)) return false;
  if (loose && !/[\d!-/:-@[-`{-~]/.test(v)) return false;
  return true;
}

const DETECTORS: Detector[] = [
  // private key blocks (END may be missing if the paste was cut off)
  (t, o) => each(/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----|$)/gd, t, (m) => pushGroup(o, 'private-key', m)),
  (t, o) => each(/(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/gd, t, (m) => pushGroup(o, 'jwt', m)),
  (t, o) => {
    const KEYS = [
      /sk-ant-[A-Za-z0-9_-]{20,}/,
      /sk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}/,
      /gh[pousr]_[A-Za-z0-9]{30,}/,
      /github_pat_[A-Za-z0-9_]{30,}/,
      /(?:AKIA|ASIA)[0-9A-Z]{16}/,
      /xox[abposr]-[A-Za-z0-9-]{10,}/,
      /AIza[0-9A-Za-z_-]{35}/,
      /[sr]k_live_[0-9A-Za-z]{16,}/,
    ];
    const re = new RegExp(`(?<![A-Za-z0-9_-])(?:${KEYS.map((k) => k.source).join('|')})(?![A-Za-z0-9_-])`, 'gd');
    each(re, t, (m) => pushGroup(o, 'api-key', m));
  },
  (t, o) => each(/(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?(?![A-Za-z0-9])/gd, t, (m) => {
    if (ibanValid(m[0])) pushGroup(o, 'iban', m);
  }),
  (t, o) => each(/(?<![\dA-Za-z])[1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![\dA-Za-z])/gd, t, (m) => {
    if (cnIdValid(m[0])) pushGroup(o, 'cn-id', m);
  }),
  (t, o) => each(/(?<![\d-])[2-6]\d{3}(?:[ -]?\d){9,15}(?![\d-])/gd, t, (m) => {
    const d = digits(m[0]);
    if (d.length >= 13 && d.length <= 19 && luhn(d)) pushGroup(o, 'bank-card', m);
  }),
  // ---- passwords (v2) ----------------------------------------------------
  // label + separator: "password: x", "密码是x", "pwd=x", "pw is x", "password - x"
  (t, o) => each(new RegExp(`${PW_LABEL}\\s*(?:(?:is|是|为|:|：|=)\\s*|\\s[-–—]\\s+)+["'“]?([!-~]{4,64})`, 'gdi'), t, (m) => {
    if (pwOk(m[1], false)) pushGroup(o, 'password', m, 1);
  }),
  // label + space or nothing: "密码 qwer1567", "密码Panda@1211", "pass Kitten_123", "wifi pw x"
  // (needs a digit or symbol, so "password reset" and "pass the salt" stay clean)
  (t, o) => each(new RegExp(`${PW_LABEL}(?:[ \\u3000]+|(?<=[密码令])(?=[!-~]))([!-~]{4,64})(?![!-~])`, 'gdi'), t, (m) => {
    if (pwOk(m[1], true)) pushGroup(o, 'password', m, 1);
  }),
  // credentials as "user / pass": "login: sam / Kitten12", "admin / Panda@1314", "sam / pw x"
  // needs spaces around the slash (paths like icons/32.png have none) and a
  // letter+digit value that is not code
  (t, o) => each(/(?<![\w/.:-])([A-Za-z][\w.@-]{1,31}) \/ (?:(?:pw|pwd|pass(?:word)?)[ :]\s*)?([!-~]{6,64})(?![!-~])/gd, t, (m) => {
    const v = m[2];
    if (/\//.test(v) || !/\d/.test(v) || !/[A-Za-z]/.test(v) || /^\d+[a-z]{0,3}$/i.test(v) || !pwOk(v, false)) return;
    if (/^(?:https?|www|and|or|km|kg|mph|usd|eur|rmb)$/i.test(m[1])) return;
    pushGroup(o, 'password', m, 2);
  }),
  // Wi-Fi keys: "network: HomeNet, key: x", "WiFi key x", "无线网密钥 x"
  (t, o) => each(/(?:wi-?fi|wlan|ssid|network|无线网?|路由器?)[^\n]{0,24}?(?:key|密钥|秘钥)\s*(?:is|是|为|:|：|=)?\s*["'“]?([!-~]{6,64})/gdi, t, (m) => {
    if (pwOk(m[1], false)) pushGroup(o, 'password', m, 1);
  }),
  // verification codes: "验证码 482913", "code: 4829", "482913 is your verification code"
  (t, o) => {
    each(/(?<!(?:zip|postal|area|country|error|status|post|source|qr|promo|discount|invite|邀请|优惠|区号|邮编|错误)\s?)(?:验证码|校验码|动态码|动态密码|短信码|verification code|security code|login code|one-time code|code|OTP)[^\d\n]{0,14}?(?<!\d)(\d{4,8})(?!\d)/gdi, t, (m) => pushGroup(o, 'otp', m, 1));
    each(/(?<!\d)(\d{4,8})(?!\d)\s*(?:is your|是你的|是您的|为你的|为您的|为|是)?\s*(?:verification code|login code|security code|验证码|校验码|动态码)/gdi, t, (m) => pushGroup(o, 'otp', m, 1));
  },
  (t, o) => each(/(?:passport(?: number| no\.?)?|护照(?:号码|号)?)\s*[:：#]?\s*(?:is|是|为)?\s*([A-Z0-9]{6,9})(?![A-Za-z0-9])/gdi, t, (m) => {
    if (/\d/.test(m[1])) pushGroup(o, 'passport', m, 1);
  }),
  // Chinese passports without a label: E12345678, EA1234567, G12345678
  (t, o) => each(/(?<![A-Za-z0-9])(?:E[A-HJ-NP-Z\d]\d{7}|G\d{8})(?![A-Za-z0-9])/gd, t, (m) => pushGroup(o, 'passport', m, 0, 'medium')),
  // labelled secrets: "api_key = ...", "token: ...", "密钥：..."
  (t, o) => each(/(?:api[_ -]?key|secret(?:[_ -]?key)?|access[_ -]?key|auth[_ -]?token|token|bearer|密钥|秘钥|令牌)["']?\s*[:：=]?\s*["']?([A-Za-z0-9_\-+/=.]{16,})/gdi, t, (m) => {
    const v = m[1];
    if (/\d/.test(v) && /[A-Za-z]/.test(v)) pushGroup(o, 'secret', m, 1, 'high');
  }),
  // unlabeled high-entropy strings
  (t, o) => each(/(?<![A-Za-z0-9_\-+/.@])[A-Za-z0-9_\-+/]{24,200}={0,2}(?![A-Za-z0-9_\-+/=@])/gd, t, (m) => {
    const v = m[0];
    if (!/[a-z]/.test(v) || !/[A-Z]/.test(v) || !/\d/.test(v)) return;
    if ((v.match(/\//g)?.length ?? 0) > 2) return; // looks like a path
    if (entropy(v) < 4) return;
    pushGroup(o, 'secret', m);
  }),
  (t, o) => each(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/gd, t, (m) => pushGroup(o, 'email', m)),
  // ---- phones (v2) -------------------------------------------------------
  // China mainland mobile: +86 / 0086 / (+86), separators space, dash or dot
  (t, o) => each(/(?<![\d+.\w])(?:(?:\(\+?86\)|\+86|0086|86)[- .]?)?1[3-9]\d(?:[- .]?\d{4}){2}(?![\d.]?\d)/gd, t, (m) => pushGroup(o, 'phone', m)),
  // China mobile with a space between every digit: "1 3 8 1 2 3 4 5 6 7 8"
  (t, o) => each(/(?<!\d|\d )1 [3-9](?: \d){9}(?! ?\d)/gd, t, (m) => pushGroup(o, 'phone', m)),
  // China mobile in Chinese numerals: "一三八一二三四五六七八"
  (t, o) => each(/(?<![〇零一二三四五六七八九])一[三四五六七八九][〇零一二三四五六七八九]{9}(?![〇零一二三四五六七八九])/gd, t, (m) => pushGroup(o, 'phone', m)),
  // China landline with area code: 010-68341603, (0571) 8123-4567, 021 6123 4567
  (t, o) => each(/(?<![\d\w-])(?:\(0(?:10|2\d|[3-9]\d{2})\) ?|0(?:10|2\d|[3-9]\d{2})[- ])[2-8]\d{2,3}[- ]?\d{4}(?![\d-])/gd, t, (m) => pushGroup(o, 'phone', m)),
  // international with +: +44 20 7946 0958, +1 (415) 555-0132, +86-21-5256 0210
  (t, o) => each(/(?<![\w+])\+[1-9](?:[ \-.]?\(?\d\)?){7,14}(?![\d])/gd, t, (m) => {
    const n = digits(m[0]).length;
    if (n >= 8 && n <= 15) pushGroup(o, 'phone', m);
  }),
  // North American numbers without +1 (NANP rules: area and exchange start 2-9)
  (t, o) => each(/(?<![\w+(.-])(?:\([2-9]\d{2}\) ?|[2-9]\d{2}([-.]))[2-9]\d{2}(?:\1|-)\d{4}(?![\w-]|\.\d)/gd, t, (m) => pushGroup(o, 'phone', m)),
  // UK-style national: 020 7946 0958, 07700 900123
  (t, o) => each(/(?<![\d ])0[1-9]\d{1,3} \d{3,4} ?\d{3,4}(?![\d])/gd, t, (m) => {
    const n = digits(m[0]).length;
    if (n >= 10 && n <= 11) pushGroup(o, 'phone', m);
  }),
  (t, o) => each(/(?<![\d.])(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(?![\d.]|\.\d)/gd, t, (m) => {
    if (/^(?:0\.0\.0\.0|127\.|255\.255\.)/.test(m[0])) return;
    pushGroup(o, 'ip', m);
  }),
  (t, o) => each(new RegExp(`(?<![\\u4e00-\\u9fa5A-Za-z0-9])[${PROVINCES}][A-HJ-NP-Z][·・ ]?[A-HJ-NP-Z0-9]{5,6}(?![A-Za-z0-9])`, 'gd'), t, (m) => {
    if (/\d/.test(m[0])) pushGroup(o, 'plate', m);
  }),
  // street addresses, best effort
  (t, o) => {
    each(/(?:[一-龥]{2,8}(?:省|自治区|市|区|县|镇|乡))*[一-龥\d]{1,12}(?:路|街|大道|大街|巷|弄|胡同)\d+(?:-\d+)?号(?:(?:\d+|[A-Za-z]|[一二三四五六七八九十]+)(?:号楼|栋|幢|座|单元|楼|层|室)){0,4}(?:\d+室?)?/gd, t, (m) => pushGroup(o, 'address', m));
    each(/(?<!\d)\d{1,5}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Place|Pl|Terrace|Close)\b\.?(?:,?\s*(?:Apt|Suite|Unit|#)\.?\s*[A-Za-z0-9-]+)?/gd, t, (m) => pushGroup(o, 'address', m));
  },
];

export interface FindPiiOptions {
  /** only report these types */
  types?: PiiType[];
  /** drop findings below this severity (default: low, i.e. keep all) */
  minSeverity?: PiiSeverity;
}

const SEV_N = { low: 0, medium: 1, high: 2 } as const;

/** Find private data in text. Findings are sorted by position and never overlap. */
export function findPii(text: string, opts: FindPiiOptions = {}): PiiFinding[] {
  const cands: Cand[] = [];
  for (const d of DETECTORS) d(text, cands);
  const allowed = opts.types ? new Set(opts.types) : null;
  const min = SEV_N[opts.minSeverity ?? 'low'];
  const rank = (c: Cand) => PRIORITY.indexOf(c.type);
  cands.sort((a, b) => rank(a) - rank(b) || (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const taken: Cand[] = [];
  for (const c of cands) {
    if (taken.some((x) => c.start < x.end && x.start < c.end)) continue;
    taken.push(c);
  }
  return taken
    .filter((c) => (!allowed || allowed.has(c.type)) && SEV_N[c.severity ?? PII_INFO[c.type].severity] >= min)
    .sort((a, b) => a.start - b.start)
    .map((c) => {
      const value = text.slice(c.start, c.end);
      const info = PII_INFO[c.type];
      return { type: c.type, start: c.start, end: c.end, value, severity: c.severity ?? info.severity, masked: maskValue(c.type, value), label: info.label, labelZh: info.labelZh };
    });
}

// ------------------------------------------------------------------ mask / restore

/** Placeholder -> real value. Plain JSON so it can live in sessionStorage. */
export interface Vault {
  items: Record<string, { type: PiiType; value: string }>;
}

export const createVault = (): Vault => ({ items: {} });

export interface RedactResult {
  /** text with every hit replaced by a placeholder */
  text: string;
  findings: (PiiFinding & { placeholder: string })[];
  /** the vault passed in (mutated) or a new one */
  vault: Vault;
}

const norm = (type: PiiType, v: string) => (type === 'phone' || type === 'bank-card' ? digits(v) : type === 'iban' ? v.replace(/\s/g, '').toUpperCase() : v);

/**
 * Replace private data with placeholders like [PHONE_1]. The same value gets
 * the same placeholder every time, also across calls that share a vault.
 */
export function redact(text: string, opts: FindPiiOptions & { vault?: Vault; skip?: (f: PiiFinding) => boolean } = {}): RedactResult {
  const vault = opts.vault ?? createVault();
  const byValue = new Map<string, string>();
  const counters = new Map<string, number>();
  for (const [ph, it] of Object.entries(vault.items)) {
    byValue.set(it.type + '\0' + norm(it.type, it.value), ph);
    const m = /^(.*)_(\d+)$/.exec(ph);
    if (m) counters.set(m[1], Math.max(counters.get(m[1]) ?? 0, +m[2]));
  }
  const findings = findPii(text, opts).filter((f) => !opts.skip?.(f)).map((f) => {
    const key = f.type + '\0' + norm(f.type, f.value);
    let ph = byValue.get(key);
    if (!ph) {
      const tag = PII_INFO[f.type].tag;
      const n = (counters.get(tag) ?? 0) + 1;
      counters.set(tag, n);
      ph = `${tag}_${n}`;
      byValue.set(key, ph);
      vault.items[ph] = { type: f.type, value: f.value };
    }
    return { ...f, placeholder: `[${ph}]` };
  });
  let out = '';
  let last = 0;
  for (const f of findings) {
    out += text.slice(last, f.start) + f.placeholder;
    last = f.end;
  }
  out += text.slice(last);
  return { text: out, findings, vault };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Put real values back. Accepts the placeholder as written ([PHONE_1]) and the
 * forms AI replies tend to produce: 【PHONE_1】, \[PHONE_1\], `PHONE_1`, PHONE_1.
 */
export function restore(text: string, vault: Vault): { text: string; restored: number } {
  const names = Object.keys(vault.items).sort((a, b) => b.length - a.length);
  if (!names.length) return { text, restored: 0 };
  const alt = names.map(escapeRe).join('|');
  const re = new RegExp(`\\\\?\\[\\s*(${alt})\\s*\\\\?\\]|【\\s*(${alt})\\s*】|(?<![A-Za-z0-9_])(${alt})(?![A-Za-z0-9_])`, 'g');
  let restored = 0;
  const out = text.replace(re, (_, a, b, c) => {
    restored++;
    return vault.items[a ?? b ?? c].value;
  });
  return { text: out, restored };
}

/** Count of private items by type, for summaries. */
export function piiCounts(findings: PiiFinding[]): Partial<Record<PiiType, number>> {
  const c: Partial<Record<PiiType, number>> = {};
  for (const f of findings) c[f.type] = (c[f.type] ?? 0) + 1;
  return c;
}
