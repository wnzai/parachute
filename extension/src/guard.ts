// Privacy guard for AI chat sites. Declared as a content script for a short
// list of chat sites only (see manifest). Watches the prompt box; when you
// type or paste private data it shows a small warning with a one-click Mask
// that swaps in placeholders like [PHONE_1]. The placeholder -> value map
// lives in this content script (isolated from the page's JavaScript) and in
// the extension's session storage, never in the page's own storage.
// Everything runs locally.

import { findPii, redact, restore, createVault, PII_INFO, type Vault, type PiiFinding } from '../../packages/core/src/pii.ts';

const zh = navigator.language.toLowerCase().startsWith('zh');
const T = zh
  ? {
      found: (n: number) => `发现 ${n} 处隐私信息`,
      mask: '一键打码',
      masked: (n: number) => `已打码 ${n} 处,AI 只会看到占位符`,
      restore: '还原回答',
      close: '关闭',
      img: '你刚添加了一张图片。截图里常有手机号、卡号或聊天内容。',
      imgBtn: '先打码',
      imgNote: '打码后,删掉原图,再粘贴打码后的图片。',
      panelTitle: '在本机还原 AI 的回答',
      panelPh: '粘贴 AI 的回答(已尝试自动填入最后一条回答)',
      panelBtn: '还原',
      copy: '复制',
      copied: '已复制',
      local: '只在你的浏览器里处理,网页拿不到这些内容。',
      none: '没有找到占位符。',
    }
  : {
      found: (n: number) => (n === 1 ? '1 private item in your message' : `${n} private items in your message`),
      mask: 'Mask',
      masked: (n: number) => `Masked ${n}. The AI only sees placeholders.`,
      restore: 'Restore reply',
      close: 'Close',
      img: 'You just added an image. Screenshots often show phone numbers, cards or chats.',
      imgBtn: 'Redact it first',
      imgNote: 'Then remove the original and paste the redacted copy.',
      panelTitle: "Restore the AI's answer on your device",
      panelPh: "Paste the AI's answer (Parachute tried to fill in the last reply)",
      panelBtn: 'Restore',
      copy: 'Copy',
      copied: 'Copied',
      local: 'Processed in your browser only. The site cannot read this panel.',
      none: 'No placeholders found.',
    };

type Editable = HTMLTextAreaElement | HTMLElement;

let vault: Vault = createVault();
let editor: Editable | null = null;
let lastFindings: PiiFinding[] = [];
let dismissedFor = '';
let maskedCount = 0;

// restore vault for this tab (survives reloads within the session)
chrome.runtime.sendMessage({ type: 'parachute:get-vault' }).then((v: Vault | undefined) => {
  if (v?.items) vault = { items: { ...v.items, ...vault.items } };
}).catch(() => {});

const saveVault = () => chrome.runtime.sendMessage({ type: 'parachute:vault', vault }).catch(() => {});

// ------------------------------------------------------------------ UI

const host = document.createElement('div');
host.setAttribute('data-parachute-guard', '');
host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:0;left:0;width:0;height:0;';
// closed: the page's scripts cannot reach into it through host.shadowRoot
const root = host.attachShadow({ mode: 'closed' });
root.innerHTML = `<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
  .pill{position:fixed;display:flex;align-items:center;gap:8px;max-width:560px;padding:7px 8px 7px 12px;border-radius:12px;background:#0d1028;color:#fff;border:1px solid #19d3c5;box-shadow:0 8px 28px #0007;font:600 13px/1.3 inherit}
  .pill.warn{border-color:#ffb020}
  .pill .t{display:flex;flex-direction:column;gap:2px;min-width:0}
  .pill small{font:500 11.5px/1.3 ui-monospace,Menlo,monospace;color:#bfc6ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:330px}
  button{all:unset;cursor:pointer;border-radius:8px;padding:6px 11px;font:800 12.5px/1 inherit;white-space:nowrap}
  .go{background:linear-gradient(135deg,#19d3c5,#3da5ff);color:#03201d}
  .sec{background:#ffffff14;color:#fff}
  .x{color:#9aa3d9;padding:6px 7px}
  .panel{position:fixed;right:20px;bottom:20px;width:min(520px,calc(100vw - 40px));background:#0d1028;color:#e8eaff;border:1px solid #19d3c5;border-radius:14px;padding:14px;box-shadow:0 12px 40px #000a;display:flex;flex-direction:column;gap:10px;font:500 13px/1.45 inherit}
  .panel h4{margin:0;font:800 14px inherit;display:flex;justify-content:space-between;align-items:center}
  textarea{all:unset;box-sizing:border-box;width:100%;min-height:110px;max-height:240px;overflow:auto;background:#02030d;border:1px solid #2a2f66;border-radius:10px;padding:10px;font:12.5px/1.5 ui-monospace,Menlo,monospace;color:#e8eaff;white-space:pre-wrap}
  pre{margin:0;max-height:260px;overflow:auto;white-space:pre-wrap;word-break:break-word;background:#02030d;border:1px solid #3da5ff66;border-radius:10px;padding:10px;font:12.5px/1.5 ui-monospace,Menlo,monospace}
  .row{display:flex;gap:8px;align-items:center}
  .muted{color:#9aa3d9;font-size:12px}
</style>`;
const pill = document.createElement('div');
pill.className = 'pill';
pill.hidden = true;
root.append(pill);
let panel: HTMLDivElement | null = null;
const mount = () => { if (!host.isConnected) document.documentElement.append(host); };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  e.append(...kids);
  return e;
}

