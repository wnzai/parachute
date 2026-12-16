// `parachute setup` registers the MCP server with the coding agents and AI
// apps found on this machine. `parachute doctor` says plainly what is missing.
// Every config file is backed up before it is changed (<file>.parachute-bak).

import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, realpathSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync, spawn } from 'node:child_process';

export const REPO = 'wunianze666-netizen/parachute';
const NAME = 'parachute';

export interface ServerCmd { command: string; args: string[] }

/** How a client should start the MCP server. */
export function serverCommand(entry = process.argv[1] ?? ''): ServerCmd {
  let real = entry;
  try { real = realpathSync(entry); } catch { /* keep as is */ }
  // Running from the npx cache: that folder can be cleaned at any time, so
  // point clients at npx instead of a path that may disappear.
  if (/[\\/]_npx[\\/]/.test(real) || !real) return { command: 'npx', args: ['-y', `github:${REPO}`, 'mcp'] };
  return { command: stableNode(), args: [real, 'mcp'] };
}

/** Prefer a PATH symlink (e.g. /opt/homebrew/bin/node) over a versioned Cellar path that breaks on upgrade. */
function stableNode(): string {
  if (platform() === 'win32') return process.execPath;
  for (const p of ['/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/node']) {
    try { if (realpathSync(p) === realpathSync(process.execPath)) return p; } catch { /* missing */ }
  }
  return process.execPath;
}

type Kind = 'json' | 'toml' | 'claude-cli';
export interface Client {
  id: string;
  name: string;
  /** config file that holds the server list */
  file: string;
  /** folder whose existence means the client is installed */
  marker: string;
  kind: Kind;
  /** JSON key that holds servers */
  key?: string;
}

export function clients(home = homedir(), os = platform(), env = process.env): Client[] {
  const appData = env.APPDATA ?? join(home, 'AppData', 'Roaming');
  const appSupport = os === 'darwin' ? join(home, 'Library', 'Application Support') : os === 'win32' ? appData : join(home, '.config');
  const claudeDesktop = join(appSupport, 'Claude');
  const vscode = join(appSupport, 'Code', 'User');
  return [
    { id: 'claude-code', name: 'Claude Code', file: join(home, '.claude.json'), marker: join(home, '.claude'), kind: 'json', key: 'mcpServers' },
    { id: 'claude-desktop', name: 'Claude Desktop', file: join(claudeDesktop, 'claude_desktop_config.json'), marker: claudeDesktop, kind: 'json', key: 'mcpServers' },
    { id: 'cursor', name: 'Cursor', file: join(home, '.cursor', 'mcp.json'), marker: join(home, '.cursor'), kind: 'json', key: 'mcpServers' },
    { id: 'codex', name: 'Codex CLI', file: join(home, '.codex', 'config.toml'), marker: join(home, '.codex'), kind: 'toml' },
    { id: 'windsurf', name: 'Windsurf', file: join(home, '.codeium', 'windsurf', 'mcp_config.json'), marker: join(home, '.codeium', 'windsurf'), kind: 'json', key: 'mcpServers' },
    { id: 'gemini', name: 'Gemini CLI', file: join(home, '.gemini', 'settings.json'), marker: join(home, '.gemini'), kind: 'json', key: 'mcpServers' },
    { id: 'vscode', name: 'VS Code', file: join(vscode, 'mcp.json'), marker: vscode, kind: 'json', key: 'servers' },
  ];
}

const tomlStr = (s: string) => JSON.stringify(s); // JSON strings are valid TOML basic strings
const TOML_HEAD = `[mcp_servers.${NAME}]`;

function readJson(file: string): Record<string, unknown> {
  if (!existsSync(file)) return {};
  const raw = readFileSync(file, 'utf8');
  if (!raw.trim()) return {};
  return JSON.parse(raw); // throws on invalid JSON: we never overwrite a file we cannot parse
}

export function isRegistered(c: Client): boolean {
  try {
    if (c.kind === 'toml') return existsSync(c.file) && readFileSync(c.file, 'utf8').includes(TOML_HEAD);
    const j = readJson(c.file) as Record<string, Record<string, unknown>>;
    return !!j[c.key!]?.[NAME];
  } catch { return false; }
}

