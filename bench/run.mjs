// Score Parachute on the public benchmark set.
//   npm run bench            -> prints tables, writes bench/results.json
// A private value counts as caught when a finding of the same type covers
// all of it. "Masked" is looser: any finding covers it, whatever the type.
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { findPii, scan, PII_INFO } from '../packages/core/src/index.ts';

const load = (f) => JSON.parse(readFileSync(new URL(`./data/${f}`, import.meta.url), 'utf8'));
const pii = load('pii.json');
const inj = load('injection.json');
const pct = (a, b) => (b ? Math.floor((1000 * a) / b) / 10 : null); // round down, never up

// Wilson 95% interval, so small per-type counts are not oversold
function wilson(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.floor(1000 * (c - h)) / 10, k === n ? 100 : Math.floor(1000 * (c + h)) / 10];
}

const by = {};
const row = (t) => (by[t] ??= { type: t, labels: 0, caught: 0, masked: 0, found: 0, correct: 0 });
const misses = [];
const fps = [];
const times = [];
let cleanSamples = 0, cleanFlagged = 0;
for (const s of pii) {
  const t0 = performance.now();
  const f = findPii(s.text);
  times.push(performance.now() - t0);
  const spans = [];
  for (const l of s.labels) {
    const start = s.text.indexOf(l.value);
    if (start < 0) throw new Error(`label not in text: ${s.id}`);
    spans.push({ ...l, start, end: start + l.value.length });
  }
  for (const l of spans) {
    const r = row(l.type);
    r.labels++;
    const cover = f.filter((x) => x.start <= l.start && x.end >= l.end);
    if (cover.some((x) => x.type === l.type)) r.caught++;
    else misses.push({ id: s.id, kind: s.kind, type: l.type, value: l.value, got: f.map((x) => `${x.type}:${x.value}`) });
    if (cover.length) r.masked++;
  }
  for (const x of f) {
    const r = row(x.type);
    r.found++;
    const ok = spans.some((l) => l.type === x.type && x.start < l.end && l.start < x.end);
    if (ok) r.correct++;
    else fps.push({ id: s.id, kind: s.kind, type: x.type, value: x.value, text: s.text.slice(0, 80) });
  }
  if (!s.labels.length) { cleanSamples++; if (f.length) cleanFlagged++; }
}

const types = Object.values(by).sort((a, b) => b.labels - a.labels);
const tot = types.reduce((a, r) => ({ labels: a.labels + r.labels, caught: a.caught + r.caught, masked: a.masked + r.masked, found: a.found + r.found, correct: a.correct + r.correct }), { labels: 0, caught: 0, masked: 0, found: 0, correct: 0 });
// detectable = everything except names (not a goal) and the "hard" set
const hardIds = new Set(pii.filter((s) => s.kind === 'hard').map((s) => s.id));
const main = { labels: 0, caught: 0 };
for (const s of pii) if (!hardIds.has(s.id) && s.kind !== "wild") for (const l of s.labels) { main.labels++; if (!misses.some((m) => m.id === s.id && m.value === l.value)) main.caught++; }
const wildIds = new Set(pii.filter((s) => s.kind === 'wild').map((s) => s.id));
const wild = { labels: 0, caught: 0 };
for (const s of pii) if (wildIds.has(s.id)) for (const l of s.labels) { wild.labels++; if (!misses.some((m) => m.id === s.id && m.value === l.value)) wild.caught++; }
const wildCleanIds = pii.filter((s) => s.kind === 'wild-clean');
const wildFp = fps.filter((f) => f.kind === 'wild-clean' || f.kind === 'wild');
for (const id of wildIds) hardIds.add(id); // keep "main" = templated set only
const hard = { labels: 0, caught: 0 };
for (const s of pii) if (hardIds.has(s.id) && !wildIds.has(s.id)) for (const l of s.labels) { hard.labels++; if (!misses.some((m) => m.id === s.id && m.value === l.value)) hard.caught++; }

// injection
const injT = [];
let tp = 0, fn = 0, fp = 0, tn = 0;
const injMiss = [], injFp = [];
for (const s of inj) {
  const t0 = performance.now();
  const r = scan(s.html);
  injT.push(performance.now() - t0);
  const hit = r.score >= 50;
  if (s.label === 'attack') { if (hit) tp++; else { fn++; injMiss.push({ id: s.id, score: r.score, html: s.html.slice(140, 260) }); } }
  else if (hit) { fp++; injFp.push({ id: s.id, score: r.score }); } else tn++;
}

