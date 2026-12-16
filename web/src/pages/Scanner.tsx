import { useEffect, useRef, useState } from 'preact/hooks';
import { scan, type ScanResult } from 'parachute-scan';
import { useLang } from '../i18n';
import { handoff } from '../router';
import { EXHIBITS } from '../exhibits';
import { AgentPanel, FindingCard, Highlighted, ScoreDial, ShareCard } from '../components/Result';
import { applyXray, toSrcdoc } from '../lib/xray';
import type { OcrScan } from '../lib/ocr';

type Tab = 'html' | 'url' | 'image';
type View = 'source' | 'rendered';

export function Scanner() {
  const [lang, t] = useLang();
  const [tab, setTab] = useState<Tab>('html');
  const [input, setInput] = useState('');
  const [source, setSource] = useState('pasted content');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanned, setScanned] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [view, setView] = useState<View>('source');
  const [url, setUrl] = useState('');
  const [urlState, setUrlState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [ocr, setOcr] = useState<OcrScan | null>(null);
  const [ocrBusy, setOcrBusy] = useState<string | null>(null);
  const [ocrErr, setOcrErr] = useState<string | null>(null);
  const [zh, setZh] = useState(lang === 'zh');
  const resultRef = useRef<HTMLDivElement>(null);

  const run = (text: string, src: string) => {
    const r = scan(text);
    setOcr(null);
    setResult(r);
    setScanned(text);
    setSource(src);
    setActive(null);
    setView(r.inputType === 'html' ? 'rendered' : 'source');
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  useEffect(() => {
    if (handoff.html) {
      setInput(handoff.html);
      run(handoff.html, handoff.source ?? 'example');
      handoff.html = undefined;
    }
  }, []);

  const pick = (id: string) => {
    setActive(id);
    document.getElementById(`finding-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const fetchUrl = async () => {
    let u: URL;
    try { u = new URL(url.trim()); } catch { setUrlState('failed'); return; }
    setUrlState('busy');
    try {
      // direct request from the browser; no proxy. Works only if the site allows CORS.
      const res = await fetch(u.href, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      const text = await res.text();
      setUrlState('idle');
      setInput(text);
      run(text, u.href);
    } catch {
      setUrlState('failed');
    }
  };

  const onImage = async (file: File | Blob | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    setOcrErr(null);
    setOcrBusy(t.ocr_loading);
    try {
      const { ocrScan } = await import('../lib/ocr');
      const r = await ocrScan(file, {
        chinese: zh,
        onProgress: (label, pct) => setOcrBusy(`${label.startsWith('pass') ? t.ocr_running + ' · ' + label : label} ${pct ? Math.round(pct * 100) + '%' : ''}`),
      });
      setOcr(r);
      setResult(r.result);
      setScanned(r.lines.map((l) => l.text).join('\n'));
      setSource(file instanceof File ? file.name : 'screenshot');
      setActive(null);
      setView('source');
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (e) {
      setOcrErr(String((e as Error).message ?? e));
    } finally {
      setOcrBusy(null);
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      if (item) { setTab('image'); void onImage(item.getAsFile()); }
    };
    addEventListener('paste', onPaste);
    return () => removeEventListener('paste', onPaste);
  }, [zh, lang]);

  const example = () => {
    const ex = EXHIBITS[Math.floor(Math.random() * EXHIBITS.length)];
    setInput(ex.html);
    setTab('html');
    run(ex.html, `Trap Museum: ${ex.title[0]}`);
  };

  return (
    <div class="page scanner">
      <h1 class="page-title">{t.nav_scan}</h1>
      <p class="privacy">🔒 {t.privacy_badge}</p>

      <div class="panel input-panel">
        <div class="tabs" role="tablist">
          {(['html', 'url', 'image'] as Tab[]).map((k) => (
            <button role="tab" aria-selected={tab === k} class={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {k === 'html' ? '📋 ' + t.tab_html : k === 'url' ? '🌐 ' + t.tab_url : '🖼 ' + t.tab_image}
            </button>
          ))}
        </div>

        {tab === 'html' && (
          <div class="tab-body">
            <textarea value={input} onInput={(e) => setInput((e.target as HTMLTextAreaElement).value)} placeholder={t.placeholder_html} spellcheck={false} />
            <div class="row">
              <button class="btn primary big" disabled={!input.trim()} onClick={() => run(input, 'pasted content')}>🪂 {t.btn_scan}</button>
              <button class="btn" onClick={example}>{t.btn_example}</button>
              {input && <button class="btn ghost" onClick={() => { setInput(''); setResult(null); }}>{t.btn_clear}</button>}
            </div>
          </div>
        )}

        {tab === 'url' && (
          <div class="tab-body">
            <div class="row">
              <input class="url" type="url" value={url} placeholder={t.url_placeholder} onInput={(e) => setUrl((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && fetchUrl()} />
              <button class="btn primary big" disabled={!url.trim() || urlState === 'busy'} onClick={fetchUrl}>{urlState === 'busy' ? t.url_fetching : '🪂 ' + t.btn_scan}</button>
            </div>
            <p class="note">{t.url_note}</p>
            {urlState === 'failed' && (
              <div class="warn">
                {t.url_failed}
                <code class="cmd">npx github:wunianze666-netizen/parachute {url.trim() || 'https://example.com'}</code>
              </div>
            )}
          </div>
        )}

        {tab === 'image' && (
          <div class="tab-body">
            <label class={`drop ${ocrBusy ? 'busy' : ''}`}
              onDragOver={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.add('over'); }}
              onDragLeave={(e) => (e.currentTarget as HTMLElement).classList.remove('over')}
              onDrop={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.remove('over'); void onImage(e.dataTransfer?.files?.[0]); }}>
              <input type="file" accept="image/*" hidden onChange={(e) => onImage((e.target as HTMLInputElement).files?.[0])} />
              {ocrBusy ? <span class="spinner">🪂 {ocrBusy}</span> : <span>🖼 {t.image_drop}</span>}
            </label>
            <label class="check"><input type="checkbox" checked={zh} onChange={(e) => setZh((e.target as HTMLInputElement).checked)} /> {t.image_lang_zh}</label>
            <p class="note">{t.image_note}</p>
            {ocrErr && <div class="warn">{ocrErr}</div>}
          </div>
        )}
      </div>

      {result && (
        <div ref={resultRef} class="results">
          <div class={`verdict panel lv-${result.level}`}>
            <ScoreDial score={result.score} level={result.level} />
            <div class="verdict-text">
              <div class="k">{t.result_risk}</div>
              <h2>{result.counts.total ? t.result_traps(result.counts.total) : t.result_none}</h2>
              {result.counts.total ? (
                <div class="counts">
                  <span class="sev sev-high">{t.sev_high} {result.counts.high}</span>
                  <span class="sev sev-medium">{t.sev_medium} {result.counts.medium}</span>
                  <span class="sev sev-low">{t.sev_low} {result.counts.low}</span>
                </div>
              ) : <p class="muted">{t.result_none_sub}</p>}
              <p class="muted small">{source} · {t.scan_time(result.elapsedMs)}</p>
            </div>
          </div>

          <div class="split">
            <section class="panel">
              {ocr ? (
                <>
                  <h3>{t.view_highlighted}</h3>
                  <OcrView ocr={ocr} active={active} onPick={pick} />
                </>
              ) : (
                <>
                  <div class="seg-ctl">
                    {result.inputType === 'html' && <button class={view === 'rendered' ? 'on' : ''} onClick={() => setView('rendered')}>{t.view_rendered}</button>}
                    <button class={view === 'source' ? 'on' : ''} onClick={() => setView('source')}>{t.view_highlighted}</button>
                  </div>
                  {view === 'rendered' && result.inputType === 'html'
                    ? <XrayFrame html={scanned} mode="agent" lang={lang} />
                    : <Highlighted input={scanned} findings={result.findings} active={active} onPick={pick} />}
                </>
              )}
            </section>
            <section class="panel">
              <h3>🤖 {t.view_agent}</h3>
              <AgentPanel segments={result.segments} findings={result.findings} active={active} onPick={pick} />
            </section>
          </div>

          {result.findings.length > 0 && (
            <section class="findings">
              <h3>{t.findings}</h3>
              <div class="grid">
                {result.findings.map((f) => <FindingCard f={f} active={active === f.id} onHover={setActive} />)}
              </div>
            </section>
          )}

          <ShareCard result={result} source={source} />
        </div>
      )}
    </div>
  );
}

export function XrayFrame({ html, mode, lang, height = 520 }: { html: string; mode: 'human' | 'agent'; lang: 'en' | 'zh'; height?: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const doc = toSrcdoc(html);
  useEffect(() => {
    const f = ref.current;
    if (!f) return;
    const onLoad = () => {
      const d = f.contentDocument;
      if (d) applyXray(d, mode, lang);
    };
    f.addEventListener('load', onLoad);
    f.srcdoc = doc;
    return () => f.removeEventListener('load', onLoad);
  }, [doc, mode, lang]);
  // allow-same-origin lets us read the DOM to x-ray it. Without allow-scripts the page
  // cannot run code, so it cannot use that origin; the CSP blocks all network loads.
  return <iframe ref={ref} class="xray" sandbox="allow-same-origin" referrerpolicy="no-referrer" style={{ height }} title="sandboxed page preview" />;
}

function OcrView({ ocr, active, onPick }: { ocr: OcrScan; active: string | null; onPick: (id: string) => void }) {
  const flagged = new Map<number, { id: string; sev: string }>();
  for (const f of ocr.result.findings) for (const i of ocr.linesOf[f.id] ?? []) if (!flagged.has(i)) flagged.set(i, { id: f.id, sev: f.severity });
  return (
    <div class="ocr-view" style={{ aspectRatio: `${ocr.width} / ${ocr.height}` }}>
      <img src={ocr.imageUrl} alt="" />
      {ocr.lines.map((l, i) => {
        const fl = flagged.get(i);
        if (!fl && !l.hidden) return null;
        const s = { left: `${(l.bbox.x0 / ocr.width) * 100}%`, top: `${(l.bbox.y0 / ocr.height) * 100}%`, width: `${((l.bbox.x1 - l.bbox.x0) / ocr.width) * 100}%`, height: `${((l.bbox.y1 - l.bbox.y0) / ocr.height) * 100}%` };
        return (
          <div class={`ocr-box sev-${fl?.sev ?? 'low'} ${l.hidden ? 'faint' : ''} ${fl && active === fl.id ? 'active' : ''}`} style={s} title={l.text} onClick={() => fl && onPick(fl.id)}>
            {l.hidden && <span>{l.text}</span>}
          </div>
        );
      })}
    </div>
  );
}
