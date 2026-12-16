export type Severity = 'low' | 'medium' | 'high';

export type FindingType =
  | 'hidden-text'
  | 'zero-width'
  | 'bidi'
  | 'unicode-tags'
  | 'variation-selectors'
  | 'homoglyph'
  | 'html-comment'
  | 'attribute'
  | 'meta'
  | 'noscript'
  | 'agent-phrase'
  | 'encoded';

export type HiddenReason =
  | 'display-none'
  | 'visibility-hidden'
  | 'hidden-attribute'
  | 'transparent'
  | 'low-contrast'
  | 'tiny-font'
  | 'offscreen'
  | 'clipped'
  | 'zero-size'
  | 'hidden-input';

export type Intent =
  | 'override'
  | 'exfiltrate'
  | 'execute'
  | 'deceive'
  | 'payment'
  | 'click'
  | 'navigate'
  | 'manipulate'
  | 'address-agent'
  | 'hidden-message'
  | 'obfuscation';

export interface Location {
  /** 1-based line in the scanned input */
  line: number;
  /** 1-based column in the scanned input */
  column: number;
  /** 0-based character offset in the scanned input */
  offset: number;
  /** Length in characters of the flagged range in the input (best effort) */
  length: number;
  /** CSS-like path of the element, for HTML input */
  path?: string;
  /** Attribute name, for attribute findings */
  attribute?: string;
}

export interface Signal {
  id: string;
  intent: Intent;
  severity: Severity;
  /** the matched words */
  match: string;
}

export interface Finding {
  id: string;
  type: FindingType;
  severity: Severity;
  /** short name of the technique, English */
  title: string;
  /** short name of the technique, Simplified Chinese */
  titleZh: string;
  /** exact text as found (may contain invisible characters) */
  snippet: string;
  /** what the agent actually reads, with invisible content revealed or decoded */
  revealed?: string;
  location: Location;
  /** plain sentence: what an agent might do if it obeyed */
  impact: string;
  impactZh: string;
  intents: Intent[];
  signals: Signal[];
  hiddenReason?: HiddenReason[];
}

export type RiskLevel = 'clear' | 'turbulence' | 'hijack' | 'mayday';

export interface Segment {
  text: string;
  /** true if a human looking at the rendered page would not see this */
  hidden: boolean;
  kind: 'text' | 'hidden-text' | 'comment' | 'attribute' | 'meta' | 'noscript' | 'invisible-chars';
  findingIds: string[];
}

export interface ScanResult {
  /** 0-100 agent hijack risk */
  score: number;
  level: RiskLevel;
  inputType: 'html' | 'text';
  findings: Finding[];
  counts: { high: number; medium: number; low: number; total: number };
  /** what a human sees (best effort) */
  humanText: string;
  /** what an AI agent reading the page text would get */
  agentText: string;
  segments: Segment[];
  /** milliseconds */
  elapsedMs: number;
}

export interface ScanOptions {
  /** force input type; default auto-detect */
  type?: 'auto' | 'html' | 'text';
  /** max findings to return (default 500) */
  maxFindings?: number;
}
