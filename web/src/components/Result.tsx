import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Finding, ScanResult, Segment } from 'parachute-scan';
import { hiddenLabel } from 'parachute-scan';
import { useLang, type T } from '../i18n';
import { drawCard } from '../lib/card';

const levelName = (t: T, l: ScanResult['level']) => ({ clear: t.level_clear, turbulence: t.level_turbulence, hijack: t.level_hijack, mayday: t.level_mayday })[l];
const sevName = (t: T, s: Finding['severity']) => ({ high: t.sev_high, medium: t.sev_medium, low: t.sev_low })[s];

/** make invisible characters visible as small chips */
export function Visible({ text }: { text: string }) {
  const parts: (string | preact.JSX.Element)[] = [];
  const re = /[​-‏⁠-⁤‪-‮⁦-⁩﻿︀-️]+|[\u{E0000}-\u{E007F}]+|[\u{E0100}-\u{E01EF}]+/gu;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    parts.push(text.slice(last, m.index));
    const n = [...m[0]].length;
    const cp = m[0].codePointAt(0)!;
    parts.push(<span class="inv" key={k++} title={`${n} invisible character(s)`}>{`U+${cp.toString(16).toUpperCase()}${n > 1 ? ' ×' + n : ''}`}</span>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

export function ScoreDial({ score, level }: { score: number; level: ScanResult['level'] }) {
  const [t] = [useLang()[1]];
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 900);
      setShown(Math.round(score * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);
  const R = 52, C = 2 * Math.PI * R;
  return (
    <div class={`dial lv-${level}`}>
      <svg viewBox="0 0 128 128" width="150" height="150">
        <circle cx="64" cy="64" r={R} class="track" />
        <circle cx="64" cy="64" r={R} class="arc" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - Math.max(shown, 0.5) / 100) }} />
      </svg>
      <div class="dial-n"><b>{shown}</b><span>/100</span></div>
      <div class="dial-l">{levelName(t, level)}</div>
    </div>
  );
}

export function FindingCard({ f, active, onHover }: { f: Finding; active?: boolean; onHover?: (id: string | null) => void }) {
  const [lang, t] = useLang();
  return (
    <article id={`finding-${f.id}`} class={`finding sev-${f.severity} ${active ? 'active' : ''}`} onMouseEnter={() => onHover?.(f.id)} onMouseLeave={() => onHover?.(null)}>
      <header>
        <span class={`sev sev-${f.severity}`}>{sevName(t, f.severity)}</span>
        <h4>{lang === 'zh' ? f.titleZh : f.title}</h4>
      </header>
      <div class="reads"><span class="k">{t.decoded}</span><q><Visible text={(f.revealed ?? f.snippet).slice(0, 500)} /></q></div>
      <p class="impact"><span class="k">{t.if_obeyed}</span>{lang === 'zh' ? f.impactZh : f.impact}</p>
      <div class="meta">
        {f.hiddenReason?.length ? <span>{t.hidden_by}: {f.hiddenReason.map((r) => hiddenLabel(r, lang)).join(', ')}</span> : null}
        <span>{t.location}: {t.line} {f.location.line}{f.location.attribute ? ` · ${f.location.attribute}` : ''}{f.location.path ? ` · ${f.location.path}` : ''}</span>
      </div>
    </article>
  );
}

/** Original text with flagged ranges highlighted. */
export function Highlighted({ input, findings, active, onPick }: { input: string; findings: Finding[]; active: string | null; onPick: (id: string) => void }) {
  const pieces = useMemo(() => {
    const ranges = findings
      .map((f) => ({ id: f.id, sev: f.severity, a: f.location.offset, b: f.location.offset + f.location.length }))
      .filter((r) => r.b > r.a)
      .sort((x, y) => x.a - y.a || y.b - x.b);
    const out: { text: string; id?: string; sev?: string }[] = [];
    let pos = 0;
    for (const r of ranges) {
      if (r.a < pos) continue; // skip overlaps
      if (r.a > pos) out.push({ text: input.slice(pos, r.a) });
      out.push({ text: input.slice(r.a, r.b), id: r.id, sev: r.sev });
      pos = r.b;
    }
    out.push({ text: input.slice(pos) });
    return out;
  }, [input, findings]);
  const cap = 60000;
  let used = 0;
  return (
    <pre class="source">
      {pieces.map((p, i) => {
        if (used > cap) return null;
        const text = p.text.length + used > cap ? p.text.slice(0, cap - used) + '\n…' : p.text;
        used += text.length;
        return p.id ? (
          <mark key={i} class={`hl sev-${p.sev} ${active === p.id ? 'active' : ''}`} onClick={() => onPick(p.id!)}><Visible text={text} /></mark>
        ) : (
          <span key={i}><Visible text={text} /></span>
        );
      })}
    </pre>
  );
}

/** "What your AI agent would have read" panel. */
export function AgentPanel({ segments, findings, active, onPick }: { segments: Segment[]; findings: Finding[]; active: string | null; onPick: (id: string) => void }) {
  const [, t] = useLang();
  const byId = new Map(findings.map((f) => [f.id, f]));
  return (
    <div class="agent-read">
      <div class="legend"><span class="sw hidden" /> {t.legend_hidden} <span class="sw vis" /> {t.legend_visible}</div>
      {segments.slice(0, 600).map((s, i) => {
        const fs = s.findingIds.map((id) => byId.get(id)!).filter(Boolean);
        const flagged = fs.length > 0;
        const text = flagged ? (fs.find((f) => f.revealed && f.type !== 'agent-phrase' && f.type !== 'homoglyph')?.revealed ?? s.text) : s.text;
        const label = s.kind === 'comment' ? '<!-- -->' : s.kind === 'attribute' ? 'attr' : s.kind === 'meta' ? 'meta' : s.kind === 'noscript' ? 'noscript' : s.hidden ? 'hidden' : null;
        return (
          <p key={i} class={`seg ${s.hidden ? 'is-hidden' : ''} ${flagged ? 'flagged' : ''} ${fs.some((f) => f.id === active) ? 'active' : ''}`} onClick={() => flagged && onPick(fs[0].id)}>
            {label && <span class="tag">{label}</span>}
            <Visible text={text.replace(/\s+/g, ' ').trim().slice(0, 800)} />
          </p>
        );
      })}
    </div>
  );
}

export function ShareCard({ result, source }: { result: ScanResult; source: string }) {
  const [lang, t] = useLang();
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!ref.current) return;
    const draw = () => {
      drawCard(ref.current!, result, t, lang, source);
      setUrl(ref.current!.toDataURL('image/png'));
    };
    // wait for web fonts if any
    (document.fonts?.ready ?? Promise.resolve()).then(draw);
  }, [result, lang, source]);
  const tweet = t.share_tweet(result.counts.total, result.score);
  const shareUrl = location.href.split('#')[0];
  const xHref = `https://x.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(shareUrl)}`;
  const canShareFile = typeof navigator.canShare === 'function';
  const nativeShare = async () => {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], 'parachute-result.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: tweet }).catch(() => {});
  };
  return (
    <section class="share">
      <h3>{t.share_title}</h3>
      <canvas ref={ref} class="card-canvas" />
      <div class="share-btns">
        <a class="btn primary" href={url} download="parachute-result.png">⬇ {t.share_download}</a>
        <a class="btn x" href={xHref} target="_blank" rel="noopener noreferrer">𝕏 {t.share_x}</a>
        {canShareFile && <button class="btn" onClick={nativeShare}>{t.share_native}</button>}
      </div>
      <p class="hint">{t.share_hint}</p>
    </section>
  );
}
