// Badge text per tab, set by the popup after a scan. Cleared on navigation.
// Also holds the privacy guard's placeholder vault per tab (session storage,
// cleared when the browser closes) and hands images to the Redact page.
type Msg = { type: string; tabId: number; count: number; score: number };

function setBadge(msg: Msg) {
  const color = msg.score >= 75 ? '#ff3b6b' : msg.score >= 40 ? '#ffb020' : msg.score >= 15 ? '#3da5ff' : '#19d3c5';
  chrome.action.setBadgeBackgroundColor({ tabId: msg.tabId, color });
  chrome.action.setBadgeTextColor?.({ tabId: msg.tabId, color: '#ffffff' });
  void chrome.action.setBadgeText({ tabId: msg.tabId, text: msg.count ? String(Math.min(msg.count, 999)) : '✓' });
  return chrome.action.setTitle({ tabId: msg.tabId, title: `Parachute: ${msg.count} trap(s), risk ${msg.score}/100` });
}

// images waiting for the Redact page, by id; kept in memory only
const images = new Map<string, string>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
chrome.runtime.onMessage.addListener((msg: any, sender, reply) => {
  if (msg.type === 'parachute:result') { void setBadge(msg); return; }
  const tabId = sender.tab?.id;
  if (msg.type === 'parachute:vault' && tabId !== undefined) {
    void chrome.storage.session.set({ [`vault:${tabId}`]: msg.vault });
    return;
  }
  if (msg.type === 'parachute:get-vault' && tabId !== undefined) {
    chrome.storage.session.get(`vault:${tabId}`).then((r) => reply(r[`vault:${tabId}`]));
    return true;
  }
  if (msg.type === 'parachute:masked') {
    chrome.storage.local.get('masked').then((r) => chrome.storage.local.set({ masked: (Number(r.masked) || 0) + Number(msg.n || 0) }));
    return;
  }
  if (msg.type === 'parachute:redact-image' && typeof msg.dataUrl === 'string' && msg.dataUrl.startsWith('data:image/')) {
    const id = crypto.randomUUID();
    images.set(id, msg.dataUrl);
    setTimeout(() => images.delete(id), 5 * 60_000);
    void chrome.tabs.create({ url: chrome.runtime.getURL(`redact.html?img=${id}`), index: sender.tab ? sender.tab.index + 1 : undefined });
    reply(true);
    return;
  }
  if (msg.type === 'parachute:take-image') {
    const v = images.get(msg.id);
    images.delete(msg.id);
    reply(v ?? null);
    return;
  }
});
(self as unknown as { parachuteSetBadge: typeof setBadge }).parachuteSetBadge = setBadge;

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') chrome.action.setBadgeText({ tabId, text: '' });
});
chrome.tabs.onRemoved.addListener((tabId) => void chrome.storage.session.remove(`vault:${tabId}`));
