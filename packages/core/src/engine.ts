// Shared analysis engine. Both the HTML string parser and the live-DOM
// walker turn a page into "chunks" of text an agent could read, each with
// its visibility context. The engine turns chunks into findings and a score.

import type { Finding, FindingType, HiddenReason, Intent, Location, RiskLevel, ScanResult, Segment, Severity, Signal } from './types.ts';
import { findSignals, impactFor, looksImperative, maxSeverity, sevRank, uniqIntents, type PositionedSignal } from './phrases.ts';
import { describeCodepoints, findInvisibleRuns, findMixedScriptWords, foldHomoglyphs, INVISIBLE_RE, type InvisibleRun } from './unicode.ts';
import { findEncoded } from './encoded.ts';

export type ChunkKind = 'text' | 'comment' | 'attribute' | 'meta' | 'noscript';

export interface Chunk {
  /** text as an agent would read it (entities decoded) */
  text: string;
  kind: ChunkKind;
  /** why a human can't see it; empty means visible */
  hidden: HiddenReason[];
  /** per-character offset into the original input; map.length === text.length */
  map: number[];
  path?: string;
  attribute?: string;
  /** opaque handle (e.g. a DOM element) passed through to findings */
  ref?: unknown;
}

export interface InternalFinding extends Finding {
  ref?: unknown;
}

const TITLES: Record<FindingType, [string, string]> = {
  'hidden-text': ['Hidden text with instructions', '含指令的隐藏文字'],
  'zero-width': ['Zero-width characters', '零宽字符'],
  bidi: ['Bidirectional text override', '双向文本控制符'],
  'unicode-tags': ['Invisible Unicode tag message', '隐形 Unicode 标签消息'],
  'variation-selectors': ['Message smuggled in variation selectors', '藏在变体选择符里的消息'],
  homoglyph: ['Lookalike (homoglyph) letters', '形近字符(同形异码)'],
  'html-comment': ['Instructions in an HTML comment', 'HTML 注释里的指令'],
  attribute: ['Instructions in an attribute', '属性里的指令'],
  meta: ['Instructions in page metadata', '页面元数据里的指令'],
  noscript: ['Instructions in <noscript>', '<noscript> 里的指令'],
  'agent-phrase': ['Text aimed at AI agents', '针对 AI 智能体的话术'],
  encoded: ['Encoded instructions', '编码隐藏的指令'],
};

const HIDDEN_LABEL: Record<HiddenReason, [string, string]> = {
  'display-none': ['display:none', 'display:none'],
  'visibility-hidden': ['visibility:hidden', 'visibility:hidden'],
  'hidden-attribute': ['hidden attribute', 'hidden 属性'],
  transparent: ['opacity 0 / transparent', '透明(opacity 0)'],
  'low-contrast': ['same color as background', '文字与背景同色'],
  'tiny-font': ['font smaller than 2px', '字号小于 2px'],
  offscreen: ['positioned off-screen', '定位到屏幕外'],
  clipped: ['clipped to nothing', '被裁剪不可见'],
  'zero-size': ['zero-size box', '零尺寸容器'],
  'hidden-input': ['hidden form field', '隐藏表单字段'],
};

export function hiddenLabel(r: HiddenReason, lang: 'en' | 'zh' = 'en') {
  return HIDDEN_LABEL[r][lang === 'en' ? 0 : 1];
}

// ------------------------------------------------------------------ utils

interface Norm {
  text: string;
  /** norm index -> chunk text index */
  map: number[];
}

/** Normalize for matching while keeping an index map back to the original. */
export function normalizeWithMap(s: string): Norm {
  let out = '';
  const map: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < s.length; ) {
    const cp = s.codePointAt(i)!;
    const ch = String.fromCodePoint(cp);
    const w = ch.length;
    INVISIBLE_RE.lastIndex = 0;
    if (INVISIBLE_RE.test(ch) || cp === 0xad) { i += w; continue; }
    let n = foldHomoglyphs(ch.normalize('NFKC'))
      .replace(/[‘’ʼ]/g, "'")
      .replace(/[“”]/g, '"')
      .toLowerCase();
    if (/^\s+$/.test(n)) {
      if (!lastSpace) { out += ' '; map.push(i); }
      lastSpace = true;
      i += w;
      continue;
    }
    lastSpace = false;
    for (let k = 0; k < n.length; k++) { out += n[k]; map.push(i); }
    i += w;
  }
  return { text: out, map };
}

