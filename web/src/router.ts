import { useEffect, useState } from 'preact/hooks';

export type Route = { page: 'home' | 'redact' | 'scan' | 'museum' | 'install'; id?: string };

export function parse(hash = location.hash): Route {
  const [, page, id] = hash.replace(/^#\/?/, '/').split('/');
  if (page === 'redact' || page === 'scan' || page === 'museum' || page === 'install') return { page, id: id ? decodeURIComponent(id) : undefined };
  return { page: 'home' };
}

export function useRoute(): Route {
  const [r, set] = useState(parse());
  useEffect(() => {
    const on = () => { set(parse()); window.scrollTo({ top: 0 }); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

export const go = (h: string) => { location.hash = h; };

/** hand-off between pages (e.g. museum exhibit -> scanner) */
export const handoff: { html?: string; source?: string } = {};
