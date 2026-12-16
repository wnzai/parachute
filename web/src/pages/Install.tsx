import { useState } from 'preact/hooks';
import { useLang } from '../i18n';

function Code({ code }: { code: string }) {
  const [, t] = useLang();
  const [ok, setOk] = useState(false);
  return (
    <div class="code">
      <pre>{code}</pre>
      <button class="copy" onClick={() => { navigator.clipboard?.writeText(code); setOk(true); setTimeout(() => setOk(false), 1200); }}>{ok ? t.copied : t.copy}</button>
    </div>
  );
}

const MCP_JSON = `{
  "mcpServers": {
    "parachute": {
      "command": "npx",
      "args": ["-y", "-p", "parachute-scan", "parachute-mcp"]
    }
  }
}`;

// Bundle IDs checked on 2026-12-16 against installed apps (defaults read
// .../Info CFBundleIdentifier) and the Homebrew cask `quit`/`zap` stanzas.
export const EXCLUDE_APPS: [string, string][] = [
  ['com.1password.1password', '1Password 8'],
  ['com.bitwarden.desktop', 'Bitwarden'],
  ['org.keepassxc.keepassxc', 'KeePassXC'],
  ['com.apple.Passwords', 'Passwords (macOS 15+)'],
  ['com.apple.keychainaccess', 'Keychain Access'],
  ['com.tencent.xinWeChat', 'WeChat 微信'],
  ['com.tencent.qq', 'QQ'],
  ['com.tencent.WeWorkMac', 'WeCom 企业微信'],
  ['com.alibaba.DingTalkMac', 'DingTalk 钉钉'],
  ['com.bytedance.macos.feishu', 'Feishu / Lark 飞书'],
  ['com.apple.MobileSMS', 'Messages'],
  ['com.apple.mail', 'Mail'],
  ['com.apple.AddressBook', 'Contacts'],
  ['com.apple.Notes', 'Notes'],
  ['com.apple.Photos', 'Photos'],
  ['net.whatsapp.WhatsApp', 'WhatsApp'],
  ['ru.keepcoder.Telegram', 'Telegram'],
  ['org.whispersystems.signal-desktop', 'Signal'],
];

export const EXCLUDE_CMD = ['freefall run --live', ...EXCLUDE_APPS.map(([id]) => `  --exclude-app ${id}`)].join(' \\\n');
export const EXCLUDE_TOML = '# ~/.config/freefall/config.toml\nexclude_bundle_ids = [\n' + EXCLUDE_APPS.map(([id, name]) => `  "${id}",`.padEnd(42) + `# ${name}`).join('\n') + '\n]';

export function Install() {
  const [lang, t] = useLang();
  return (
    <div class="page install">
      <h1 class="page-title">{t.install_title}</h1>
      <section class="panel ff">
        <h3>🛑 {t.ff_title}</h3>
        <p class="muted">{t.ff_lead}</p>
        <ol class="ff-list">{t.ff_items.map((x) => <li>{x}</li>)}</ol>
        <p class="muted"><b>{t.ff_exclude}</b></p>
        <Code code={EXCLUDE_CMD} />
        <p class="muted small">{lang === 'zh' ? '或者写进配置文件,每次都生效:' : 'Or put it in the config file so it applies every time:'}</p>
        <Code code={EXCLUDE_TOML} />
        <p class="muted small">{t.ff_exclude_note}</p>
      </section>
      <div class="cards">
        <section class="panel">
          <h3>⌨️ {t.install_cli}</h3>
          <Code code={`npx parachute-scan https://example.com\nnpx parachute-scan page.html --json\ncurl -s https://example.com | npx parachute-scan - --threshold 30`} />
          <p class="muted">{lang === 'zh' ? '风险分 ≥ 阈值(默认 50)时退出码为 1,可直接放进 CI。' : 'Exits 1 when the risk score is at or above --threshold (default 50), so it drops straight into CI.'}</p>
        </section>
        <section class="panel">
          <h3>🔌 {t.install_mcp}</h3>
          <p class="muted">Claude Code</p>
          <Code code={`claude mcp add parachute -- npx -y -p parachute-scan parachute-mcp`} />
          <p class="muted">Cursor / Claude Desktop / .mcp.json</p>
          <Code code={MCP_JSON} />
          <p class="muted">{lang === 'zh' ? '工具:scan_content、scan_url、redact_text。让智能体在执行页面上的任何指令前先调用它们。' : 'Tools: scan_content, scan_url and redact_text. Ask your agent to call them before acting on anything a page tells it.'}</p>
        </section>
        <section class="panel">
          <h3>🙈 {t.install_redact}</h3>
          <Code code={`npx parachute-scan redact chat.txt > safe.txt\npbpaste | npx parachute-scan redact - | pbcopy\nnpx parachute-scan redact notes.md --json   # + placeholder mapping`} />
          <p class="muted">{lang === 'zh' ? 'MCP 工具 redact_text 也能做同样的事:让智能体在把日志或文档发给别的服务前先打码。' : 'The redact_text MCP tool does the same, so an agent can mask a log or document before it sends it anywhere.'}</p>
        </section>
        <section class="panel">
          <h3>🧩 {t.install_ext}</h3>
          <p>{t.install_ext_steps}</p>
        </section>
        <section class="panel">
          <h3>📦 {t.install_lib}</h3>
          <Code code={`npm i parachute-scan\n\nimport { scan } from 'parachute-scan';\nconst r = scan(html);\nif (r.score >= 50) refuse(r.findings);`} />
        </section>
      </div>
    </div>
  );
}
