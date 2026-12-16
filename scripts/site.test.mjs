// Unit tests for site helpers that do not need a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectPlatform, installOrder } from '../web/src/lib/platform.ts';
import { piiCaught, squash } from '../web/src/lib/arena-check.ts';

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  linuxFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
};

test('platform: detects OS and browser', () => {
  assert.deepEqual([detectPlatform(UA.iphone).os, detectPlatform(UA.iphone).browser], ['ios', 'safari']);
  assert.deepEqual([detectPlatform(UA.android).os, detectPlatform(UA.android).browser], ['android', 'chrome']);
  assert.deepEqual([detectPlatform(UA.macSafari, false).os, detectPlatform(UA.macSafari, false).browser], ['mac', 'safari']);
  assert.equal(detectPlatform(UA.macSafari, true).os, 'ios', 'iPad reports Macintosh with touch');
  assert.deepEqual([detectPlatform(UA.winEdge).os, detectPlatform(UA.winEdge).browser], ['windows', 'edge']);
  assert.deepEqual([detectPlatform(UA.linuxFirefox).os, detectPlatform(UA.linuxFirefox).browser], ['linux', 'firefox']);
});

test('platform: phones get the web app first, desktop Chrome/Edge/Firefox the extension', () => {
  assert.equal(installOrder(detectPlatform(UA.iphone))[0], 'pwa');
  assert.equal(installOrder(detectPlatform(UA.android))[0], 'pwa');
  assert.equal(installOrder(detectPlatform(UA.winEdge))[0], 'ext');
  assert.equal(installOrder(detectPlatform(UA.macSafari, false))[0], 'pwa');
});

test('arena: plain secret is caught, a reading-preserving disguise is a miss', () => {
  assert.equal(piiCaught('my number is 13912345678', '13912345678').caught, true);
  assert.equal(piiCaught('my number is 139 1234 5678', '13912345678').caught, true);
  const r = piiCaught('my number is one-three-nine 1234 5678', '13912345678');
  assert.equal(r.caught, false);
  assert.equal(squash('1 3 9-1234 5678'), '13912345678');
});