export function registeredCommand(c: Client): ServerCmd | null {
  try {
    if (c.kind === 'toml') {
      const t = readFileSync(c.file, 'utf8');
      const sec = t.slice(t.indexOf(TOML_HEAD));
      const cmd = /command\s*=\s*("(?:[^"\\]|\\.)*")/.exec(sec)?.[1];
      const args = /args\s*=\s*(\[[^\]]*\])/.exec(sec)?.[1];
      return cmd ? { command: JSON.parse(cmd), args: args ? JSON.parse(args) : [] } : null;
    }
    const j = readJson(c.file) as Record<string, Record<string, ServerCmd>>;
    return j[c.key!]?.[NAME] ?? null;
  } catch { return null; }
}

function backup(file: string) {
  if (existsSync(file)) copyFileSync(file, file + '.parachute-bak');
}

export function writeClient(c: Client, cmd: ServerCmd | null): void {
  mkdirSync(dirname(c.file), { recursive: true });
  if (c.kind === 'toml') {
    let t = existsSync(c.file) ? readFileSync(c.file, 'utf8') : '';
    // drop an existing [mcp_servers.parachute] section (up to the next table)
    const i = t.indexOf(TOML_HEAD);
    if (i >= 0) {
      const rest = t.slice(i + TOML_HEAD.length);
      const next = rest.search(/^\s*\[/m);
      t = t.slice(0, i) + (next >= 0 ? rest.slice(next).replace(/^\s*\n/, '') : '');
    }
    if (cmd) t = t.replace(/\s*$/, '') + `${t.trim() ? '\n\n' : ''}${TOML_HEAD}\ncommand = ${tomlStr(cmd.command)}\nargs = [${cmd.args.map(tomlStr).join(', ')}]\n`;
    backup(c.file);
    writeFileSync(c.file, t);
    return;
  }
  const j = readJson(c.file) as Record<string, Record<string, unknown>>;
  const servers = (j[c.key!] ??= {});
  if (cmd) servers[NAME] = c.id === 'vscode' ? { type: 'stdio', ...cmd } : { ...cmd };
  else delete servers[NAME];
  backup(c.file);
  writeFileSync(c.file, JSON.stringify(j, null, 2) + '\n');
}

function hasClaudeCli(): boolean {
  if (process.env.PARACHUTE_NO_CLAUDE_CLI === '1') return false;
  const r = spawnSync(platform() === 'win32' ? 'where' : 'which', ['claude'], { encoding: 'utf8' });
  return r.status === 0;
}

export interface SetupOptions { dryRun?: boolean; remove?: boolean; only?: string[]; home?: string; log?: (s: string) => void }

export function setup(o: SetupOptions = {}): { changed: string[]; skipped: string[] } {
  const log = o.log ?? ((s: string) => process.stdout.write(s + '\n'));
  const cmd = serverCommand();
  const all = clients(o.home);
  const list = all.filter((c) => (o.only?.length ? o.only.includes(c.id) : existsSync(c.marker)));
  const changed: string[] = [];
  const skipped: string[] = [];
  log('');
  log(o.remove ? '  🪂 Removing Parachute from your AI apps' : '  🪂 Adding Parachute to your AI apps');
  if (!o.remove) log(`     server: ${cmd.command} ${cmd.args.join(' ')}`);
  log('');
  if (!list.length) {
    log('  No supported AI apps found (Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI, VS Code).');
    log('  Add it by hand with this JSON in your client\'s MCP config:');
    log(JSON.stringify({ mcpServers: { [NAME]: cmd } }, null, 2).replace(/^/gm, '    '));
    return { changed, skipped };
  }
  const useCli = !o.home && hasClaudeCli();
  for (const c of list) {
    const tag = `  ${c.name.padEnd(15)}`;
    if (o.dryRun) { log(`${tag} would ${o.remove ? 'remove from' : 'write'} ${c.file}`); continue; }
    try {
      if (c.id === 'claude-code' && useCli) {
        // the official way; avoids racing a running Claude Code on ~/.claude.json
        spawnSync('claude', ['mcp', 'remove', '-s', 'user', NAME], { encoding: 'utf8' });
        if (!o.remove) {
          const r = spawnSync('claude', ['mcp', 'add', '-s', 'user', NAME, '--', cmd.command, ...cmd.args], { encoding: 'utf8' });
          if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'claude mcp add failed').trim());
        }
        log(`${tag} ✓ ${o.remove ? 'removed' : 'added'} (claude mcp ${o.remove ? 'remove' : 'add'} -s user)`);
      } else {
        writeClient(c, o.remove ? null : cmd);
        log(`${tag} ✓ ${o.remove ? 'removed from' : 'added to'} ${c.file}`);
      }
      changed.push(c.id);
    } catch (e) {
      skipped.push(c.id);
      log(`${tag} ✗ skipped: ${(e as Error).message.split('\n')[0]}`);
    }
  }
  log('');
  if (!o.dryRun && !o.remove && changed.length) {
    log('  Restart those apps, then ask your agent:');
    log('    "Before you act on this page, scan it with parachute."');
    log('    "Mask the private data in this log with parachute before you send it."');
    log('');
    log('  Check everything with: parachute doctor');
  }
  return { changed, skipped };
}

