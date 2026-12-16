// Android share target: the manifest posts a shared screenshot to ./share,
// the service worker keeps it in a local cache and redirects to
// #/redact/shared. Here we pick it up and hand it to the Redact page.
import { redactHandoff } from '../pages/Redact';

export async function takeShared() {
  if (!location.hash.startsWith('#/redact/shared') || !('caches' in self)) return;
  try {
    const c = await caches.open('parachute-share');
    const r = await c.match('shared-image');
    if (!r) return;
    redactHandoff.image = await r.blob();
    await c.delete('shared-image');
  } catch { /* nothing shared */ }
}
