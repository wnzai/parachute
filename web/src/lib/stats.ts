// Local-only counter of private items masked, per day and per type.
// Stored in localStorage on this device. Nothing here is ever sent anywhere.

const KEY = 'parachute-masked';

type Day = { n: number; types: Record<string, number> };
type Days = Record<string, Day>;

const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function read(): Days {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

const listeners = new Set<() => void>();

/** record masked items, e.g. addMasked(['phone', 'phone', 'cn-id']) */
export function addMasked(types: string[]) {
  if (!types.length) return;
  const d = read();
  const k = day();
  const cur = d[k] && typeof d[k] === 'object' ? d[k] : { n: 0, types: {} };
  cur.n += types.length;
  for (const t of types) cur.types[t] = (cur.types[t] ?? 0) + 1;
  d[k] = cur;
  for (const key of Object.keys(d).sort().slice(0, -30)) delete d[key];
  localStorage.setItem(KEY, JSON.stringify(d));
  listeners.forEach((f) => f());
}

export function maskedToday(): number {
  return read()[day()]?.n ?? 0;
}

export function maskedThisWeek(): { n: number; types: Record<string, number> } {
  const d = read();
  const out = { n: 0, types: {} as Record<string, number> };
  for (let i = 0; i < 7; i++) {
    const v = d[day(new Date(Date.now() - i * 864e5))];
    if (!v || typeof v !== 'object') continue;
    out.n += v.n ?? 0;
    for (const [t, n] of Object.entries(v.types ?? {})) out.types[t] = (out.types[t] ?? 0) + n;
  }
  return out;
}

export function onMasked(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}
