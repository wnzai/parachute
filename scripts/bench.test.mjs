import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSet } from '../bench/score.mjs';

test('recall requires full coverage and precision requires same-type overlap', () => {
  const samples = [
    { id: 'partial', text: '12345678', labels: [{ type: 'phone', value: '12345678' }] },
    { id: 'clean', text: '12345678', labels: [] },
  ];
  const result = scoreSet(samples, (_, sample) => sample.id === 'partial'
    ? [{ type: 'phone', start: 1, end: 8 }, { type: 'ip', start: 0, end: 8 }]
    : [{ type: 'phone', start: 0, end: 8 }]);
  assert.equal(result.recall, 0);
  assert.equal(result.precision, 33.3);
  assert.equal(result.cleanFlagged, 1);
  assert.equal(result.types.find((t) => t.type === 'phone').precision, 50);
});

test('explicit spans distinguish repeated names and use UTF-16 offsets', () => {
  const sample = { id: 'names', text: '👋 Sam Sam', labels: [
    { type: 'name', value: 'Sam', start: 3 }, { type: 'name', value: 'Sam', start: 7 },
  ] };
  const r = scoreSet([sample], () => [{ type: 'name', start: 7, end: 10 }]);
  assert.equal(r.recall, 50);
  assert.equal(r.precision, 100);
  assert.equal(scoreSet([sample], () => []).precision, null);
});
