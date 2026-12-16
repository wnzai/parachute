// Score the held-out phone/password set.
//   node bench/heldout/score.mjs [--details]
// Without --details it prints aggregate numbers only, so a run does not show
// which samples were missed (useful while the detector is being changed).
import { readFileSync, writeFileSync } from 'node:fs';
import { findPii } from '../../packages/core/src/index.ts';
import { scoreSet } from '../score.mjs';

const set = JSON.parse(readFileSync(new URL('./pii.json', import.meta.url), 'utf8'));
const r = scoreSet(set, (t) => findPii(t));
const P = (t) => r.types.find((x) => x.type === t);
const fmt = (x) => x ? `recall ${x.recall}% (${x.caught}/${x.labels}), precision ${x.precision ?? '-'}% (${x.correct}/${x.found})` : '-';
console.log(`held-out: ${r.samples} samples`);
console.log(`  phone     ${fmt(P('phone'))}`);
console.log(`  password  ${fmt(P('password'))}`);
console.log(`  all       recall ${r.recall}%, precision ${r.precision}%; ${r.cleanFlagged}/${r.clean} clean samples flagged; ${r.falsePositives.length} false findings`);
if (process.argv.includes('--details')) console.log(JSON.stringify({ misses: r.misses, falsePositives: r.falsePositives }, null, 1));
if (process.argv.includes('--write')) {
  const { misses: _m, falsePositives, ...summary } = r;
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify({ ...summary, falsePositives }, null, 1) + '\n');
}
