// Node-only page fetch used by the CLI and MCP server. The detector itself
// (index.ts) never touches the network.

const MAX_BYTES = 5 * 1024 * 1024;

export interface Page {
  url: string;
  status: number;
  contentType: string;
  body: string;
}

function isPrivateHost(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true;
  return false;
}

export async function fetchPage(url: string, opts: { allowPrivate?: boolean; timeoutMs?: number } = {}): Promise<Page> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`invalid URL: ${url}`);
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('only http(s) URLs are supported');
  if (!opts.allowPrivate && isPrivateHost(u.hostname)) throw new Error(`refusing to fetch private/local address ${u.hostname} (set PARACHUTE_ALLOW_PRIVATE=1 to allow)`);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 15000);
  try {
    const res = await fetch(u, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'user-agent': 'parachute-scan/0.1 (+prompt-injection scanner)', accept: 'text/html,text/plain;q=0.9,*/*;q=0.5' },
    });
    if (!opts.allowPrivate && isPrivateHost(new URL(res.url).hostname)) throw new Error('redirected to a private address; refusing');
    const reader = res.body?.getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MAX_BYTES) { ctrl.abort(); throw new Error('page larger than 5 MB'); }
        parts.push(value);
      }
    }
    const buf = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { buf.set(p, o); o += p.length; }
    return { url: res.url, status: res.status, contentType: res.headers.get('content-type') ?? '', body: new TextDecoder().decode(buf) };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('request timed out or was aborted');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
