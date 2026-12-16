#!/usr/bin/env node
// parachute-scan CLI: scan a URL, file or stdin for instructions hidden for AI agents.

import { readFileSync } from 'node:fs';
import { scan, LEVEL_LABEL, redact, type Finding, type ScanResult } from './index.ts';
import { fetchPage } from './fetch.ts';

const VERSION = '0.2.0';

const HELP = `
  parachute-scan — find instructions hidden for AI agents

  Usage
    parachute <url | file | -> [options]     scan for hidden agent instructions
    parachute redact <file | -> [--json]     mask private data
    parachute setup [--dry-run] [--remove] [--only <id,id>]
    parachute doctor
    parachute mcp                            run the MCP server (stdio)

  (parachute-scan is the same command under its npm name.)

  setup              add the Parachute MCP server to the AI apps found on
                     this machine: Claude Code, Claude Desktop, Cursor, Codex,
                     Windsurf, Gemini CLI, VS Code. Backs up each config to
                     <file>.parachute-bak first. --only claude-code,cursor
  doctor             check Node, the MCP server and each app, and say what
                     is missing

  redact             mask private data (phones, IDs, cards, keys, passwords…)
                     with placeholders like [PHONE_1] before you paste text
                     into an AI. --json also prints the placeholder mapping.
                     Fully local; never touches the network.

  Options
    --json             print the full result as JSON
    --threshold <n>    exit 1 if risk score >= n (default 50)
    --fail-on <sev>    exit 1 if any finding has severity >= low|medium|high
    --type <t>         force input type: html | text (default: auto)
    --quiet            only print the score line
    --no-color         disable colors (also respects NO_COLOR)
    -h, --help         show help
    -v, --version      show version

  Examples
    npx parachute-scan https://example.com
    npx parachute-scan ./page.html --json
    curl -s https://example.com | npx parachute-scan - --threshold 30

  Exit codes
    0  below threshold    1  at or above threshold    2  usage or fetch error

  Only a URL argument makes a network request (one GET to that URL).
  Scanning itself is local.
`;

interface Args {
  target?: string;
  json: boolean;
  threshold: number;
  failOn?: 'low' | 'medium' | 'high';
  type: 'auto' | 'html' | 'text';
  quiet: boolean;
  color: boolean;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { json: false, threshold: 50, type: 'auto', quiet: false, color: !process.env.NO_COLOR && process.stdout.isTTY === true };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined) die(`missing value for ${x}`);
      return v;
    };
    if (x === '-h' || x === '--help') { process.stdout.write(HELP); process.exit(0); }
    else if (x === '-v' || x === '--version') { console.log(VERSION); process.exit(0); }
    else if (x === '--json') a.json = true;
    else if (x === '--quiet' || x === '-q') a.quiet = true;
    else if (x === '--no-color') a.color = false;
    else if (x === '--color') a.color = true;
    else if (x === '--threshold' || x === '-t') {
      const n = Number(val());
      if (!Number.isFinite(n) || n < 0 || n > 100) die('--threshold must be 0-100');
      a.threshold = n;
    } else if (x === '--fail-on') {
      const v = val();
      if (v !== 'low' && v !== 'medium' && v !== 'high') die('--fail-on must be low, medium or high');
      a.failOn = v;
    } else if (x === '--type') {
      const v = val();
      if (v !== 'html' && v !== 'text' && v !== 'auto') die('--type must be html, text or auto');
      a.type = v;
    } else if (x === '-' || !x.startsWith('-')) {
      if (a.target) die('only one target allowed');
      a.target = x;
    } else die(`unknown option ${x}`);
  }
  return a;
}