function place(target: Element | null) {
  const r = target?.getBoundingClientRect();
  const h = pill.offsetHeight || 40;
  if (!r || !r.width) { pill.style.left = 'auto'; pill.style.right = '20px'; pill.style.top = 'auto'; pill.style.bottom = '90px'; return; }
  const top = r.top - h - 10 > 8 ? r.top - h - 10 : Math.min(innerHeight - h - 8, r.bottom + 10);
  pill.style.top = `${top}px`;
  pill.style.bottom = 'auto';
  pill.style.right = 'auto';
  pill.style.left = `${Math.max(8, Math.min(r.right - pill.offsetWidth, innerWidth - pill.offsetWidth - 8))}px`;
}

function showPill(content: (Node | string)[], warn: boolean, anchor: Element | null) {
  mount();
  pill.replaceChildren(...content);
  pill.className = 'pill' + (warn ? ' warn' : '');
  pill.hidden = false;
  place(anchor);
}
const hidePill = () => { pill.hidden = true; };

function summary(fs: PiiFinding[]) {
  const by = new Map<string, number>();
  for (const f of fs) { const l = zh ? f.labelZh : f.label; by.set(l, (by.get(l) ?? 0) + 1); }
  return [...by].map(([l, n]) => (n > 1 ? `${l} ×${n}` : l)).join(' · ') + '  ' + fs.slice(0, 3).map((f) => f.masked).join(' ');
}

// ------------------------------------------------------------------ editor text

const isEditable = (n: EventTarget | null): n is Editable => {
  if (!(n instanceof HTMLElement)) return false;
  if (n instanceof HTMLTextAreaElement) return true;
  return n.isContentEditable;
};
function editableFrom(n: EventTarget | null): Editable | null {
  if (!(n instanceof Element)) return null;
  const t = n.closest('textarea, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]');
  if (!t || t.closest('[data-parachute-guard]')) return null;
  return isEditable(t) ? (t instanceof HTMLTextAreaElement ? t : (outermostEditable(t as HTMLElement))) : null;
}
function outermostEditable(e: HTMLElement): HTMLElement {
  let cur = e;
  while (cur.parentElement?.isContentEditable) cur = cur.parentElement;
  return cur;
}
const textOf = (e: Editable) => (e instanceof HTMLTextAreaElement ? e.value : e.innerText);

async function setText(e: Editable, text: string): Promise<boolean> {
  e.focus();
  if (e instanceof HTMLTextAreaElement) {
    // React-controlled textareas need the native setter + an input event
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    set.call(e, text);
    e.dispatchEvent(new Event('input', { bubbles: true }));
    return e.value === text;
  }
  const sel = getSelection()!;
  const range = document.createRange();
  range.selectNodeContents(e);
  sel.removeAllRanges();
  sel.addRange(range);
  await new Promise((r) => setTimeout(r, 60)); // let editors (ProseMirror, Lexical) sync the selection
  // rich editors handle a paste event with text/plain best (keeps line breaks)
  const dt = new DataTransfer();
  dt.setData('text/plain', text);
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  e.dispatchEvent(ev);
  await new Promise((r) => setTimeout(r, 60));
  if (!ev.defaultPrevented || !hasPlaceholders(textOf(e))) {
    range.selectNodeContents(e);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('insertText', false, text);
    await new Promise((r) => setTimeout(r, 30));
  }
  return hasPlaceholders(textOf(e)) || !findPii(textOf(e), { minSeverity: 'medium' }).length;
}
const hasPlaceholders = (s: string) => /\[[A-Z_]+_\d+\]/.test(s);

// ------------------------------------------------------------------ check / mask

function check() {
  if (!editor || !editor.isConnected) { hidePill(); return; }
  const text = textOf(editor);
  lastFindings = findPii(text, { minSeverity: 'medium' });
  const sig = lastFindings.map((f) => f.value).join('\0');
  if (!lastFindings.length) {
    if (maskedCount) showMasked(); else hidePill();
    return;
  }
  if (sig === dismissedFor) return;
  const mask = el('button', { class: 'go', textContent: '🙈 ' + T.mask, onclick: () => void doMask() });
  const x = el('button', { class: 'x', textContent: '✕', title: T.close, onclick: () => { dismissedFor = sig; hidePill(); } });
  showPill([el('span', { textContent: '🪂' }), el('span', { class: 't' }, el('b', { textContent: T.found(lastFindings.length) }), el('small', { textContent: summary(lastFindings) })), mask, x], true, editor);
}

