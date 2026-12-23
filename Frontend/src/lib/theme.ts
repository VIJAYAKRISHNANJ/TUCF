export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'theme';

/** The saved theme; dark when nothing (or something unknown) is saved. Same rule as index.html. */
export function readStoredTheme(storage: Pick<Storage, 'getItem'> = localStorage): Theme {
  return storage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
}

/** Puts the theme on <html> (Tailwind's `dark:` classes follow it) and saves it. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement) {
  root.classList.toggle('dark', theme === 'dark');
  root.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}