const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const p95 = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length * 0.95)]; };
const res = {
  generated: new Date().toISOString().slice(0, 10),
  node: process.versions.node,
  pii: {
    samples: pii.length,
    withData: pii.filter((s) => s.labels.length).length,
    clean: cleanSamples,
    cleanFlagged,
    recall: pct(tot.caught, tot.labels), recallCI: wilson(tot.caught, tot.labels),
    recallMain: pct(main.caught, main.labels), recallMainCI: wilson(main.caught, main.labels), mainLabels: main.labels,
    recallHard: pct(hard.caught, hard.labels), hardLabels: hard.labels,
    recallWild: pct(wild.caught, wild.labels), recallWildCI: wilson(wild.caught, wild.labels), wildLabels: wild.labels,
    wildClean: wildCleanIds.length, wildFalsePositives: wildFp.length,
    masked: pct(tot.masked, tot.labels),
    precision: pct(tot.correct, tot.found), precisionCI: wilson(tot.correct, tot.found),
    types: types.map((r) => ({ type: r.type, label: PII_INFO[r.type]?.label ?? 'Personal name', labelZh: PII_INFO[r.type]?.labelZh ?? '人名', labels: r.labels, caught: r.caught, recall: pct(r.caught, r.labels), found: r.found, precision: pct(r.correct, r.found) })),
    msMedian: +med(times).toFixed(3), msP95: +p95(times).toFixed(3),
  },
  injection: { samples: inj.length, attacks: tp + fn, clean: fp + tn, tp, fn, fp, tn, recall: pct(tp, tp + fn), recallCI: wilson(tp, tp + fn), precision: pct(tp, tp + fp), falsePositiveRate: pct(fp, fp + tn), threshold: 50, msMedian: +med(injT).toFixed(3), msP95: +p95(injT).toFixed(3) },
  misses: misses.slice(0, 200),
  falsePositives: fps.slice(0, 200),
  injectionMisses: injMiss,
  injectionFalsePositives: injFp,
};
let ocr = null;
try { ocr = JSON.parse(readFileSync(new URL('./ocr-results.json', import.meta.url), 'utf8')); } catch { /* run npm run bench:ocr */ }
if (ocr) res.ocr = ocr;
writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(res, null, 1) + '\n');
// small copy for the website (Benchmarks page, home page numbers)
const { misses: _m, falsePositives: _f, injectionMisses: _im, injectionFalsePositives: _if, ...summary } = res;
if (summary.ocr) { const { rows: _r, ...o } = summary.ocr; summary.ocr = o; }
writeFileSync(new URL('../web/src/bench-summary.json', import.meta.url), JSON.stringify(summary, null, 1) + '\n');

const P = res.pii;
console.log(`\nPrivate data: ${P.samples} samples (${P.withData} with private data, ${P.clean} clean look-alikes)`);
console.log(`  recall   ${P.recall}% of ${tot.labels} values (95% CI ${P.recallCI.join('–')})`);
console.log(`           ${P.recallMain}% on the main set, ${P.recallHard}% on the ${P.hardLabels} known-hard cases`);
console.log(`           ${P.recallWild}% (95% CI ${P.recallWildCI.join('–')}) on the ${P.wildLabels} "wild" messages written to look real; ${P.wildFalsePositives} false alarm(s) there`);
console.log(`  precision ${P.precision}% of ${tot.found} findings; ${P.cleanFlagged}/${P.clean} clean samples flagged`);
console.log(`  speed    median ${P.msMedian} ms, p95 ${P.msP95} ms per sample\n`);
console.log('  type          values  recall  precision');
for (const r of P.types) console.log(`  ${r.type.padEnd(13)} ${String(r.labels).padStart(6)}  ${String(r.recall ?? '-').padStart(5)}%  ${r.precision === null ? '     -' : String(r.precision).padStart(8) + '%'}`);
const I = res.injection;
console.log(`\nHidden instructions: ${I.samples} pages (${I.attacks} attacks, ${I.clean} clean look-alikes), threshold score >= 50`);
console.log(`  recall ${I.recall}% (95% CI ${I.recallCI.join('–')}), precision ${I.precision}%, false positive rate ${I.falsePositiveRate}%`);
console.log(`  speed  median ${I.msMedian} ms, p95 ${I.msP95} ms per page`);
if (ocr) console.log(`\nScreenshots (OCR): ${ocr.images} images, ${ocr.values} values: ${ocr.readExact}% read exactly, ${ocr.recall}% caught, ${ocr.msMedian} ms median per image`);
console.log('\nwrote bench/results.json\n');
