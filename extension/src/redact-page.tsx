// Extension page (chrome-extension://…/redact.html): the web app's
// screenshot redaction, bundled with its own OCR files so an image handed
// over by the chat-site guard never leaves the browser.
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ImageMode } from '../../web/src/pages/Redact.tsx';
import { useLang, setLang } from '../../web/src/i18n.ts';

function Page() {
  const [lang, t] = useLang();
  const [img, setImg] = useState<Blob | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('img');
    if (!id) return;
    chrome.runtime.sendMessage({ type: 'parachute:take-image', id }).then(async (dataUrl: string | null) => {
      if (dataUrl) setImg(await (await fetch(dataUrl)).blob());
    });
  }, []);
  return (
    <>
      <div class="sky" aria-hidden="true" />
      <header class="top">
        <span class="brand"><img src="icons/32.png" alt="" width="28" height="28" /> Parachute</span>
        <nav><a class="on">🙈 {t.nav_redact}</a></nav>
        <div class="lang" role="group" aria-label="Language">
          <button class={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          <button class={lang === 'zh' ? 'on' : ''} onClick={() => setLang('zh')}>中文</button>
        </div>
      </header>
      <main>
        <div class="page redact">
          <h1 class="page-title">{t.rd_title}</h1>
          <p class="privacy rd-privacy">🔒 {t.rd_privacy}</p>
          <div class="panel input-panel"><ImageMode initial={img} fromExt /></div>
        </div>
      </main>
    </>
  );
}
render(<Page />, document.getElementById('app')!);
