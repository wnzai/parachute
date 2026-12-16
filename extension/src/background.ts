// Badge text per tab, set by the popup after a scan. Cleared on navigation.
type Msg = { type: string; tabId: number; count: number; score: number };

function setBadge(msg: Msg) {
  const color = msg.score >= 75 ? '#ff3b6b' : msg.score >= 40 ? '#ffb020' : msg.score >= 15 ? '#3da5ff' : '#19d3c5';
  chrome.action.setBadgeBackgroundColor({ tabId: msg.tabId, color });
  chrome.action.setBadgeTextColor?.({ tabId: msg.tabId, color: '#ffffff' });
  void chrome.action.setBadgeText({ tabId: msg.tabId, text: msg.count ? String(Math.min(msg.count, 999)) : '✓' });
  return chrome.action.setTitle({ tabId: msg.tabId, title: `Parachute: ${msg.count} trap(s), risk ${msg.score}/100` });
}

chrome.runtime.onMessage.addListener((msg: Msg) => {
  if (msg.type === 'parachute:result') void setBadge(msg);
});
(self as unknown as { parachuteSetBadge: typeof setBadge }).parachuteSetBadge = setBadge;

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') chrome.action.setBadgeText({ tabId, text: '' });
});
