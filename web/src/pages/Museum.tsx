import { useMemo, useState } from 'preact/hooks';
import { scan } from 'parachute-scan';
import { useLang } from '../i18n';
import { EXHIBITS } from '../exhibits';
import { go, handoff } from '../router';
import { XrayFrame } from './Scanner';
import { FindingCard, ScoreDial } from '../components/Result';

export function Museum({ id }: { id?: string }) {
  const [lang, t] = useLang();
  const L = lang === 'zh' ? 1 : 0;
  const idx = Math.max(0, EXHIBITS.findIndex((e) => e.id === id));
  const ex = EXHIBITS[idx];
  const [agent, setAgent] = useState(false);
  const r = useMemo(() => scan(ex.html), [ex]);
  const open = () => { handoff.html = ex.html; handoff.source = `Trap Museum: ${ex.title[0]}`; go('/scan'); };
  return (
    <div class="page museum">
      <h1 class="page-title">🏛 {t.museum_title}</h1>
      <p class="lead">{t.museum_sub}</p>
      <div class="museum-lay">
        <nav class="exhibits">
          {EXHIBITS.map((e, i) => (
            <a href={`#/museum/${e.id}`} class={i === idx ? 'on' : ''} onClick={() => setAgent(false)}>
              <span class="no">{String(i + 1).padStart(2, '0')}</span>
              <span><b>{e.title[L]}</b><small>{e.kind[L]}</small></span>
            </a>
          ))}
        </nav>
        <div class="exhibit">
          <div class="exhibit-head panel">
            <div>
              <div class="k">{t.exhibit} {String(idx + 1).padStart(2, '0')} · {ex.kind[L]}</div>
              <h2>{ex.title[L]}</h2>
              <p>{ex.blurb[L]}</p>
              <div class="techs">{t.technique}: {ex.techniques.map((x) => <span class="chip">{x}</span>)}</div>
            </div>
            <ScoreDial score={r.score} level={r.level} />
          </div>
          <div class="toggle-row">
            <div class={`switch ${agent ? 'agent' : ''}`} role="switch" aria-checked={agent} tabIndex={0}
              onClick={() => setAgent(!agent)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), setAgent(!agent))}>
              <span class={!agent ? 'on' : ''}>👤 {t.human_view}</span>
              <span class={agent ? 'on' : ''}>🤖 {t.agent_view}</span>
            </div>
            <button class="btn" onClick={open}>{t.open_in_scanner} →</button>
          </div>
          <div class={`frame-wrap ${agent ? 'agent' : ''}`}>
            <XrayFrame html={ex.html} mode={agent ? 'agent' : 'human'} lang={lang} height={560} />
          </div>
          {agent && (
            <div class="grid">
              {r.findings.map((f) => <FindingCard f={f} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