function showMasked() {
  const rs = el('button', { class: 'sec', textContent: '🔓 ' + T.restore, onclick: openPanel });
  const x = el('button', { class: 'x', textContent: '✕', title: T.close, onclick: () => { maskedCount = 0; hidePill(); } });
  showPill([el('span', { textContent: '🛡' }), el('span', { class: 't' }, el('b', { textContent: T.masked(maskedCount) })), rs, x], false, editor);
}

async function doMask() {
  if (!editor) return;
  const text = textOf(editor);
  const r = redact(text, { vault, minSeverity: 'medium' });
  if (!r.findings.length) return;
  const ok = await setText(editor, r.text);
  if (!ok) return;
  maskedCount += r.findings.length;
  void saveVault();
  chrome.runtime.sendMessage({ type: 'parachute:masked', n: r.findings.length }).catch(() => {});
  showMasked();
}

// ------------------------------------------------------------------ restore panel

const REPLY_SELECTORS = [
  '[data-message-author-role="assistant"]', // ChatGPT
  '.font-claude-response', '.font-claude-message', '[data-testid="assistant-message"]', // Claude
  'message-content', 'model-response', // Gemini
  '.ds-markdown', // DeepSeek
  '.segment-assistant .markdown', '.chat-content-item-assistant', // Kimi
  '[data-testid="receive_message"]', // Doubao
  '.prose', // Perplexity and others
];
function lastReply(): string {
  for (const s of REPLY_SELECTORS) {
    const all = document.querySelectorAll<HTMLElement>(s);
    const last = all[all.length - 1];
    if (last?.innerText.trim()) return last.innerText.trim();
  }
  return '';
}

function openPanel() {
  mount();
  panel?.remove();
  const ta = el('textarea', { placeholder: T.panelPh, spellcheck: false });
  ta.value = lastReply();
  const out = el('pre');
  out.hidden = true;
  const note = el('span', { class: 'muted' });
  const copy = el('button', { class: 'sec', textContent: '📋 ' + T.copy });
  copy.hidden = true;
  const run = () => {
    const r = restore(ta.value, vault);
    out.textContent = r.text;
    out.hidden = false;
    copy.hidden = !r.restored;
    note.textContent = r.restored ? '' : T.none;
  };
  copy.onclick = async () => { await navigator.clipboard.writeText(out.textContent ?? ''); copy.textContent = '✓ ' + T.copied; };
  const btn = el('button', { class: 'go', textContent: '🔓 ' + T.panelBtn, onclick: run });
  const x = el('button', { class: 'x', textContent: '✕', onclick: () => { panel?.remove(); panel = null; } });
  panel = el('div', { class: 'panel' }, el('h4', {}, '🪂 ' + T.panelTitle, x), ta, el('div', { class: 'row' }, btn, copy, note), out, el('span', { class: 'muted', textContent: '🔒 ' + T.local }));
  root.append(panel);
  if (ta.value) run();
}

// ------------------------------------------------------------------ images

function imageToast(file: File) {
  const go = el('button', { class: 'go', textContent: '🖼 ' + T.imgBtn, onclick: async () => {
    const dataUrl = await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(file); });
    await chrome.runtime.sendMessage({ type: 'parachute:redact-image', dataUrl });
    hidePill();
  } });
  const x = el('button', { class: 'x', textContent: '✕', onclick: hidePill });
  showPill([el('span', { textContent: '🪂' }), el('span', { class: 't' }, el('b', { textContent: T.img }), el('small', { textContent: T.imgNote })), go, x], true, editor ?? editableFrom(document.activeElement));
}
const imageFrom = (dt: DataTransfer | null) => [...(dt?.files ?? [])].find((f) => f.type.startsWith('image/')) ?? null;

// ------------------------------------------------------------------ events

let timer = 0;
const soon = (ms = 350) => { clearTimeout(timer); timer = window.setTimeout(check, ms); };

document.addEventListener('input', (e) => {
  if (!e.isTrusted) return;
  const ed = editableFrom(e.target);
  if (!ed) return;
  editor = ed;
  soon();
}, true);
document.addEventListener('paste', (e) => {
  if (!e.isTrusted) return; // ignore our own synthetic paste
  const img = imageFrom(e.clipboardData);
  const ed = editableFrom(e.target);
  if (ed) editor = ed;
  if (img) { imageToast(img); return; }
  if (ed) soon(120);
}, true);
document.addEventListener('drop', (e) => {
  if (!e.isTrusted) return;
  const img = imageFrom(e.dataTransfer);
  if (img) imageToast(img);
}, true);
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement && t.type === 'file') {
    const img = [...(t.files ?? [])].find((f) => f.type.startsWith('image/'));
    if (img) imageToast(img);
  }
}, true);
addEventListener('resize', () => !pill.hidden && place(editor));
addEventListener('scroll', () => !pill.hidden && place(editor), true);
