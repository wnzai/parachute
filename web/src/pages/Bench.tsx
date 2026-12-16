import { Comparison } from './Comparison';
import { useSite } from '../site-i18n';
import { baseOf } from '../i18n';
import { Code } from './Install';
import BENCH from '../bench-summary.json';

type Ocr = { images: number; recall: number; cleanImages: number; cleanImagesWithBoxes: number; msMedian: number; byTheme: Record<string, { n: number; w: number; dpr: number; recall: number }> };

export function Bench() {
  const [locale, s] = useSite();
  const b = s.benchPage;
  const zh = baseOf(locale) === 'zh';
  const P = BENCH.pii;
  const I = BENCH.injection;
  const O = (BENCH as { ocr?: Ocr }).ocr;
  const ci = (c: number[] | null) => (c ? `${c[0]}–${c[1]}%` : '');
  return (
    <div class="page bench">
      <h1 class="page-title">📊 {b.title}</h1>
      <p class="lead">{b.sub}</p>

      <section class="panel">
        <h2>🙈 {b.piiTitle}</h2>
        <p class="muted">{b.set(P.samples, P.withData, P.clean)}</p>
        <div class="stat-row">
          <div><b>{P.recallMain}%</b><span>{b.recall} · {b.main}<br /><small>{b.ci} {ci(P.recallMainCI)} · {P.mainLabels} {b.values}</small></span></div>
          <div><b>{P.recallWild}%</b><span>{b.recall} · {b.wild}<br /><small>{b.ci} {ci(P.recallWildCI)} · {P.wildLabels} {b.values}</small></span></div>
          <div><b>{P.recallHard}%</b><span>{b.recall} · {b.hard}<br /><small>{P.hardLabels} {b.values}</small></span></div>
          <div><b>{P.precision}%</b><span>{b.precision}<br /><small>{b.ci} {ci(P.precisionCI)}</small></span></div>
        </div>
        <p class="muted small">{b.all}: {b.recall} {P.recall}% ({b.ci} {ci(P.recallCI)}). {b.clean(P.cleanFlagged, P.clean)}</p>
        <div class="table-wrap">
          <table class="tbl">
            <thead><tr><th>{b.type}</th><th>{b.values}</th><th>{b.recall}</th><th>{b.precision}</th></tr></thead>
            <tbody>
              {P.types.map((r) => (
                <tr><td>{zh ? (r.type === 'phone' ? '电话号码' : r.labelZh) : r.label}</td><td>{r.labels}</td><td><span class="bar" style={{ '--w': `${r.recall ?? 0}%` }}>{r.recall}%</span></td><td>{r.precision === null ? '–' : `${r.precision}%`}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Comparison zh={zh} />

      {O && (
        <section class="panel">
          <h2>🖼 {b.ocrTitle}</h2>
          <p class="muted">{b.ocrSet(O.images)}</p>
          <div class="stat-row">
            <div><b>{O.recall}%</b><span>{b.ocrCovered}</span></div>
            {Object.entries(O.byTheme).map(([k, v]) => <div><b>{v.recall}%</b><span>{k} · {v.w}px @{v.dpr}x · n={v.n}</span></div>)}
          </div>
          <p class="muted small">{b.ocrClean(O.cleanImagesWithBoxes, O.cleanImages)}</p>
        </section>
      )}

      <section class="panel">
        <h2>🪂 {b.injTitle}</h2>
        <p class="muted">{b.injSet(I.attacks, I.clean)}</p>
        <div class="stat-row">
          <div><b>{I.recall}%</b><span>{b.recall}<br /><small>{b.ci} {ci(I.recallCI)}</small></span></div>
          <div><b>{I.precision}%</b><span>{b.precision}</span></div>
          <div><b>{I.falsePositiveRate}%</b><span>{b.fpr}</span></div>
        </div>
      </section>

      <section class="panel">
        <h2>⚡ {b.speedTitle}</h2>
        <p>{b.speed(P.msMedian, I.msMedian, O?.msMedian ?? 0)}</p>
        <p class="muted small">Node {BENCH.node}, {BENCH.generated}</p>
      </section>

      <section class="panel limits" id="limits">
        <h2>⚠️ {b.limitsTitle}</h2>
        <ul>{b.limits.map((l) => <li>{l}</li>)}</ul>
      </section>

      <section class="panel">
        <h2>🔁 {b.reproduce}</h2>
        <Code code={`git clone https://github.com/wunianze666-netizen/parachute\ncd parachute && npm ci\nnpm run build -w parachute-scan\nnpm run bench                       # text and pages, ~1 s\nnpm run build -w parachute-web && npm run bench:ocr   # screenshots, ~1 min\nnpm run bench:ocr -- --heldout\nnode bench/heldout/score.mjs\n# Python setup in bench/presidio/README.md\nnpm run bench:presidio`} />
      </section>
    </div>
  );
}
