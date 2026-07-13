import {
    DEFAULT_THEME_COLOR,
    THEME_COLORS,
    THEME_COLOR_STORAGE_KEY,
} from "@/constants/theme-colors";

/** Runs before React hydration so the first painted frame has a stable accent. */
export function buildThemeColorBootstrapScript() {
    const validColors = THEME_COLORS.map(({ id }) => id);

    return `
(() => {
  const root = document.documentElement;
  let cachedColor = null;
  try {
    cachedColor = window.localStorage.getItem(${JSON.stringify(THEME_COLOR_STORAGE_KEY)});
  } catch (_) {}

  if (${JSON.stringify(validColors)}.includes(cachedColor)) {
    root.dataset.themeColor = cachedColor;
    delete root.dataset.themeColorPending;
    return;
  }

  root.dataset.themeColor = ${JSON.stringify(DEFAULT_THEME_COLOR)};
  root.dataset.themeColorPending = "true";
})();
`;
}
