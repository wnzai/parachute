// Service worker registration and the "Install Parachute" prompt.
interface BIP extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export const installPrompt: { e: BIP | null } = { e: null };
const subs = new Set<() => void>();
export const onInstallPrompt = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function initPwa() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt.e = e as BIP; subs.forEach((f) => f()); });
  addEventListener('appinstalled', () => { installPrompt.e = null; subs.forEach((f) => f()); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !import.meta.env.DEV) {
    addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
}
