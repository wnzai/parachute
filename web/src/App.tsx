import { useEffect, useState } from 'preact/hooks';
import { setLang, LOCALES, baseOf } from './i18n';
import { useSite } from './site-i18n';
import { useRoute, type Page } from './router';
import { Home } from './pages/Home';
import { Scanner } from './pages/Scanner';
import { Museum } from './pages/Museum';
import { Install } from './pages/Install';
import { Redact } from './pages/Redact';
import { Arena } from './pages/Arena';
import { Bench } from './pages/Bench';
import { Faq, Privacy } from './pages/Faq';
import { applyMeta } from './lib/meta';
import { useTheme } from './lib/theme';

const NAV: Page[] = ['home', 'redact', 'scan', 'museum', 'arena', 'install', 'bench', 'faq'];
const TOOL_PAGES: Page[] = ['redact', 'scan', 'museum'];

export function App() {
  const [locale, s] = useSite();
  const route = useRoute();
  const [theme, toggleTheme] = useTheme();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); applyMeta(route.page, locale); }, [route.page, locale]);
  const showNote = TOOL_PAGES.includes(route.page) && baseOf(locale) !== locale && s.toolLangNote;
  return (
    <>
      <div class="sky" aria-hidden="true" />
      <header class="top">
        <a href="#/" class="brand"><img src="favicon.svg" alt="" width="28" height="28" /> Parachute</a>
        <button class="menu-btn" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
          <span aria-hidden="true">☰</span><span class="sr">{s.menu}</span>
        </button>
        <nav id="site-nav" class={open ? 'open' : ''}>
          {NAV.map((p) => (
            <a href={p === 'home' ? '#/' : `#/${p}`} class={route.page === p ? 'on' : ''} aria-current={route.page === p ? 'page' : undefined}>{s.nav[p as keyof typeof s.nav]}</a>
          ))}
        </nav>
        <div class="tools">
          <label class="lang-sel">
            <span class="sr">{s.language}</span>
            <span aria-hidden="true">🌐</span>
            <select value={locale} onChange={(e) => setLang((e.target as HTMLSelectElement).value as never)} aria-label={s.language}>
              {LOCALES.map(([l, name]) => <option value={l}>{name}</option>)}
            </select>
          </label>
          <button class="theme-btn" onClick={toggleTheme} aria-label={s.theme} title={s.theme}>{theme === 'dark' ? '☀️' : '🌙'}</button>
        </div>
      </header>
      {showNote && <p class="lang-note">{s.toolLangNote}</p>}
      <main>
        {route.page === 'home' && <Home />}
        {route.page === 'redact' && <Redact mode={route.id} />}
        {route.page === 'scan' && <Scanner />}
        {route.page === 'museum' && <Museum id={route.id} />}
        {route.page === 'install' && <Install />}
        {route.page === 'arena' && <Arena round={route.id} />}
        {route.page === 'bench' && <Bench />}
        {route.page === 'faq' && <Faq />}
        {route.page === 'privacy' && <Privacy />}
      </main>
      <Footer />
    </>
  );
}

export function useStars(): string | null {
  const [n, setN] = useState<string | null>(null);
  useEffect(() => {
    const KEY = 'parachute-stars';
    try {
      const c = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
      if (c && Date.now() - c.t < 3600_000) { setN(c.n); return; }
    } catch { /* ignore */ }
    // only on the real site: local previews and tests should make no outside requests
    if (!navigator.onLine || /^(localhost|127\.|\[::1\])/.test(location.hostname)) return;
    fetch('https://api.github.com/repos/wunianze666-netizen/parachute', { headers: { accept: 'application/vnd.github+json' }, referrerPolicy: 'no-referrer', credentials: 'omit' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (typeof j?.stargazers_count !== 'number') return;
        const v = j.stargazers_count >= 1000 ? (j.stargazers_count / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(j.stargazers_count);
        setN(v);
        try { sessionStorage.setItem(KEY, JSON.stringify({ n: v, t: Date.now() })); } catch { /* ignore */ }
      })
      .catch(() => {});
  }, []);
  return n;
}

function Footer() {
  const [, s] = useSite();
  const stars = useStars();
  return (
    <footer>
      <div class="foot-row">
        <a class="star-btn" href="https://github.com/wunianze666-netizen/parachute" target="_blank" rel="noopener">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.75.75 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" /></svg>
          {s.footer.star}
          {stars && <span class="star-n">{stars}</span>}
        </a>
        <nav class="foot-links">
          <a href="#/privacy">{s.nav.privacy}</a>
          <a href="#/bench">{s.nav.bench}</a>
          <a href="#/faq">{s.nav.faq}</a>
          <a href="https://github.com/wunianze666-netizen/parachute/blob/main/DISCLAIMER.md" target="_blank" rel="noopener">Disclaimer</a>
          <a href="https://github.com/wunianze666-netizen/parachute/issues/new/choose" target="_blank" rel="noopener">Issues</a>
        </nav>
      </div>
      <p>{s.footer.line}</p>
      <p class="small">{s.footer.starNote}</p>
    </footer>
  );
}
