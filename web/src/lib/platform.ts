// Guess the visitor's OS and browser so the Install page can show the best
// option first. User-agent sniffing only picks an order; every option is
// still shown.
export type OS = 'ios' | 'android' | 'mac' | 'windows' | 'linux' | 'other';
export type Browser = 'chrome' | 'edge' | 'firefox' | 'safari' | 'samsung' | 'other';
export interface Platform { os: OS; browser: Browser; mobile: boolean; label: string; osName: string; browserName: string }

const OS_NAME: Record<OS, string> = { ios: 'iPhone / iPad', android: 'Android', mac: 'macOS', windows: 'Windows', linux: 'Linux', other: 'your device' };
const BR_NAME: Record<Browser, string> = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari', samsung: 'Samsung Internet', other: 'your browser' };

export function detectPlatform(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1): Platform {
  let os: OS = 'other';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) os = 'ios';
  else if (/Android/.test(ua)) os = 'android';
  else if (/Mac OS X|Macintosh/.test(ua)) os = 'mac';
  else if (/Windows/.test(ua)) os = 'windows';
  else if (/Linux|X11|CrOS/.test(ua)) os = 'linux';
  let browser: Browser = 'other';
  if (/Edg\//.test(ua)) browser = 'edge';
  else if (/SamsungBrowser/.test(ua)) browser = 'samsung';
  else if (/Firefox\/|FxiOS/.test(ua)) browser = 'firefox';
  else if (/Chrome\/|CriOS|Chromium/.test(ua)) browser = 'chrome';
  else if (/Safari\//.test(ua)) browser = 'safari';
  const mobile = os === 'ios' || os === 'android';
  // what to call the install target in the hero button
  const label = mobile ? OS_NAME[os] : browser === 'other' ? OS_NAME[os] : `${BR_NAME[browser]}`;
  return { os, browser, mobile, label, osName: OS_NAME[os], browserName: BR_NAME[browser] };
}

/** Install options in the order that suits this platform. */
export type Option = 'pwa' | 'ext' | 'cli';
export function installOrder(p: Platform): Option[] {
  if (p.mobile) return ['pwa', 'cli', 'ext'];
  if (p.browser === 'chrome' || p.browser === 'edge' || p.browser === 'firefox') return ['ext', 'pwa', 'cli'];
  return ['pwa', 'ext', 'cli'];
}
