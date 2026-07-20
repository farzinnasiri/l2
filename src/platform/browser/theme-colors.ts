export const THEME_COLORS = [
    {
        id: "neutral",
        label: "Ink",
        swatch: "oklch(0.205 0 0)",
    },
    {
        id: "blue",
        label: "Blue",
        swatch: "oklch(0.55 0.18 252)",
    },
    {
        id: "green",
        label: "Green",
        swatch: "oklch(0.56 0.15 155)",
    },
    {
        id: "orange",
        label: "Orange",
        swatch: "oklch(0.68 0.17 55)",
    },
    {
        id: "rose",
        label: "Rose",
        swatch: "oklch(0.58 0.2 12)",
    },
] as const;

export type ThemeColor = typeof THEME_COLORS[number]["id"];

export const DEFAULT_THEME_COLOR: ThemeColor = "blue";
export const THEME_COLOR_STORAGE_KEY = "l2-theme-color";

export function isThemeColor(value: unknown): value is ThemeColor {
    return THEME_COLORS.some((color) => color.id === value);
}

export function applyThemeColor(color: ThemeColor) {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.themeColor = color;
    delete document.documentElement.dataset.themeColorPending;
}

export function saveThemeColor(color: ThemeColor) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(THEME_COLOR_STORAGE_KEY, color);
    applyThemeColor(color);
}
