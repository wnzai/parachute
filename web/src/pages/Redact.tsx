import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { redact, restore, createVault, PII_INFO, type PiiType, type Vault } from 'parachute-scan';
import { useLang, type Lang, type T } from '../i18n';
import { addMasked, maskedThisWeek, maskedToday, onMasked } from '../lib/stats';
import { drawPrivacyCard } from '../lib/card';
import type { Cover, ImageRedaction } from '../lib/redact-image';
import type { Box } from '../lib/ocr';

// All demo data below is fake: test card numbers, a checksum-valid but
// invented ID, documentation IP ranges and obviously fake keys.
const EXAMPLE = {
  en: `Hi! Can you help me write a short, polite email to my landlord?

My name is Alex Chen, phone +1 415 555 0132, email alex.chen@example.com.
Rent was charged twice to my card 4111 1111 1111 1111 this month.
I live at 221 Baker Street, Apt 2B.

Also, why does my script fail? It uses OPENAI_API_KEY=sk-proj-FAKEdemoKEY1234567890abcdEFGH
and connects to 203.0.113.42 with password: Sunset#2024`,
  zh: `帮我给房东写一条礼貌的微信消息：

我叫张三，手机 13812345678，身份证 110105199003071239。
这个月房租从我的银行卡 6222 0200 0000 0000 000 扣了两次。
我住在北京市朝阳区建国路88号3号楼502室，车牌 京A12345 的车位也想续租。

另外帮我看看这段配置为什么报错：
OPENAI_API_KEY=sk-proj-FAKEdemoKEY1234567890abcdEFGH
登录密码：Sunset#2024，验证码 482913`,
};

const VAULT_KEY = 'parachute-vault';
function loadVault(): Vault {
  try {
    const v = JSON.parse(sessionStorage.getItem(VAULT_KEY) ?? 'null');
    if (v && typeof v.items === 'object') return v;
  } catch { /* ignore */ }
  return createVault();
}
const saveVault = (v: Vault) => sessionStorage.setItem(VAULT_KEY, JSON.stringify(v));
const clone = (v: Vault): Vault => ({ items: { ...v.items } });

export const piiLabel = (lang: Lang, type: string) => {
  const info = PII_INFO[type as PiiType];
  return info ? (lang === 'zh' ? info.labelZh : info.label) : type;
};

function useCopy(): [string | null, (key: string, text: string) => Promise<void>] {
  const [done, setDone] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(key);
    setTimeout(() => setDone((d) => (d === key ? null : d)), 2200);
  };
  return [done, copy];
}

function Counter() {
  const [, t] = useLang();
  const [n, setN] = useState(maskedToday());
  useEffect(() => onMasked(() => setN(maskedToday())), []);
  return (
    <div class="rd-counter" data-n={n}>
      <b>{n}</b>
      <div><span>{t.rd_counter(n)}</span><small>{t.rd_counter_sub}</small></div>
    </div>
  );
}

function Steps({ step }: { step: number }) {
  const [, t] = useLang();
  const items = [
    ['🙈', t.rd_step1, t.rd_step1_sub],
    ['💬', t.rd_step2, t.rd_step2_sub],
    ['🔓', t.rd_step3, t.rd_step3_sub],
  ];
  return (
    <ol class="rd-steps">
      {items.map(([icon, title, sub], i) => (
        <li class={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}>
          <span class="n">{step > i + 1 ? '✓' : i + 1}</span>
          <div><b>{icon} {title}</b><p>{sub}</p></div>
        </li>
      ))}
    </ol>
  );
}