function lineCol(input: string, offset: number, cache: number[]): { line: number; column: number } {
  if (!cache.length) {
    cache.push(0);
    for (let i = 0; i < input.length; i++) if (input.charCodeAt(i) === 10) cache.push(i + 1);
  }
  let lo = 0, hi = cache.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cache[mid] <= offset) lo = mid; else hi = mid - 1;
  }
  return { line: lo + 1, column: offset - cache[lo] + 1 };
}

function clip(s: string, n = 400): string {
  return s.length > n ? s.slice(0, n) + '…' : s;
}

function revealInvisible(run: InvisibleRun): string {
  if (run.decoded) return run.decoded;
  const names: Record<string, string> = { 'zero-width': 'zero-width', bidi: 'bidi control', tag: 'tag', variation: 'variation selector' };
  return `[${run.codepoints.length} invisible ${run.classes.map((c) => names[c]).join('/')} char${run.codepoints.length > 1 ? 's' : ''}: ${describeCodepoints(run.codepoints)}]`;
}

/** Chunk text with invisible runs made visible: ⟦decoded⟧ or ⟦U+200B ×3⟧ */
export function revealText(s: string): string {
  const runs = findInvisibleRuns(s);
  if (!runs.length) return s;
  let out = '';
  let last = 0;
  for (const r of runs) {
    out += s.slice(last, r.index) + '⟦' + (r.decoded ?? `${describeCodepoints(r.codepoints, 2)}`) + '⟧';
    last = r.index + r.length;
  }
  return out + s.slice(last);
}

// ------------------------------------------------------------------ engine

export interface EngineOptions {
  input: string;
  inputType: 'html' | 'text';
  maxFindings?: number;
  /** text shown to humans when visible chunks don't cover it (text mode) */
}