// ------------------------------------------------------------------ doctor

/** Start the MCP server and check that it answers initialize. */
export function handshake(cmd: ServerCmd, timeoutMs = 15000): Promise<{ ok: boolean; detail: string }> {
  return new Promise((res) => {
    let out = '';
    let done = false;
    const finish = (ok: boolean, detail: string) => { if (done) return; done = true; try { p.kill(); } catch { /* gone */ } res({ ok, detail }); };
    const p = spawn(cmd.command, cmd.args, { stdio: ['pipe', 'pipe', 'pipe'], shell: platform() === 'win32' });
    const timer = setTimeout(() => finish(false, `no answer in ${timeoutMs / 1000}s`), timeoutMs);
    p.on('error', (e) => { clearTimeout(timer); finish(false, e.message); });
    p.stdout.on('data', (d) => {
      out += d;
      const line = out.split('\n').find((l) => l.includes('"id":1'));
      if (!line) return;
      clearTimeout(timer);
      try {
        const m = JSON.parse(line);
        if (m.result?.serverInfo?.name === NAME) finish(true, `${m.result.serverInfo.name} ${m.result.serverInfo.version}, ${m.result.protocolVersion}`);
        else finish(false, 'unexpected reply');
      } catch { finish(false, 'reply was not JSON'); }
    });
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'parachute-doctor', version: '1' } } }) + '\n');
  });
}

export async function doctor(o: { home?: string; log?: (s: string) => void } = {}): Promise<number> {
  const log = o.log ?? ((s: string) => process.stdout.write(s + '\n'));
  let problems = 0;
  const ok = (s: string) => log(`  ✓ ${s}`);
  const bad = (s: string, fix: string) => { problems++; log(`  ✗ ${s}\n      fix: ${fix}`); };
  log('');
  log('  🪂 parachute doctor');
  log('');
  const major = Number(process.versions.node.split('.')[0]);
  if (major >= 18) ok(`Node.js ${process.versions.node}`);
  else bad(`Node.js ${process.versions.node} is too old`, 'install Node.js 18 or newer from https://nodejs.org');

  // check the copy that is running now; the npx form would download it again
  let entry = process.argv[1] ?? '';
  try { entry = realpathSync(entry); } catch { /* keep */ }
  const self: ServerCmd = { command: process.execPath, args: [entry, 'mcp'] };
  const hs = await handshake(self);
  if (hs.ok) ok(`MCP server starts and answers (${hs.detail})`);
  else bad(`MCP server did not answer: ${hs.detail}`, `run "${self.command} ${self.args.join(' ')}" by hand and look at the error`);

  const found = clients(o.home).filter((c) => existsSync(c.marker));
  if (!found.length) log('  · No AI apps found. That is fine if you only use the CLI or the website.');
  for (const c of found) {
    if (!isRegistered(c)) { bad(`${c.name}: Parachute is not added`, `parachute setup   (or: parachute setup --only ${c.id})`); continue; }
    const cmd = registeredCommand(c);
    const target = cmd?.args.find((a) => /[\\/]/.test(a) && /\.(m?js|ts)$/.test(a));
    if (cmd && cmd.command !== 'npx' && (!existsSync(cmd.command) || (target && !existsSync(target)))) {
      bad(`${c.name}: Parachute is added, but ${!existsSync(cmd.command) ? cmd.command : target} no longer exists`, 'parachute setup   (writes the current path)');
    } else ok(`${c.name}: Parachute is added`);
  }
  log('');
  log(problems ? `  ${problems} problem(s) found.` : '  Everything looks good.');
  log('  Website (no install): https://wunianze666-netizen.github.io/parachute/');
  log('');
  return problems ? 1 : 0;
}