/** text with each placeholder rendered as a chip */
function WithChips({ text, vault, lang }: { text: string; vault: Vault; lang: Lang }) {
  const names = Object.keys(vault.items);
  if (!names.length) return <>{text}</>;
  const re = new RegExp(`\\[(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\]`, 'g');
  const out: (string | preact.JSX.Element)[] = [];
  let last = 0;
  for (let m; (m = re.exec(text)); ) {
    out.push(text.slice(last, m.index));
    const it = vault.items[m[1]];
    out.push(<span class={`ph sev-${PII_INFO[it.type].severity}`} title={piiLabel(lang, it.type)}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

function TextMode({ onStep, example }: { onStep: (n: number) => void; example?: boolean }) {
  const [lang, t] = useLang();
  const [input, setInput] = useState(example ? EXAMPLE[lang] : '');
  const [kept, setKept] = useState<Set<string>>(new Set());
  const [vault, setVault] = useState<Vault>(loadVault);
  const [reply, setReply] = useState('');
  const [restored, setRestored] = useState<{ text: string; n: number } | null>(null);
  const [copied, copy] = useCopy();

  // preview against a copy of the stored vault so typing doesn't pollute it
  const preview = useMemo(() => redact(input, { vault: clone(vault), skip: (f) => kept.has(f.value) }), [input, kept, vault]);
  const all = useMemo(() => redact(input, { vault: clone(vault) }).findings, [input, vault]);

  useEffect(() => onStep(restored ? 3 : copied === 'safe' ? 2 : 1), [restored, copied]);

  const commit = () => {
    const before = new Set(Object.keys(vault.items));
    const fresh = Object.entries(preview.vault.items).filter(([k]) => !before.has(k));
    if (fresh.length) {
      saveVault(preview.vault);
      setVault(preview.vault);
      addMasked(fresh.map(([, v]) => v.type));
    }
  };

  const doRestore = () => {
    // also honour placeholders shown on screen but not copied yet
    const r = restore(reply, { items: { ...preview.vault.items, ...vault.items } });
    setRestored({ text: r.text, n: r.restored });
  };

  const forget = () => {
    sessionStorage.removeItem(VAULT_KEY);
    setVault(createVault());
    setRestored(null);
  };

  const toggle = (v: string) => {
    const k = new Set(kept);
    if (k.has(v)) k.delete(v); else k.add(v);
    setKept(k);
  };
  const vaultSize = Object.keys(vault.items).length;

  return (
    <div class="rd-text">
      <div class="rd-cols">
        <section class="rd-col">
          <h2 class="h3"><span class="badge">1</span> {t.rd_step1}</h2>
          <textarea class="rd-input" value={input} placeholder={t.rd_input_ph} spellcheck={false}
            onInput={(e) => { setInput((e.target as HTMLTextAreaElement).value); setRestored(null); }} />
          <div class="row">
            <button class="btn" onClick={() => { setInput(EXAMPLE[lang]); setKept(new Set()); setRestored(null); }}>{t.rd_example}</button>
            {input && <button class="btn ghost" onClick={() => { setInput(''); setKept(new Set()); setRestored(null); }}>{t.btn_clear}</button>}
          </div>
          {input.trim() && (
            <div class="rd-found">
              <div class="rd-found-head">
                <b class={all.length ? 'hit' : 'ok'}>{all.length ? '🛡 ' + t.rd_found(all.length) : '✅ ' + t.rd_none}</b>
                {all.length > 0 && <small>{t.rd_click_hint}</small>}
              </div>
              <div class="rd-chips">
                {all.map((f) => {
                  const off = kept.has(f.value);
                  return (
                    <button class={`rd-chip sev-${f.severity} ${off ? 'off' : ''}`} onClick={() => toggle(f.value)} title={off ? t.rd_kept : f.placeholder}>
                      <span class="ty">{piiLabel(lang, f.type)}</span>
                      <code>{off ? f.value : f.masked}</code>
                      <span class="to">{off ? t.rd_kept : '→ ' + f.placeholder}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section class="rd-col">
          <h2 class="h3"><span class="badge">2</span> {t.rd_safe}</h2>
          <pre class="rd-safe" data-testid="safe">{input ? <WithChips text={preview.text} vault={preview.vault} lang={lang} /> : <span class="muted">{t.rd_step2_sub}</span>}</pre>
          <div class="row">
            <button class="btn primary big" disabled={!input.trim()} onClick={() => { commit(); void copy('safe', preview.text); }}>
              📋 {copied === 'safe' ? t.copied : t.rd_copy_safe}
            </button>
          </div>
          {copied === 'safe' && <p class="note ok-note">{t.rd_copied_safe}</p>}
        </section>
      </div>

      <section class="rd-restore">
        <h2 class="h3"><span class="badge">3</span> {t.rd_step3}</h2>
        <div class="rd-cols">
          <div class="rd-col">
            <textarea class="rd-reply" value={reply} placeholder={t.rd_reply_ph} spellcheck={false}
              onInput={(e) => { setReply((e.target as HTMLTextAreaElement).value); setRestored(null); }} />
            <div class="row">
              <button class="btn primary big" disabled={!reply.trim()} onClick={doRestore}>🔓 {t.rd_restore}</button>
              {vaultSize > 0 && <span class="muted small">{t.rd_vault(vaultSize)} <button class="linkish" onClick={forget}>{t.rd_forget}</button></span>}
            </div>
          </div>
          <div class="rd-col">
            {restored ? (
              <>
                <p class={`note ${restored.n ? 'ok-note' : ''}`}>{restored.n ? t.rd_restored(restored.n) : t.rd_restored_none}</p>
                <pre class="rd-safe restored" data-testid="restored">{restored.text}</pre>
                <button class="btn" onClick={() => copy('restored', restored.text)}>📋 {copied === 'restored' ? t.copied : t.rd_copy_restored}</button>
              </>
            ) : <div class="rd-placeholder">{t.rd_step3_sub}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ screenshot mode

let manualId = 1e6;
const newCoverId = () => manualId++;

export function ImageMode({ initial, fromExt }: { initial?: Blob | null; fromExt?: boolean }) {
  const [lang, t] = useLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [zh, setZh] = useState(true);
  const [data, setData] = useState<ImageRedaction | null>(null);
  const [covers, setCovers] = useState<Cover[]>([]);
  const [style, setStyle] = useState<'solid' | 'mosaic'>('solid');
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const counted = useRef(false);
  const view = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const zhRef = useRef(zh);
  zhRef.current = zh;

  const open = async (file: Blob | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    setErr(null);
    setBusy(t.ocr_loading);
    try {
      const { redactImage } = await import('../lib/redact-image');
      const r = await redactImage(file, {
        chinese: zhRef.current,
        onProgress: (label, pct) => setBusy(`${/recogniz/.test(label) ? t.rd_reading : label} ${pct ? Math.round(pct * 100) + '%' : ''}`),
      });
      counted.current = false;
      setData(r);
      setCovers(r.covers);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => { if (initial) void open(initial); }, [initial]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); void open(item.getAsFile()); }
    };
    addEventListener('paste', onPaste);
    return () => removeEventListener('paste', onPaste);
  }, [lang]);

  // redraw the burned-in preview whenever covers or style change
  useEffect(() => {
    if (!data || !view.current) return;
    void import('../lib/redact-image').then(({ renderRedacted }) => {
      const out = renderRedacted(data.canvas, covers, style);
      const v = view.current!;
      v.width = out.width;
      v.height = out.height;
      v.getContext('2d')!.drawImage(out, 0, 0);
    });
  }, [data, covers, style]);

  const point = (e: PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    const s = data!.width / r.width;
    return { x: (e.clientX - r.left) * s, y: (e.clientY - r.top) * s };
  };
  const onDown = (e: PointerEvent) => {
    if (!data || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = point(e);
    setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const p = point(e);
    setDrag({ ...drag, x1: p.x, y1: p.y });
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || !data) return;
    const p = point(e);
    const d = { ...drag, x1: p.x, y1: p.y };
    setDrag(null);
    const box: Box = { x0: Math.min(d.x0, d.x1), y0: Math.min(d.y0, d.y1), x1: Math.max(d.x0, d.x1), y1: Math.max(d.y0, d.y1) };
    const inside = (b: Box) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;
    if (box.x1 - box.x0 > 6 && box.y1 - box.y0 > 6) {
      setCovers([...covers, { id: newCoverId(), bbox: box, type: 'manual', label: 'Manual', labelZh: '手动', manual: true }]);
      return;
    }
    const hit = [...covers].reverse().find((c) => inside(c.bbox));
    if (hit) { setCovers(covers.filter((c) => c !== hit)); return; }
    const word = data.words.find((w) => inside(w.bbox));
    if (word) {
      const h = word.bbox.y1 - word.bbox.y0, pd = Math.max(2, Math.round(h * 0.15));
      const bbox = { x0: word.bbox.x0 - pd, y0: word.bbox.y0 - pd, x1: word.bbox.x1 + pd, y1: word.bbox.y1 + pd };
      setCovers([...covers, { id: newCoverId(), bbox, type: 'manual', label: 'Manual', labelZh: '手动', manual: true }]);
    }
  };

  const count = () => {
    if (counted.current) return;
    counted.current = true;
    addMasked(covers.map((c) => c.type));
  };
  const copyImage = async () => {
    const blob = await new Promise<Blob | null>((ok) => view.current!.toBlob(ok, 'image/png'));
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
      count();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = view.current!.toDataURL('image/png');
    a.download = 'redacted.png';
    a.click();
    count();
  };

  const pct = (b: Box) => data && ({
    left: `${(b.x0 / data.width) * 100}%`, top: `${(b.y0 / data.height) * 100}%`,
    width: `${((b.x1 - b.x0) / data.width) * 100}%`, height: `${((b.y1 - b.y0) / data.height) * 100}%`,
  });

  if (!data) {
    return (
      <div class="tab-body">
        {fromExt && <div class="warn">{t.rd_from_ext}</div>}
        <label class={`drop ${busy ? 'busy' : ''}`}
          onDragOver={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.add('over'); }}
          onDragLeave={(e) => (e.currentTarget as HTMLElement).classList.remove('over')}
          onDrop={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.remove('over'); void open(e.dataTransfer?.files?.[0]); }}>
          <input type="file" accept="image/*" hidden onChange={(e) => open((e.target as HTMLInputElement).files?.[0])} />
          {busy ? <span class="spinner">🪂 {busy}</span> : <span>🖼 {t.rd_drop}</span>}
        </label>
        <label class="check"><input type="checkbox" checked={zh} onChange={(e) => setZh((e.target as HTMLInputElement).checked)} /> {t.image_lang_zh}</label>
        <p class="note">🔒 {t.rd_image_note}</p>
        {err && <div class="warn">{err}</div>}
      </div>
    );
  }

  return (
    <div class="tab-body rd-image">
      {fromExt && <div class="warn">{t.rd_from_ext}</div>}
      <div class="rd-toolbar">
        <b class={covers.length ? 'hit' : 'ok'}>{covers.length ? '🛡 ' + t.rd_boxes(covers.length) : '✅ ' + t.rd_none}</b>
        <div class="seg-ctl">
          <span class="lbl">{t.rd_style}</span>
          <button class={style === 'solid' ? 'on' : ''} onClick={() => setStyle('solid')}>▬ {t.rd_solid}</button>
          <button class={style === 'mosaic' ? 'on' : ''} onClick={() => setStyle('mosaic')}>▦ {t.rd_mosaic}</button>
        </div>
        <div class="grow" />
        <button class="btn primary" onClick={copyImage}>📋 {copied ? t.rd_copied_img : t.rd_copy_img}</button>
        <button class="btn" onClick={download}>⬇ {t.rd_download}</button>
        <button class="btn ghost" onClick={() => { setData(null); setCovers([]); }}>{t.rd_another}</button>
      </div>
      <p class="note">✏️ {t.rd_edit_hint}{style === 'mosaic' ? ' ' + t.rd_mosaic_warn : ''}</p>
      <div class="rd-stage" ref={stage} style={{ aspectRatio: `${data.width} / ${data.height}` }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
        <canvas ref={view} />
        {covers.map((c) => (
          <div class={`rd-cover ${c.manual ? 'manual' : ''}`} style={pct(c.bbox)!} title={lang === 'zh' ? c.labelZh : c.label}>
            <span>{c.manual ? '' : piiLabel(lang, c.type)}</span>
          </div>
        ))}
        {drag && <div class="rd-cover drawing" style={pct({ x0: Math.min(drag.x0, drag.x1), y0: Math.min(drag.y0, drag.y1), x1: Math.max(drag.x0, drag.x1), y1: Math.max(drag.y0, drag.y1) })!} />}
      </div>
      {err && <div class="warn">{err}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ share card

function PrivacyCard() {
  const [lang, t] = useLang();
  const ref = useRef<HTMLCanvasElement>(null);
  const [week, setWeek] = useState(maskedThisWeek());
  const [url, setUrl] = useState('');
  useEffect(() => onMasked(() => setWeek(maskedThisWeek())), []);
  useEffect(() => {
    if (!ref.current || !week.n) return;
    const byType = Object.entries(week.types).filter(([k]) => k !== 'manual').sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: piiLabel(lang, k), n }));
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      drawPrivacyCard(ref.current!, week.n, byType, t, lang);
      setUrl(ref.current!.toDataURL('image/png'));
    });
  }, [week, lang]);
  const tweet = t.rd_card_tweet(week.n);
  const xHref = `https://x.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(location.href.split('#')[0])}`;
  return (
    <section class="share rd-share">
      <h3>{t.rd_card_title}</h3>
      {week.n ? (
        <>
          <canvas ref={ref} class="card-canvas" />
          <div class="share-btns">
            <a class="btn primary" href={url} download="parachute-privacy.png">⬇ {t.share_download}</a>
            <a class="btn x" href={xHref} target="_blank" rel="noopener noreferrer">𝕏 {t.share_x}</a>
          </div>
          <p class="hint">{t.share_hint}</p>
        </>
      ) : <p class="muted">{t.rd_card_empty}</p>}
    </section>
  );
}

// ------------------------------------------------------------------ page

export const redactHandoff: { image?: Blob; fromExt?: boolean } = {};

export function Redact({ mode }: { mode?: string }) {
  const [, t] = useLang();
  const [tab, setTab] = useState<'text' | 'image'>(mode === 'image' || mode === 'shared' ? 'image' : 'text');
  const [step, setStep] = useState(1);
  const [initial] = useState(() => redactHandoff.image ?? null);
  useEffect(() => { redactHandoff.image = undefined; }, []);
  // a pasted image anywhere on the page switches to screenshot mode
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ([...(e.clipboardData?.items ?? [])].some((i) => i.type.startsWith('image/'))) setTab('image');
    };
    addEventListener('paste', onPaste, true);
    return () => removeEventListener('paste', onPaste, true);
  }, []);
  return (
    <div class="page redact">
      <div class="rd-head">
        <div>
          <h1 class="page-title">{t.rd_title}</h1>
          <p class="lead">{t.rd_lead}</p>
          <p class="privacy rd-privacy">🔒 {t.rd_privacy}</p>
        </div>
        <Counter />
      </div>
      {tab === 'text' && <Steps step={step} />}
      <div class="panel input-panel">
        <div class="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'text'} class={tab === 'text' ? 'on' : ''} onClick={() => setTab('text')}>📝 {t.rd_tab_text}</button>
          <button role="tab" aria-selected={tab === 'image'} class={tab === 'image' ? 'on' : ''} onClick={() => setTab('image')}>🖼 {t.rd_tab_image}</button>
        </div>
        <div style={{ display: tab === 'text' ? 'block' : 'none' }}><div class="tab-body"><TextMode onStep={setStep} example={mode === 'example'} /></div></div>
        {tab === 'image' && <ImageMode initial={initial} fromExt={!!redactHandoff.fromExt} />}
      </div>
      <PrivacyCard />
    </div>
  );
}

export type { T };
