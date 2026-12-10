import { create } from 'zustand';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'kok-theme';

function readStoredTheme(): Theme | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function preferredTheme(): Theme {
  return readStoredTheme() ?? systemTheme();
}

/** Apply a theme to the document root. Kept outside React so it can run before paint. */
export function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0B0F' : '#EE0101');
}

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: preferredTheme(),
  setTheme: (theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* private mode — the theme still applies for this visit */
    }
    applyTheme(theme);
    set({ theme });
  },
  toggle: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
}));

/**
 * Boot the theme before React renders, follow OS changes while the visitor has
 * not picked a side explicitly, and keep multiple tabs in sync.
 */
export function initTheme() {
  if (typeof window === 'undefined') return;
  applyTheme(preferredTheme());

  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const onSystemChange = () => {
    if (readStoredTheme()) return;
    const next = media?.matches ? 'dark' : 'light';
    applyTheme(next);
    useThemeStore.setState({ theme: next });
  };
  media?.addEventListener?.('change', onSystemChange);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    if (event.newValue !== 'light' && event.newValue !== 'dark') return;
    applyTheme(event.newValue);
    useThemeStore.setState({ theme: event.newValue });
  };
  window.addEventListener('storage', onStorage);
}
