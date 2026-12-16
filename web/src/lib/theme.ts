import { useEffect, useState } from 'preact/hooks';

export type Theme = 'dark' | 'light';
const KEY = 'parachute-theme';

function initial(): Theme {
  try {
    const s = localStorage.getItem(KEY);
    if (s === 'dark' || s === 'light') return s;
  } catch { /* private mode */ }
  return matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f6f7fb' : '#05061a');
}

export function useTheme(): [Theme, () => void] {
  const [t, set] = useState<Theme>(initial);
  useEffect(() => applyTheme(t), [t]);
  const toggle = () => {
    const n = t === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, n); } catch { /* ignore */ }
    applyTheme(n); // now, not after the next render
    set(n);
  };
  return [t, toggle];
}
