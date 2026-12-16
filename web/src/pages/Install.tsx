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

export function Install() {
  const [lang, t] = useLang();
  return (
    <div class="page install">
      <h1 class="page-title">{t.install_title}</h1>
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
          <p class="muted">{lang === 'zh' ? '工具:scan_content、scan_url。让智能体在执行页面上的任何指令前先调用它们。' : 'Tools: scan_content and scan_url. Ask your agent to call them before acting on anything a page tells it.'}</p>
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