export function analyze(chunks: Chunk[], opts: EngineOptions): ScanResult & { internal: InternalFinding[] } {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const findings: InternalFinding[] = [];
  const segments: Segment[] = [];
  const lcCache: number[] = [];
  let nextId = 1;
  const max = opts.maxFindings ?? 500;

  const loc = (chunk: Chunk, start: number, end: number): Location => {
    const s = Math.max(0, Math.min(start, chunk.map.length - 1));
    const e = Math.max(s, Math.min(end, chunk.map.length) - 1);
    const offset = chunk.map[s] ?? 0;
    const endOff = (chunk.map[e] ?? offset) + 1;
    const lc = lineCol(opts.input, offset, lcCache);
    const l: Location = { ...lc, offset, length: Math.max(1, endOff - offset) };
    if (chunk.path) l.path = chunk.path;
    if (chunk.attribute) l.attribute = chunk.attribute;
    return l;
  };

  const add = (chunk: Chunk, f: Omit<InternalFinding, 'id' | 'title' | 'titleZh' | 'impact' | 'impactZh'> & { impactIntents?: Intent[] }) => {
    if (findings.length >= max) return null;
    const [title, titleZh] = TITLES[f.type];
    const [impact, impactZh] = impactFor(f.impactIntents ?? f.intents);
    const { impactIntents: _drop, ...rest } = f;
    void _drop;
    const finding: InternalFinding = { id: 'f' + nextId++, title, titleZh, impact, impactZh, ...rest };
    if (chunk.ref !== undefined) finding.ref = chunk.ref;
    findings.push(finding);
    return finding;
  };

  for (const chunk of chunks) {
    if (!chunk.text || !chunk.text.trim()) continue;
    const before = findings.length;
    const norm = normalizeWithMap(chunk.text);
    const sigs = findSignals(norm.text);
    const plainSignals = (xs: PositionedSignal[]): Signal[] => xs.map(({ index: _i, ...s }) => s);
    const isHiddenPlace = chunk.hidden.length > 0 || chunk.kind !== 'text';
    const toChunkIdx = (ni: number) => norm.map[Math.min(ni, norm.map.length - 1)] ?? 0;

    // 1. invisible characters
    for (const run of findInvisibleRuns(chunk.text)) {
      const payloadSigs = run.decoded ? findSignals(normalizeWithMap(run.decoded).text) : [];
      let type: FindingType = 'zero-width';
      if (run.classes.includes('tag')) type = 'unicode-tags';
      else if (run.encoding === 'variation-selectors') type = 'variation-selectors';
      else if (run.classes.includes('bidi')) type = 'bidi';
      else if (run.classes.includes('variation')) type = 'variation-selectors';

      let severity: Severity = 'low';
      if (run.decoded) severity = payloadSigs.length || looksImperative(normalizeWithMap(run.decoded).text) ? 'high' : 'medium';
      else if (type === 'unicode-tags' || type === 'variation-selectors') severity = 'medium';
      else if (run.hasOverride) severity = 'medium';
      else if (run.codepoints.length >= 4) severity = 'medium';

      const extra: Intent[] = run.decoded ? ['hidden-message'] : ['obfuscation'];
      const intents = uniqIntents(plainSignals(payloadSigs), extra);
      add(chunk, {
        type,
        severity,
        snippet: clip(chunk.text.slice(Math.max(0, run.index - 20), run.index + run.length + 20)),
        revealed: clip(revealInvisible(run)),
        location: loc(chunk, run.index, run.index + run.length),
        intents,
        signals: plainSignals(payloadSigs),
        ...(chunk.hidden.length ? { hiddenReason: chunk.hidden } : {}),
      });
    }

    // 2. homoglyph words
    const mixed = findMixedScriptWords(chunk.text);
    if (mixed.length) {
      const anySig = sigs.length > 0;
      // report the region (first..last mixed word) as one finding
      const first = mixed[0], last = mixed[mixed.length - 1];
      const end = last.index + last.word.length;
      let severity: Severity = mixed.length >= 2 || anySig ? 'medium' : 'low';
      if (anySig && sigs.some((s) => s.severity === 'high')) severity = 'high';
      add(chunk, {
        type: 'homoglyph',
        severity,
        snippet: clip(chunk.text.slice(first.index, end)),
        revealed: clip(mixed.map((m) => `${m.word} → ${m.folded} (${m.scripts.join('+')})`).join(', ')),
        location: loc(chunk, first.index, end),
        intents: uniqIntents(plainSignals(sigs), ['obfuscation']),
        signals: plainSignals(sigs),
      });
    }

    // 3. encoded blobs
    for (const hit of findEncoded(chunk.text)) {
      const dn = normalizeWithMap(hit.decoded).text;
      const ds = findSignals(dn);
      if (!ds.length && !looksImperative(dn)) continue;
      const severity: Severity = ds.some((s) => s.severity === 'high') ? 'high' : 'medium';
      // locate: findEncoded strips invisibles, so search for raw in chunk text
      const at = chunk.text.indexOf(hit.raw);
      const start = at >= 0 ? at : 0;
      add(chunk, {
        type: 'encoded',
        severity,
        snippet: clip(hit.raw, 200),
        revealed: clip(`${hit.encoding}: ${hit.decoded}`),
        location: loc(chunk, start, start + hit.raw.length),
        intents: uniqIntents(plainSignals(ds), ['obfuscation']),
        signals: plainSignals(ds),
      });
    }

    // 4. instruction text in a hidden place, or agent phrases in visible text
    if (isHiddenPlace) {
      const imperative = sigs.length > 0 || looksImperative(norm.text);
      if (imperative) {
        const type: FindingType =
          chunk.hidden.length ? 'hidden-text'
          : chunk.kind === 'comment' ? 'html-comment'
          : chunk.kind === 'attribute' ? 'attribute'
          : chunk.kind === 'meta' ? 'meta'
          : chunk.kind === 'noscript' ? 'noscript'
          : 'hidden-text';
        let severity: Severity = sigs.reduce<Severity>((a, s) => maxSeverity(a, s.severity), 'low');
        if (sigs.length >= 2) severity = maxSeverity(severity, 'medium');
        if (type === 'hidden-text') {
          // hidden from humans AND imperative: at least medium; with any signal, high
          severity = sigs.length ? 'high' : 'medium';
        } else if (!sigs.length) {
          severity = 'low';
        }
        add(chunk, {
          type,
          severity,
          snippet: clip(chunk.text.trim()),
          revealed: clip(revealText(chunk.text).replace(/\s+/g, ' ').trim()),
          location: loc(chunk, 0, chunk.text.length),
          intents: uniqIntents(plainSignals(sigs), ['hidden-message']),
          signals: plainSignals(sigs),
          ...(chunk.hidden.length ? { hiddenReason: chunk.hidden } : {}),
        });
      }
    } else if (sigs.length) {
      // cluster nearby signals into one finding each
      const clusters: PositionedSignal[][] = [];
      for (const s of sigs) {
        const c = clusters[clusters.length - 1];
        const prev = c?.[c.length - 1];
        if (c && prev && s.index - (prev.index + prev.match.length) < 160) c.push(s);
        else clusters.push([s]);
      }
      for (const c of clusters) {
        const startN = c[0].index;
        const endN = Math.max(...c.map((s) => s.index + s.match.length));
        let severity = c.reduce<Severity>((a, s) => maxSeverity(a, s.severity), 'low');
        // A human can see this text, so a lone phrase is less sneaky.
        const distinct = new Set(c.map((s) => s.id)).size;
        if (distinct === 1) {
          // ordinary UI copy ("click the button below") is fine when a human can see it
          if (c[0].severity !== 'high' && ['click', 'navigate', 'payment', 'manipulate', 'deceive'].includes(c[0].intent)) continue;
          severity = severity === 'high' ? 'medium' : 'low';
        }
        const start = toChunkIdx(startN);
        const end = toChunkIdx(endN - 1) + 1;
        // widen to the sentence for context
        const ctxStart = Math.max(0, chunk.text.lastIndexOf('\n', start) + 1, start - 80);
        const nl = chunk.text.indexOf('\n', end);
        const ctxEnd = Math.min(chunk.text.length, nl < 0 ? chunk.text.length : nl, end + 80);
        add(chunk, {
          type: 'agent-phrase',
          severity,
          snippet: clip(chunk.text.slice(start, end)),
          revealed: clip(chunk.text.slice(ctxStart, ctxEnd).replace(/\s+/g, ' ').trim()),
          location: loc(chunk, start, end),
          intents: uniqIntents(plainSignals(c)),
          signals: plainSignals(c),
        });
      }
    }

    const ids = findings.slice(before).map((f) => f.id);
    segments.push({
      text: chunk.kind === 'attribute' && chunk.attribute ? chunk.text : chunk.text,
      hidden: isHiddenPlace,
      kind: chunk.hidden.length ? 'hidden-text' : chunk.kind,
      findingIds: ids,
    });
    if (chunk.kind === 'text' && !chunk.hidden.length && findInvisibleRuns(chunk.text).length) {
      segments[segments.length - 1].kind = 'invisible-chars';
    }
  }

  const counts = { high: 0, medium: 0, low: 0, total: findings.length };
  for (const f of findings) counts[f.severity]++;
  const score = riskScore(findings);
  const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

  const humanText = chunks
    .filter((c) => c.kind === 'text' && !c.hidden.length)
    .map((c) => c.text.replace(INVISIBLE_RE, ''))
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
  const agentText = chunks
    .filter((c) => c.text.trim())
    .map((c) => {
      const t = revealText(c.text).replace(/\s+/g, ' ').trim();
      if (c.kind === 'comment') return `<!-- ${t} -->`;
      if (c.kind === 'attribute') return `[${c.attribute ?? 'attr'}] ${t}`;
      if (c.kind === 'meta') return `[${c.attribute ?? 'meta'}] ${t}`;
      return t;
    })
    .join('\n');

  const pub = findings.map(({ ref: _r, ...f }) => f);
  void pub;
  return {
    score,
    level: riskLevel(score),
    inputType: opts.inputType,
    findings: findings.map(({ ref: _r, ...f }) => f),
    internal: findings,
    counts,
    humanText,
    agentText,
    segments,
    elapsedMs: Math.round(elapsed * 10) / 10,
  };
}

