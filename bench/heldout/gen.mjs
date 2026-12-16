// Held-out set for phone numbers and passwords, written on 2026-12-16 BEFORE
// the v2 detector changes and committed on its own, so the git history shows
// it was not tuned against. Fake data only: 555 numbers, invented Chinese
// numbers, made-up passwords. No API-key formats, so the output is committed.
//   node bench/heldout/gen.mjs   -> bench/heldout/pii.json
// Phrasings and formats here are deliberately different from bench/gen.mjs.
import { writeFileSync } from 'node:fs';

let seed = 77001;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const d = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 10)).join('');
const mob = () => pick(['131', '137', '145', '152', '158', '166', '173', '181', '188', '191', '198']) + d(8);

// ---------------------------------------------------------------- phone formats
const PHONE = [
  // Chinese mobiles
  () => mob(),
  () => { const m = mob(); return `${m.slice(0, 3)} ${m.slice(3, 7)} ${m.slice(7)}`; },
  () => { const m = mob(); return `${m.slice(0, 3)}-${m.slice(3, 7)}-${m.slice(7)}`; },
  () => { const m = mob(); return `${m.slice(0, 3)}.${m.slice(3, 7)}.${m.slice(7)}`; },
  () => `+86 ${mob()}`,
  () => `+86-${mob()}`,
  () => `(+86) ${mob()}`,
  () => `+86 ${(() => { const m = mob(); return `${m.slice(0, 3)} ${m.slice(3, 7)} ${m.slice(7)}`; })()}`,
  () => `0086 ${mob()}`,
  // Chinese landlines with area codes
  () => `010-${pick(['6', '8'])}${d(7)}`,
  () => `021-${pick(['5', '6'])}${d(7)}`,
  () => `0755-${pick(['2', '8'])}${d(7)}`,
  () => `(010) ${pick(['6', '8'])}${d(3)} ${d(4)}`,
  () => `(0571) ${pick(['8'])}${d(3)}-${d(4)}`,
  () => `+86 10 ${pick(['6', '8'])}${d(3)} ${d(4)}`,
  () => `+86-21-${pick(['5', '6'])}${d(7)}`,
  // US / UK / others
  () => `(415) 555-0${d(3)}`,
  () => `415-555-0${d(3)}`,
  () => `415.555.0${d(3)}`,
  () => `+1 (212) 555-0${d(3)}`,
  () => `+1-646-555-0${d(3)}`,
  () => `020 7946 0${d(3)}`,
  () => `+44 (0)20 7946 0${d(3)}`,
  () => `+81 90-${d(4)}-${d(4)}`,
  () => `+852 ${pick(['5', '6', '9'])}${d(3)} ${d(4)}`,
  () => `+886 912 ${d(3)} ${d(3)}`,
];
const PHONE_CTX = {
  zh: ['有事打我电话 {v}', '我手机号{v}，加微信也是这个', '联系人：李女士，电话：{v}', '麻烦到了给我打个电话 {v} 谢谢', '电话（{v}）随时找我', '紧急联系电话 {v}', '客户电话:{v}，请回访', '这是我的新号 {v} 旧号停用了', '收件人 王先生 {v}', '前台座机 {v} 转 8001', '订餐电话{v}', '联系方式 / Tel: {v}'],
  en: ['Call me at {v} when you land', 'My number is {v}', 'Tel: {v}', 'You can reach the office on {v} (Mon–Fri)', 'Ph. {v}', 'Mobile – {v}', 'text {v} if anything changes', 'Contact: Jordan, {v}', 'Phone number: {v}', 'Emergency contact {v} (my sister)', 'Reach me on {v} or by email', 'cell: {v}'],
};

// ---------------------------------------------------------------- password phrasings
const PW = () => pick(['Kitten', 'river', 'Orange', 'mango', 'Delta', 'snow', 'Falcon', 'lucky', 'Bamboo', 'zz']) + pick(['', '_', '!', '@', '#', '.']) + d(pick([3, 4, 6]));
const PW_CTX = {
  zh: ['密码是{v}', '密码是 {v}，登录后记得改', '登录密码：{v}', '口令 {v}', '口令：{v}', '初始密码为{v}', '账号 zhangsan 密码 {v}', '用户名：admin 密码：{v}', 'wifi密码 {v}', 'WiFi 密码是 {v}', '无线网密码：{v}', '路由器后台 admin / {v}', '邮箱密码{v}别告诉别人', '支付密码 {v}', '临时密码：{v}（24小时内有效）', '我的密码 {v} 你帮我登一下'],
  en: ['pwd: {v}', 'pwd={v}', 'pw: {v}', 'pw is {v}', 'pass: {v}', 'pass {v}', 'password - {v}', 'Password = {v}', 'password is "{v}"', 'my password: {v}', 'login: sam / {v}', 'user: admin, pass: {v}', 'creds are jordan / {v}', 'username root password {v}', 'Wi-Fi password: {v}', 'wifi pw {v}', 'WiFi key: {v}', 'network: HomeNet, key: {v}', 'temp password {v} (change on first login)', 'the PIN-protected pass is {v}'],
};

