# Comparing the same 856 texts with Microsoft Presidio

Run from the repository root with Node 24+ and Python 3.12. The recorded run used Node 26.9.0, CPython 3.12.16, Apple M5, presidio-analyzer 2.2.366, spaCy 3.8.21, phonenumbers 9.0.45, en_core_web_lg 3.8.0 and zh_core_web_lg 3.8.0. Both model wheels are large. They are development dependencies only.

```sh
npm ci
python3.12 -m venv .presidio/venv
.presidio/venv/bin/python -m pip install --no-cache-dir -r bench/presidio/requirements.txt
npm run bench:presidio
```

Set `PRESIDIO_PYTHON` to the virtualenv interpreter for a different path (on Windows, `.presidio\venv\Scripts\python.exe`). The command regenerates the original set, reads the unchanged held-out JSON, prints three tables and writes [counts, timings and engine metadata](results.json). No extra models are needed to build the website.

## Inputs and independence

- Original development set, 486 synthetic messages with 448 labelled values. This includes 64 informal messages and 50 hard cases. Detector changes used this set.
- Held-out set, 370 synthetic messages from commit `801d18c`, before detector commit `30c1758`. It contains 150 phone and 120 password labels, including 20 messages with both. There are 120 negative examples for these two types. Baseline aggregates were seen before the change. There was no tuning on individual held-out misses or after seeing the v2 results. The two false alarms are the same synthetic USPS number in two layouts (h315 and h316).
- These are project-authored templates with repeated phrases and values. Language and template choice are correlated. For example, alternating even and odd indices in the password generator selects only half the phrases for each language. `Password -` and slash credentials occur in development tests, not in the frozen 370 rows. These scores cannot establish performance on arbitrary private messages.
- Both engines receive exactly the same text, including the text of 57 screenshot cases. OCR is separate. Run `npm run bench`, `npm run build -w parachute-scan`, `npm run build -w parachute-web`, then `npm run bench:ocr` and `npm run bench:ocr -- --heldout` with a local Chromium (or set `CHROME_PATH`). Each positive image has one value. The OCR metric checks for a box with the right type, not the pixel coverage or completeness of the mask.

## Scoring

Every message runs through each complete engine, regardless of language. English uses `AnalyzerEngine()` with all built-in defaults. Chinese is a separate configuration with the Chinese spaCy pipeline, SpacyRecognizer and the five shared structured recognizers registered for zh. It adds CN to PhoneRecognizer's default regions, so this compares configurations, not just the language models. We pass no entity filter or threshold. The [documented default score threshold](https://omri374.github.io/presidio/api/analyzer_python/) is **0**, also checked at runtime.

| Presidio | Parachute label |
|---|---|
| PHONE_NUMBER | phone |
| EMAIL_ADDRESS | email |
| CREDIT_CARD | bank-card |
| IP_ADDRESS | ip |
| IBAN_CODE | iban |
| PERSON | name (Parachute has no name recognizer) |

LOCATION is not a full street address. US_PASSPORT is not a Chinese passport, even in an English sentence. These, Chinese IDs and plates, passwords, OTPs, API keys, JWTs and private keys have no equivalent in the tested Presidio configurations. We mark them unsupported. Other Presidio outputs such as dates and URLs are outside the task.

The original data labels only 10 standalone names. To avoid penalizing Presidio for finding names in signatures, contacts, recipients and forms, the comparison adds 235 name spans from those templates for both engines. It does not change input text, phone/password labels or the original overall scores. The original 10-name subset is reported separately as `standalone`. The original clean IP examples intentionally include loopback and version strings. Treating those as sensitive would change the measured precision.

Recall requires one same-type span covering the entire label. Precision counts a same-type overlap as correct, even for a partial mask. Python offsets are converted to UTF-16. Percentages round down to one decimal place. Timings are median milliseconds per full message after 10 warm-ups, excluding startup, model loading, I/O and scoring. Per-type medians group messages by ground truth. Multi-label messages contribute to multiple groups. Timings vary across systems and runs.

## Recheck the baseline

With Git history available, run the following from the repository root after `npm run bench`. This extracts only the old self-contained detector into the ignored benchmark data directory.

```sh
git show 38008ed:packages/core/src/pii.ts > bench/data/baseline.ts
node --input-type=module -e '
import { readFileSync } from "node:fs"
import { findPii } from "./bench/data/baseline.ts"
import { scoreSet } from "./bench/score.mjs"
for (const dir of ["data", "heldout"]) {
  const set = JSON.parse(readFileSync("bench/" + dir + "/pii.json"))
  const r = scoreSet(set, text => findPii(text))
  console.log(dir, r.recall, r.precision, r.types.filter(t => ["phone","password"].includes(t.type)))
}'
node bench/heldout/score.mjs
```
