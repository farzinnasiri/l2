import { createContext, useContext } from 'react';
import { DEFAULT_THEME_COLOR, type ThemeColor } from '@l2/platform/browser/theme-colors';
import { appearanceTokens } from './appearance-tokens';

export type { ThemeColor };
export type Appearance = 'light' | 'dark' | 'system';

type ColorRole = keyof typeof appearanceTokens.light.blue;
export type Palette = Readonly<Record<ColorRole, string>> & { readonly dark: boolean };

export function palette(dark: boolean, color: ThemeColor): Palette {
  return { dark, ...appearanceTokens[dark ? 'dark' : 'light'][color] };
}

export const ColorsContext = createContext(palette(false, DEFAULT_THEME_COLOR));
export function useColors() { return useContext(ColorsContext); }