// ---------------------------------------------------------------- clean look-alikes
const CLEAN = {
  zh: [`订单号 ${d(16)}`, `快递单号 SF${d(12)}`, `中通 7${d(13)}`, `价格 ¥${d(4)}.00`, `总价 ${d(3)},${d(3)} 元`, `日期 2026-0${1 + Math.floor(rnd() * 9)}-1${d(1)}`, `2026年3月15日 14:30`, `版本 v${d(1)}.${d(2)}.${d(1)}`, `会员号 ${d(8)}`, `学号 2023${d(6)}`, `工号 ${d(6)}`, `房间号 ${d(4)}`, `邮编 ${d(6)}`, `发票号码 ${d(8)}`, `流水号 ${d(20)}`, `车次 G${d(4)}`, `航班 MU${d(4)}`, `请设置一个密码`, `密码错误，请重试`, `忘记密码？`, `密码长度至少 8 位`, `修改密码成功`, `口令已过期`, `请勿把密码告诉他人`, `电话会议 15:00 开始`, `打电话给客服`, `手机尾号 ${d(4)}`, `银行卡尾号 ${d(4)}`, `区号 0755`, `第 ${d(3)} 期`],
  en: [`Order #${d(10)}`, `Tracking: 1Z${d(16)}`, `USPS 9400 ${d(4)} ${d(4)} ${d(4)} ${d(4)} ${d(2)}`, `Price: $${d(3)}.99`, `Total $1,${d(3)},${d(3)}.00`, `Date: 2026-03-${d(2).replace(/^[4-9]/, '1')}`, `03/15/2026 2:30 PM`, `version 3.${d(2)}.${d(1)}`, `v${d(1)}.${d(1)}.${d(1)}-beta.${d(1)}`, `build 2026.${d(2)}.${d(3)}`, `Invoice INV-${d(6)}`, `Ticket #${d(7)}`, `ISBN 978-0-${d(3)}-${d(5)}-${d(1)}`, `SKU ${d(3)}-${d(4)}-${d(3)}`, `Room 1${d(3)}`, `ZIP ${d(5)}`, `Set a password`, `Password must be 8+ characters`, `Forgot your password?`, `Wrong password, try again`, `password reset link sent`, `pass the salt`, `the pw field is empty`, `Call us anytime`, `phone screen cracked`, `ends in ${d(4)}`, `Flight UA${d(3)}`, `Gate 2${d(1)}`, `Score: ${d(3)}-${d(3)}`, `${d(1)}.${d(2)}% growth`],
};

const out = [];
let n = 0;
const push = (lang, kind, text, labels) => out.push({ id: `h${++n}`, lang, kind, text, labels });
const ENV = {
  chat: { zh: (s) => `[微信] ${s}`, en: (s) => `[WhatsApp] ${s}` },
  email: { zh: (s) => `主题：资料补充\n\n您好，\n${s}\n\n谢谢！\n张三`, en: (s) => `Subject: details\n\nHi,\n${s}\n\nThanks,\nJordan` },
  form: { zh: (s) => `姓名：李四\n备注：${s}\n提交于 2026-04-02`, en: (s) => `Name: Jordan Lee\nNotes: ${s}\nSubmitted 2026-04-02` },
  screenshot: { zh: (s) => s, en: (s) => s },
};
const kinds = ['chat', 'email', 'form', 'screenshot'];
for (let i = 0; i < 130; i++) {
  const lang = i % 2 ? 'en' : 'zh';
  // pick formats matching the language mostly, some crossover
  const f = PHONE[(i * 7) % PHONE.length];
  const v = f();
  const kind = kinds[i % 4];
  push(lang, kind === 'screenshot' ? 'screenshot' : kind, ENV[kind][lang](pick(PHONE_CTX[lang]).replace('{v}', v)), [{ type: 'phone', value: v }]);
}
for (let i = 0; i < 100; i++) {
  const lang = i % 2 ? 'en' : 'zh';
  const v = PW();
  const kind = kinds[(i + 1) % 4];
  push(lang, kind, ENV[kind][lang](PW_CTX[lang][i % PW_CTX[lang].length].replace('{v}', v)), [{ type: 'password', value: v }]);
}
// two-item messages
for (let i = 0; i < 20; i++) {
  const lang = i % 2 ? 'en' : 'zh';
  const p = PHONE[(i * 5 + 3) % PHONE.length](), w = PW();
  const text = lang === 'zh' ? `新同事入职：电话 ${p}，系统初始密码 ${w}` : `New hire setup — phone ${p}, temp password: ${w}`;
  push(lang, 'multi', text, [{ type: 'phone', value: p }, { type: 'password', value: w }]);
}
for (const lang of ['zh', 'en']) for (const t of CLEAN[lang]) for (const kind of ['chat', 'form']) push(lang, 'clean', ENV[kind][lang](t), []);

writeFileSync(new URL('./pii.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
const c = (f) => out.filter(f).length;
console.log(`held-out: ${out.length} samples, ${c((s) => s.labels.some((l) => l.type === 'phone'))} with phones, ${c((s) => s.labels.some((l) => l.type === 'password'))} with passwords, ${c((s) => !s.labels.length)} clean look-alikes, ${c((s) => s.kind === 'screenshot')} marked for screenshots`);
