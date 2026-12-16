const zh = navigator.language.toLowerCase().startsWith('zh');
const T = zh
  ? { tag: 'AI 智能体陷阱扫描', scan: '🪂 扫描此页面', reveal: '在页面上显示隐藏文字', rescan: '重新扫描', clear: '清除标记', foot: '本地运行,任何内容都不会离开浏览器。', traps: (n: number) => `发现 ${n} 个陷阱`, none: '没有发现隐藏指令', blocked: '无法扫描此页面(浏览器内部页面或应用商店页面不允许扩展访问)。', lv: { clear: '晴空万里', turbulence: '轻微颠簸', hijack: '劫持企图', mayday: '紧急求救' } }
  : { tag: 'AI agent trap scanner', scan: '🪂 Scan this page', reveal: 'Reveal hidden text on the page', rescan: 'Scan again', clear: 'Clear outlines', foot: 'Runs locally. Nothing leaves your browser.', traps: (n: number) => `${n} trap${n === 1 ? '' : 's'} found`, none: 'No hidden instructions found', blocked: 'This page cannot be scanned (browser-internal and web-store pages are off limits to extensions).', lv: { clear: 'Clear skies', turbulence: 'Turbulence', hijack: 'Hijack attempt', mayday: 'Mayday' } };

for (const el of document.querySelectorAll<HTMLElement>('[data-i]')) {
  const v = (T as unknown as Record<string, unknown>)[el.dataset.i!];
  if (typeof v === 'string') el.textContent = v;
}

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const SEV = { high: '#ff3b6b', medium: '#ffb020', low: '#8b93ff' } as Record<string, string>;
const LV = { clear: '#19d3c5', turbulence: '#3da5ff', hijack: '#ffb020', mayday: '#ff3b6b' } as Record<string, string>;

interface Res { score: number; level: keyof typeof T.lv; counts: { total: number }; findings: { severity: string; title: string; titleZh: string; revealed: string; impact: string; impactZh: string }[] }

async function inject(opts: { reveal?: boolean; clear?: boolean }): Promise<Res | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('no tab');
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (o) => { (window as unknown as { __parachuteOpts: unknown }).__parachuteOpts = o; }, args: [opts] });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => (window as unknown as { __parachuteResult: unknown }).__parachuteResult });
  const r = (res?.result ?? null) as Res | null;
  if (r) chrome.runtime.sendMessage({ type: 'parachute:result', tabId: tab.id, count: r.counts.total, score: r.score });
  return r;
}

function show(r: Res) {
  $('state').hidden = true;
  $('result').hidden = false;
  const c = LV[r.level];
  document.body.style.setProperty('--c', c);
  $('score').textContent = String(r.score);
  $('lvl').textContent = T.lv[r.level];
  $('count').textContent = r.counts.total ? T.traps(r.counts.total) : T.none;
  const ul = $('list');
  ul.textContent = '';
  for (const f of r.findings) {
    const li = document.createElement('li');
    li.style.setProperty('--s', SEV[f.severity]);
    const b = document.createElement('b');
    b.textContent = zh ? f.titleZh : f.title;
    const code = document.createElement('code');
    code.textContent = f.revealed;
    const p = document.createElement('div');
    p.textContent = zh ? f.impactZh : f.impact;
    p.style.color = '#9aa3d9';
    li.append(b, code, p);
    ul.append(li);
  }
}

async function scan() {
  $('err').hidden = true;
  try {
    const r = await inject({ reveal: $<HTMLInputElement>('reveal').checked });
    if (r) show(r);
  } catch {
    $('err').hidden = false;
    $('err').textContent = T.blocked;
  }
}

$('scan').onclick = scan;
$('rescan').onclick = scan;
$('clear').onclick = async () => { await inject({ clear: true }).catch(() => {}); $('result').hidden = true; $('state').hidden = false; };
