import { applyThemeColor, DEFAULT_THEME_COLOR, THEME_COLORS, THEME_COLOR_STORAGE_KEY, type ThemeColor } from '@l2/platform/browser/theme-colors';
import type { Appearance } from './appearance';

const modeKey = 'l2-appearance-mode';

export const browserAppearanceBootstrap = `(() => {
  const root = document.documentElement;
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const update = () => {
    let mode, accent;
    try {
      mode = localStorage.getItem(${JSON.stringify(modeKey)});
      accent = localStorage.getItem(${JSON.stringify(THEME_COLOR_STORAGE_KEY)});
    } catch (_) {}
    if (!root.dataset.appearanceMode) {
      root.dataset.themeColor = ${JSON.stringify(THEME_COLORS.map(({ id }) => id))}.includes(accent)
        ? accent : ${JSON.stringify(DEFAULT_THEME_COLOR)};
    }
    mode = root.dataset.appearanceMode || mode;
    const dark = mode === 'dark' || (mode !== 'light' && scheme.matches);
    root.classList.toggle('dark', dark);
    root.style.colorScheme = dark ? 'dark' : 'light';
  };
  update();
  scheme.addEventListener('change', update);
})();`;

export function syncBrowserAppearance(mode: Appearance, accent: ThemeColor, dark: boolean) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.appearanceMode = mode;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  applyThemeColor(accent);
  try {
    localStorage.setItem(modeKey, mode);
    localStorage.setItem(THEME_COLOR_STORAGE_KEY, accent);
  } catch {
    // The current page still uses the selected theme in private browsing.
  }
}
