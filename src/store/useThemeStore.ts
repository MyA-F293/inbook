import { create } from 'zustand';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'inbook-theme';
const DARK_THEME_COLOR = '#12141a';
const LIGHT_THEME_COLOR = '#f5f7fa';

const isValidPreference = (value: unknown): value is ThemePreference =>
  value === 'dark' || value === 'light' || value === 'system';

const getSystemTheme = (): ResolvedTheme => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
};

export const resolveTheme = (preference: ThemePreference): ResolvedTheme =>
  preference === 'system' ? getSystemTheme() : preference;

const readStoredPreference = (): ThemePreference => {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidPreference(stored) ? stored : 'dark';
  } catch {
    return 'dark';
  }
};

export const applyThemeToDom = (resolved: ResolvedTheme) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      'content',
      resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR,
    );
  }
};

interface ThemeState {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
  syncSystemTheme: () => void;
}

const initialPreference = readStoredPreference();
const initialResolved = resolveTheme(initialPreference);

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: initialPreference,
  resolvedTheme: initialResolved,

  setPreference: (preference) => {
    const resolvedTheme = resolveTheme(preference);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage quota or privacy restrictions
    }
    applyThemeToDom(resolvedTheme);
    set({ preference, resolvedTheme });
  },

  syncSystemTheme: () => {
    const { preference } = get();
    const resolvedTheme = resolveTheme(preference);
    applyThemeToDom(resolvedTheme);
    set({ resolvedTheme });
  },
}));

let listenerAttached = false;

export const initThemeSync = () => {
  const { syncSystemTheme } = useThemeStore.getState();
  syncSystemTheme();

  if (listenerAttached || typeof window === 'undefined' || !window.matchMedia) {
    return;
  }
  listenerAttached = true;

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (useThemeStore.getState().preference === 'system') {
      useThemeStore.getState().syncSystemTheme();
    }
  };
  mediaQuery.addEventListener('change', onChange);
};
