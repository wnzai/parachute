// Per-page <title>, description and share image. Crawlers that don't run JS
// (WeChat, Weibo, X) read the static HTML instead: see scripts/build-og.mjs,
// which writes one HTML file per page (redact.html, arena.html …) with the
// same values baked in.
import type { Locale } from '../i18n';
import type { Page } from '../router';
import META from '../meta.json';

type M = { title: string; desc: string };
const TABLE = META as unknown as Record<string, Record<'en' | 'zh', M>>;

export function metaFor(page: Page, locale: Locale): M & { image: string } {
  const row = TABLE[page] ?? TABLE.home;
  const m = locale === 'zh' || locale === 'zh-TW' ? row.zh : row.en;
  return { ...m, image: `og/${page in TABLE ? page : 'home'}${locale === 'zh' || locale === 'zh-TW' ? '-zh' : ''}.jpg` };
}

export function applyMeta(page: Page, locale: Locale) {
  const m = metaFor(page, locale);
  document.title = m.title;
  const set = (sel: string, attr: string, v: string) => document.querySelector(sel)?.setAttribute(attr, v);
  set('meta[name=description]', 'content', m.desc);
  set('meta[property="og:title"]', 'content', m.title);
  set('meta[property="og:description"]', 'content', m.desc);
  set('meta[property="og:image"]', 'content', new URL(m.image, document.baseURI).href);
}
