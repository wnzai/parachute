import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clients, setup, isRegistered, registeredCommand, writeClient, serverCommand, handshake } from '../src/setup.ts';
import { fileURLToPath } from 'node:url';

const home = () => mkdtempSync(join(tmpdir(), 'pc-home-'));
const quiet = () => {};

test('setup: finds only installed clients and writes JSON and TOML', () => {
  const h = home();
  mkdirSync(join(h, '.cursor'));
  mkdirSync(join(h, '.codex'));
  writeFileSync(join(h, '.codex', 'config.toml'), 'model = "x"\n\n[mcp_servers.other]\ncommand = "foo"\n');
  writeFileSync(join(h, '.cursor', 'mcp.json'), JSON.stringify({ mcpServers: { other: { command: 'a', args: [] } } }));
  const r = setup({ home: h, log: quiet });
  assert.deepEqual(r.changed.sort(), ['codex', 'cursor']);
  const cur = JSON.parse(readFileSync(join(h, '.cursor', 'mcp.json'), 'utf8'));
  assert.ok(cur.mcpServers.other, 'keeps other servers');
  assert.deepEqual(cur.mcpServers.parachute.args.at(-1), 'mcp');
  const toml = readFileSync(join(h, '.codex', 'config.toml'), 'utf8');
  assert.match(toml, /\[mcp_servers\.other\]/);
  assert.match(toml, /\[mcp_servers\.parachute\]\ncommand = ".+"\nargs = \[.+"mcp"\]/);
  assert.ok(existsSync(join(h, '.codex', 'config.toml.parachute-bak')));
  const codex = clients(h).find((c) => c.id === 'codex')!;
  assert.equal(registeredCommand(codex)!.args.at(-1), 'mcp');
});

test('setup: running twice does not duplicate, --remove takes it out', () => {
  const h = home();
  mkdirSync(join(h, '.codex'));
  setup({ home: h, log: quiet });
  setup({ home: h, log: quiet });
  const toml = readFileSync(join(h, '.codex', 'config.toml'), 'utf8');
  assert.equal(toml.match(/\[mcp_servers\.parachute\]/g)!.length, 1);
  setup({ home: h, remove: true, log: quiet });
  const codex = clients(h).find((c) => c.id === 'codex')!;
  assert.equal(isRegistered(codex), false);
});

test('setup: never overwrites a config it cannot parse', () => {
  const h = home();
  mkdirSync(join(h, '.cursor'));
  writeFileSync(join(h, '.cursor', 'mcp.json'), '{ broken');
  const r = setup({ home: h, log: quiet });
  assert.deepEqual(r.skipped, ['cursor']);
  assert.equal(readFileSync(join(h, '.cursor', 'mcp.json'), 'utf8'), '{ broken');
});

test('setup: VS Code uses "servers" with type stdio', () => {
  const h = home();
  const vs = clients(h).find((c) => c.id === 'vscode')!;
  writeClient(vs, { command: 'node', args: ['x.js', 'mcp'] });
  assert.deepEqual(JSON.parse(readFileSync(vs.file, 'utf8')).servers.parachute, { type: 'stdio', command: 'node', args: ['x.js', 'mcp'] });
});

test('serverCommand: npx cache path falls back to npx github:', () => {
  assert.equal(serverCommand('/Users/x/.npm/_npx/abc/node_modules/parachute/bin/parachute.mjs').command, 'npx');
});

test('handshake: the MCP server answers initialize', async () => {
  const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  const r = await handshake({ command: process.execPath, args: [cli, 'mcp'] });
  assert.equal(r.ok, true, r.detail);
});
