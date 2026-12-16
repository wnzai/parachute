import { useEffect, useState } from 'preact/hooks';

export const PAGES = ['home', 'redact', 'scan', 'museum', 'arena', 'install', 'bench', 'faq', 'privacy'] as const;
export type Page = (typeof PAGES)[number];
export type Route = { page: Page; id?: string };

export function parse(hash = location.hash): Route {
  const [, page, id] = hash.replace(/^#\/?/, '/').split('/');
  if ((PAGES as readonly string[]).includes(page) && page !== 'home') return { page: page as Page, id: id ? decodeURIComponent(id) : undefined };
  return { page: 'home' };
}

export function useRoute(): Route {
  const [r, set] = useState(parse());
  useEffect(() => {
    const on = () => {
      const next = parse();
      set(next);
      // in-page anchors like #/faq/q3 keep their scroll position logic in the page
      if (!next.id || next.page === 'museum' || next.page === 'arena') window.scrollTo({ top: 0 });
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

export const go = (h: string) => { location.hash = h; };

/** hand-off between pages (e.g. museum exhibit -> scanner) */
export const handoff: { html?: string; source?: string } = {};
