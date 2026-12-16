import { setLang, useLang } from './i18n';
import { useRoute } from './router';
import { Home } from './pages/Home';
import { Scanner } from './pages/Scanner';
import { Museum } from './pages/Museum';
import { Install } from './pages/Install';
import { Redact } from './pages/Redact';

export function App() {
  const [lang, t] = useLang();
  const route = useRoute();
  const link = (page: string, label: string) => (
    <a href={`#/${page}`} class={route.page === page ? 'on' : ''}>{label}</a>
  );
  return (
    <>
      <div class="sky" aria-hidden="true" />
      <header class="top">
        <a href="#/" class="brand"><img src="favicon.svg" alt="" width="28" height="28" /> Parachute</a>
        <nav>
          {link('redact', '🙈 ' + t.nav_redact)}
          {link('scan', t.nav_scan)}
          {link('museum', t.nav_museum)}
          {link('install', t.nav_install)}
        </nav>
        <div class="lang" role="group" aria-label="Language">
          <button class={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          <button class={lang === 'zh' ? 'on' : ''} onClick={() => setLang('zh')}>中文</button>
        </div>
      </header>
      <main>
        {route.page === 'home' && <Home />}
        {route.page === 'redact' && <Redact mode={route.id} />}
        {route.page === 'scan' && <Scanner />}
        {route.page === 'museum' && <Museum id={route.id} />}
        {route.page === 'install' && <Install />}
      </main>
      <footer>{t.footer}</footer>
    </>
  );
}