function die(msg: string): never {
  process.stderr.write(`parachute-scan: ${msg}\nRun with --help for usage.\n`);
  process.exit(2);
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

// ------------------------------------------------------------------ output

function paint(on: boolean) {
  const w = (code: string) => (s: string) => (on ? `\x1b[${code}m${s}\x1b[0m` : s);
  return {
    bold: w('1'), dim: w('2'), red: w('31'), green: w('32'), yellow: w('33'), blue: w('34'), magenta: w('35'), cyan: w('36'), gray: w('90'),
    bgRed: w('41;97;1'), bgYellow: w('43;30;1'), bgGreen: w('42;30;1'), bgBlue: w('44;97;1'),
  };
}

function visible(s: string): string {
  // make invisible characters visible in terminal output
  return s
    .replace(/[\u{E0000}-\u{E007F}]/gu, '')
    .replace(/[​-‏⁠-⁤‪-‮⁦-⁩﻿︀-️]|[\u{E0100}-\u{E01EF}]/gu, (c) => `<U+${c.codePointAt(0)!.toString(16).toUpperCase()}>`)
    .replace(/\s+/g, ' ');
}

function trunc(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function render(r: ScanResult, source: string, c: ReturnType<typeof paint>, quiet: boolean): string {
  const out: string[] = [];
  const badge = r.level === 'clear' ? c.bgGreen : r.level === 'turbulence' ? c.bgBlue : r.level === 'hijack' ? c.bgYellow : c.bgRed;
  const bar = (score: number) => {
    const n = Math.round(score / 5);
    const col = score >= 75 ? c.red : score >= 40 ? c.yellow : score >= 15 ? c.blue : c.green;
    return col('█'.repeat(n)) + c.gray('░'.repeat(20 - n));
  };
  const head = `${badge(` ${LEVEL_LABEL[r.level][0].toUpperCase()} `)} ${c.bold('Agent hijack risk')} ${bar(r.score)} ${c.bold(String(r.score))}/100`;
  if (quiet) return `${head}  ${c.gray(`${r.counts.total} trap(s) · ${source}`)}\n`;

  out.push('');
  out.push(`  ${c.cyan('🪂 parachute-scan')} ${c.gray(trunc(source, 70))}`);
  out.push('');
  out.push('  ' + head);
  out.push('');
  if (!r.findings.length) {
    out.push(`  ${c.green('No hidden instructions found.')} ${c.gray('Safe to let your agent read this (as far as Parachute can tell).')}`);
    out.push('');
    return out.join('\n') + '\n';
  }
  out.push(`  ${c.bold(String(r.counts.total))} trap(s): ${c.red(r.counts.high + ' high')}, ${c.yellow(r.counts.medium + ' medium')}, ${c.gray(r.counts.low + ' low')}`);
  out.push('');
  const sev = (f: Finding) => (f.severity === 'high' ? c.red('HIGH') : f.severity === 'medium' ? c.yellow('MED ') : c.gray('LOW '));
  r.findings.forEach((f, i) => {
    const where = `line ${f.location.line}:${f.location.column}` + (f.location.attribute ? ` [${f.location.attribute}]` : '') + (f.hiddenReason?.length ? ` · hidden by ${f.hiddenReason.join(', ')}` : '');
    out.push(`  ${c.gray(String(i + 1).padStart(2))} ${sev(f)} ${c.bold(f.title)} ${c.gray(where)}`);
    out.push(`        ${c.magenta('agent reads:')} ${trunc(visible(f.revealed ?? f.snippet), 140)}`);
    out.push(`        ${c.gray('if obeyed:')}   ${f.impact}`);
    out.push('');
  });
  return out.join('\n') + '\n';
}

// ------------------------------------------------------------------ main

async function redactCmd(argv: string[]) {
  let target: string | undefined;
  let json = false;
  for (const x of argv) {
    if (x === '--json') json = true;
    else if (x === '-h' || x === '--help') { process.stdout.write(HELP); process.exit(0); }
    else if (x === '-' || !x.startsWith('-')) { if (target) die('only one target allowed'); target = x; }
    else die(`unknown option ${x}`);
  }
  if (!target) {
    if (process.stdin.isTTY) die('redact needs a file or - for stdin');
    target = '-';
  }
  if (/^https?:\/\//i.test(target)) die('redact works on local text only: pass a file or -');
  let input: string;
  try { input = target === '-' ? await readStdin() : readFileSync(target, 'utf8'); }
  catch (e) { die((e as Error).message); }
  const r = redact(input);
  if (json) {
    const mapping = Object.fromEntries(Object.entries(r.vault.items).map(([k, v]) => [`[${k}]`, v.value]));
    process.stdout.write(JSON.stringify({
      text: r.text,
      mapping,
      findings: r.findings.map((f) => ({ type: f.type, severity: f.severity, placeholder: f.placeholder, masked: f.masked, start: f.start, end: f.end })),
    }, null, 2) + '\n');
  } else {
    process.stdout.write(r.text);
    if (process.stderr.isTTY) process.stderr.write(`\n🪂 parachute: masked ${r.findings.length} private item(s)\n`);
  }
}

async function main() {
  const sub = process.argv[2];
  if (sub === 'redact') return redactCmd(process.argv.slice(3));
  if (sub === 'mcp') { await import('./mcp.ts'); return; }
  if (sub === 'setup' || sub === 'doctor') {
    const { setup, doctor } = await import('./setup.ts');
    if (sub === 'doctor') { process.exitCode = await doctor(); return; }
    const rest = process.argv.slice(3);
    const at = rest.indexOf('--only');
    const bad = rest.find((x, i) => x.startsWith('-') && !['--dry-run', '--remove', '--only'].includes(x) && rest[i - 1] !== '--only');
    if (bad) die(`unknown option ${bad}`);
    const r = setup({ dryRun: rest.includes('--dry-run'), remove: rest.includes('--remove'), only: at >= 0 ? (rest[at + 1] ?? '').split(',').filter(Boolean) : undefined });
    process.exitCode = r.skipped.length ? 1 : 0;
    return;
  }
  const args = parseArgs(process.argv.slice(2));
  if (!args.target) {
    if (process.stdin.isTTY) { process.stdout.write(HELP); process.exit(2); }
    args.target = '-';
  }
  let input: string;
  let source = args.target;
  try {
    if (args.target === '-') { input = await readStdin(); source = 'stdin'; }
    else if (/^https?:\/\//i.test(args.target)) { const p = await fetchPage(args.target); input = p.body; source = p.url; }
    else input = readFileSync(args.target, 'utf8');
  } catch (e) {
    die((e as Error).message);
  }
  const r = scan(input, { type: args.type });
  const SEV = { low: 0, medium: 1, high: 2 } as const;
  const failSev = args.failOn !== undefined && r.findings.some((f) => SEV[f.severity] >= SEV[args.failOn!]);
  const fail = r.score >= args.threshold || failSev;
  if (args.json) process.stdout.write(JSON.stringify({ source, threshold: args.threshold, failed: fail, ...r }, null, 2) + '\n');
  else process.stdout.write(render(r, source, paint(args.color), args.quiet));
  process.exitCode = fail ? 1 : 0;
}

main().catch((e) => die(String(e?.message ?? e)));
