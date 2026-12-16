// Feed identical text (including clean rows) to each engine. No labels go to Python.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { findPii } from '../../packages/core/src/index.ts';
import { scoreSet } from '../score.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const old = read('../data/pii.json'), heldout = read('../heldout/pii.json');
const samples = [...old, ...heldout];
const mapping = {
  PHONE_NUMBER: 'phone', EMAIL_ADDRESS: 'email', CREDIT_CARD: 'bank-card',
  IP_ADDRESS: 'ip', IBAN_CODE: 'iban', PERSON: 'name',
};

// The original labels omit incidental names in message templates. Include
// signatures, recipients, contacts and form fields for the name comparison
// only. Usernames and email handles are not labelled as personal names.
const compared = samples.map((s) => {
  const extra = [...s.text.matchAll(/张三|李四|王女士|李女士|王先生|\bSam\b|\bJordan(?: Lee)?\b/g)]
    .map((m) => ({ type: 'name', value: m[0], start: m.index }));
  return { ...s, labels: [...s.labels, ...extra] };
});
const labelled = (s, type) => s.labels.some((l) => l.type === type);
const standalone = old.filter((s) => labelled(s, 'name'));
const median = (numbers) => +numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)].toFixed(4);

function parachute() {
  for (const s of samples.slice(0, 10)) findPii(s.text);
  const rows = samples.map(({ text, id }) => {
    const start = performance.now();
    const findings = findPii(text);
    return { id, ms: performance.now() - start, findings };
  });
  return { metadata: { node: process.versions.node, cpu: cpus()[0].model }, rows };
}

function presidio(lang) {
  const python = process.env.PRESIDIO_PYTHON || '.presidio/venv/bin/python';
  const result = JSON.parse(execFileSync(python, ['bench/presidio/run_presidio.py', lang], {
    input: JSON.stringify(samples.map(({ id, text }) => ({ id, text }))),
    stdio: ['pipe', 'pipe', 'inherit'], maxBuffer: 16 * 1024 * 1024,
  }));
  assert.equal(result.metadata.threshold, 0);
  for (const entity of Object.keys(mapping)) assert(result.metadata.entities.includes(entity), entity);
  for (const row of result.rows) {
    row.findings = row.findings.filter((f) => Object.hasOwn(mapping, f.type))
      .map((f) => ({ ...f, type: mapping[f.type] }));
  }
  return result;
}

function summarize({ metadata, rows }) {
  assert.deepEqual(rows.map((r) => r.id), samples.map((s) => s.id));
  const byId = new Map(rows.map((r) => [r.id, r]));
  assert.equal(byId.size, samples.length);
  const detect = (_, s) => byId.get(s.id).findings;
  function score(set) {
    const result = scoreSet(set, detect);
    return Object.fromEntries(result.types.map(({ type, labels, caught, found, correct, recall, precision }) => {
      const supported = metadata.node ? type !== 'name' : Object.values(mapping).includes(type);
      if (!supported) return [type, { labels, supported: false }];
      const times = set.filter((s) => labelled(s, type)).map((s) => byId.get(s.id).ms);
      return [type, { labels, caught, found, correct, recall, precision, ms: times.length ? median(times) : null }];
    }));
  }
  return {
    metadata, ms: median(rows.map((r) => r.ms)), standalone: score(standalone).name,
    combined: score(compared), old: score(compared.slice(0, old.length)), heldout: score(compared.slice(old.length)),
  };
}

const report = {
  samples: samples.length, old: old.length, heldout: heldout.length,
  parachute: summarize(parachute()), en: summarize(presidio('en')), zh: summarize(presidio('zh')),
};
for (const group of ['old', 'heldout', 'combined']) {
  const rows = {};
  for (const [type, { labels }] of Object.entries(report.parachute[group])) {
    if (!labels) continue;
    rows[type] = { labels };
    for (const key of ['parachute', 'en', 'zh']) {
      const { supported, recall, precision, ms } = report[key][group][type];
      rows[type][key] = supported === false
        ? 'not supported' : `${recall}% / ${precision === null ? '–' : precision + '%'} / ${ms}`;
    }
  }
  console.log(group, 'recall / precision / median ms per message');
  console.table(rows);
}
writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(report, null, 1) + '\n');
