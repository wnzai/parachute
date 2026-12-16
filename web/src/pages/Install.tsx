import { useEffect, useState } from 'preact/hooks';
import { useLang } from '../i18n';
import { useSite } from '../site-i18n';
import { detectPlatform, installOrder, type Option } from '../lib/platform';
import { installPrompt, onInstallPrompt, isStandalone } from '../lib/pwa';

export function Code({ code }: { code: string }) {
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
      "args": ["-y", "github:wunianze666-netizen/parachute", "mcp"]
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

const REPO = 'https://github.com/wunianze666-netizen/parachute';
const REL = `${REPO}/releases/latest/download`;

function PwaCard() {
  const [, s] = useSite();
  const p = detectPlatform();
  const [can, setCan] = useState(!!installPrompt.e);
  const [done, setDone] = useState(isStandalone());
  useEffect(() => onInstallPrompt(() => setCan(!!installPrompt.e)), []);
  const steps = p.os === 'ios' ? s.install.pwaManual.ios
    : p.os === 'android' ? s.install.pwaManual.android
    : p.browser === 'safari' ? s.install.pwaManual.macSafari
    : p.browser === 'firefox' ? s.install.pwaManual.firefox
    : s.install.pwaManual.desktop;
  return (
    <section class="panel inst" id="pwa">
      <h2 class="h3">📱 {s.install.pwaTitle}</h2>
      <p class="muted">{s.install.pwaDesc}</p>
      {done ? <p class="ok-note">✅ {s.install.pwaInstalled}</p> : can ? (
        <button class="btn primary big" onClick={async () => {
          const e = installPrompt.e!;
          await e.prompt();
          const r = await e.userChoice;
          if (r.outcome === 'accepted') setDone(true);
          installPrompt.e = null;
          setCan(false);
        }}>⬇️ {s.install.pwaButton}</button>
      ) : null}
      {!done && <ol class="inst-steps">{steps.map((x) => <li>{x}</li>)}</ol>}
    </section>
  );
}

function ExtCard() {
  const [, s] = useSite();
  const p = detectPlatform();
  const first = p.browser === 'edge' ? 'edge' : p.browser === 'firefox' ? 'firefox' : 'chrome';
  const [br, setBr] = useState<'chrome' | 'edge' | 'firefox'>(first);
  const NAME = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox' };
  return (
    <section class="panel inst" id="ext">
      <h2 class="h3">🧩 {s.install.extTitle} <span class="soon">{s.install.extSoon}</span></h2>
      <p class="muted">{s.install.extDesc}</p>
      <div class="seg-ctl" role="tablist">
        {(['chrome', 'edge', 'firefox'] as const).map((b) => <button role="tab" aria-selected={br === b} class={br === b ? 'on' : ''} onClick={() => setBr(b)}>{NAME[b]}</button>)}
      </div>
      <div class="ext-body">
        <ol class="inst-steps">{s.install.extSteps[br].map((x) => <li>{x}</li>)}</ol>
        <img class="ext-gif" src={`install/${br}.gif`} alt={s.install.extSteps[br].join(' → ')} loading="lazy" width="480" height="300" />
      </div>
      <a class="btn primary" href={`${REL}/parachute-extension-${br}.zip`}>⬇️ {s.install.extDownload(NAME[br])}</a>
    </section>
  );
}

function CliCard() {
  const [, s] = useSite();
  return (
    <section class="panel inst" id="cli">
      <h2 class="h3">⌨️ {s.install.cliTitle}</h2>
      <p class="muted">{s.install.cliDesc}</p>
      <Code code={`npx github:wunianze666-netizen/parachute setup`} />
      <p class="muted small">{s.install.cliSetup}</p>
      <Code code={`npx github:wunianze666-netizen/parachute doctor`} />
      <p class="muted small">{s.install.cliDoctor}</p>
      <details>
        <summary>npm i -g · redact · scan</summary>
        <Code code={`npm i -g ${REL}/parachute.tgz\nparachute setup\nparachute redact chat.txt > safe.txt\npbpaste | parachute redact - | pbcopy\nparachute https://example.com`} />
        <p class="muted small">{s.install.npmSoon}: <code>npx parachute-scan</code></p>
        <p class="muted">Claude Code</p>
        <Code code={`claude mcp add parachute -- npx -y github:wunianze666-netizen/parachute mcp`} />
        <p class="muted">Cursor / Claude Desktop / .mcp.json</p>
        <Code code={MCP_JSON} />
      </details>
      <p class="muted small"><a href={`${REPO}/releases`} target="_blank" rel="noopener">{s.install.releases}</a></p>
    </section>
  );
}

export function Install() {
  const [lang, t] = useLang();
  const [, s] = useSite();
  const p = detectPlatform();
  const order: Option[] = installOrder(p);
  const CARDS: Record<Option, () => preact.JSX.Element> = { pwa: PwaCard, ext: ExtCard, cli: CliCard };
  return (
    <div class="page install">
      <h1 class="page-title">{s.install.title}</h1>
      <p class="lead">{s.install.sub}</p>
      <p class="muted small">{s.install.detected(p.osName, p.browserName)}</p>
      <div class="inst-list">{order.map((o) => { const C = CARDS[o]; return <C />; })}</div>
      <section class="panel ff">
        <h2 class="h3">🛑 {t.ff_title}</h2>
        <p class="muted">{t.ff_lead}</p>
        <ol class="ff-list">{t.ff_items.map((x) => <li>{x}</li>)}</ol>
        <p class="muted"><b>{t.ff_exclude}</b></p>
        <Code code={EXCLUDE_CMD} />
        <p class="muted small">{lang === 'zh' ? '或者写进配置文件,每次都生效:' : 'Or put it in the config file so it applies every time:'}</p>
        <Code code={EXCLUDE_TOML} />
        <p class="muted small">{t.ff_exclude_note}</p>
      </section>
      <section class="panel">
        <h2 class="h3">📦 {t.install_lib}</h2>
        <Code code={`npm i parachute-scan   # on npm soon\n\nimport { scan, redact } from 'parachute-scan';\nconst r = scan(html);\nif (r.score >= 50) refuse(r.findings);`} />
      </section>
    </div>
  );
}
