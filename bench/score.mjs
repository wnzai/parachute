// Shared scoring for private-data benchmark sets.
// A value counts as caught when one finding of the same type covers all of it.
// A finding is correct when it overlaps a labelled value of the same type.
import { performance } from 'node:perf_hooks';

export const pct = (a, b) => (b ? Math.floor((1000 * a) / b) / 10 : null); // round down, never up

// Wilson 95% interval, so small per-type counts are not oversold
export function wilson(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.floor(1000 * (c - h)) / 10, k === n ? 100 : Math.floor(1000 * (c + h)) / 10];
}

/**
 * detect(text, sample) -> [{ type, start, end, value }]
 * opts.types: only score these types (others are ignored on both sides)
 */
export function scoreSet(samples, detect, opts = {}) {
  const only = opts.types ? new Set(opts.types) : null;
  const by = {};
  const row = (t) => (by[t] ??= { type: t, labels: 0, caught: 0, found: 0, correct: 0 });
  const misses = [], fps = [], times = [];
  let clean = 0, cleanFlagged = 0;
  for (const s of samples) {
    const t0 = performance.now();
    const f = detect(s.text, s).filter((x) => !only || only.has(x.type));
    times.push(performance.now() - t0);
    const spans = s.labels.filter((l) => !only || only.has(l.type)).map((l) => {
      const start = l.start ?? s.text.indexOf(l.value);
      if (start < 0 || !s.text.startsWith(l.value, start)) throw new Error(`label not in text: ${s.id}`);
      return { ...l, start, end: start + l.value.length };
    });
    for (const l of spans) {
      const r = row(l.type);
      r.labels++;
      if (f.some((x) => x.type === l.type && x.start <= l.start && x.end >= l.end)) r.caught++;
      else misses.push({ id: s.id, kind: s.kind, type: l.type, value: l.value, got: f.map((x) => `${x.type}:${x.value}`) });
    }
    for (const x of f) {
      const r = row(x.type);
      r.found++;
      if (spans.some((l) => l.type === x.type && x.start < l.end && l.start < x.end)) r.correct++;
      else fps.push({ id: s.id, kind: s.kind, type: x.type, value: x.value, text: s.text.slice(0, 100) });
    }
    if (!spans.length) { clean++; if (f.length) cleanFlagged++; }
  }
  const types = Object.values(by).sort((a, b) => b.labels - a.labels).map((r) => ({ ...r, recall: pct(r.caught, r.labels), recallCI: wilson(r.caught, r.labels), precision: pct(r.correct, r.found), precisionCI: wilson(r.correct, r.found) }));
  const tot = types.reduce((a, r) => ({ labels: a.labels + r.labels, caught: a.caught + r.caught, found: a.found + r.found, correct: a.correct + r.correct }), { labels: 0, caught: 0, found: 0, correct: 0 });
  const sorted = [...times].sort((a, b) => a - b);
  return {
    samples: samples.length, clean, cleanFlagged,
    labels: tot.labels, caught: tot.caught, found: tot.found, correct: tot.correct,
    recall: pct(tot.caught, tot.labels), recallCI: wilson(tot.caught, tot.labels),
    precision: pct(tot.correct, tot.found), precisionCI: wilson(tot.correct, tot.found),
    msMedian: +sorted[Math.floor(sorted.length / 2)].toFixed(3), msP95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(3),
    msTotal: +times.reduce((a, b) => a + b, 0).toFixed(1),
    types, misses, falsePositives: fps,
  };
}