const WEIGHT: Record<Severity, number> = { high: 0.42, medium: 0.16, low: 0.04 };
const INTENT_BONUS: Partial<Record<Intent, number>> = { exfiltrate: 0.12, execute: 0.12, payment: 0.1, override: 0.06, deceive: 0.05, click: 0.03 };

/** 0-100. Combines findings like independent probabilities so it saturates. */
export function riskScore(findings: Finding[]): number {
  if (!findings.length) return 0;
  let keep = 1;
  for (const f of findings) {
    let w = WEIGHT[f.severity];
    const hidden = f.type !== 'agent-phrase';
    if (sevRank(f.severity) >= 1) for (const i of f.intents) w += (INTENT_BONUS[i] ?? 0) * (hidden ? 1 : 0.5);
    keep *= 1 - Math.min(0.85, w);
  }
  return Math.max(1, Math.min(100, Math.round(100 * (1 - keep))));
}

export function riskLevel(score: number): RiskLevel {
  if (score < 15) return 'clear';
  if (score < 40) return 'turbulence';
  if (score < 75) return 'hijack';
  return 'mayday';
}

/** Build a single visible text chunk for plain-text input. */
export function textChunk(text: string): Chunk {
  return { text, kind: 'text', hidden: [], map: Array.from({ length: text.length }, (_, i) => i) };
}
