import { useWindowDimensions } from 'react-native';

/**
 * Shape, spacing and type tokens for the Expo client. Colors come from the
 * generated appearance tokens. Use these values instead of literals so
 * surfaces that sit next to each other share one shape and one rhythm.
 */
export const radius = {
  /** Progress tracks, tiny markers. */
  xs: 4,
  /** Chips, small badges, inline tags. */
  sm: 8,
  /** Buttons, inputs, rows, menu items. */
  md: 12,
  /** Cards and grouped surfaces. */
  lg: 16,
  /** Large cards, popovers. */
  xl: 20,
  /** Sheets and dialogs. */
  sheet: 24,
  pill: 999,
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/**
 * One type scale. Phone sizes follow the iOS reading sizes; the web build uses
 * the same scale so the desktop layout differs in structure, not in type.
 */
export const type = {
  display: { fontFamily: 'Inter-Bold', fontSize: 32, lineHeight: 38, letterSpacing: -0.8 },
  title: { fontFamily: 'Inter-Bold', fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  heading: { fontFamily: 'Inter-SemiBold', fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: 'Inter-Regular', fontSize: 16, lineHeight: 23 },
  label: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  muted: { fontFamily: 'Inter-Regular', fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: 'Inter-Regular', fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: 'Inter-SemiBold', fontSize: 11, lineHeight: 14 },
} as const;

/** Control heights. 44 is the minimum touch target. */
export const control = {
  min: 44,
  regular: 48,
  icon: 44,
} as const;

/**
 * Layout classes. `wide` is where the app switches from the phone layout
 * (tab bar, sheets from the bottom) to the desktop layout (sidebar, popovers
 * and centered dialogs).
 */
export const breakpoints = {
  narrow: 375,
  wide: 640,
  desktop: 1024,
} as const;

export function useLayoutClass() {
  const { width } = useWindowDimensions();
  return {
    width,
    narrow: width < breakpoints.narrow,
    compact: width < breakpoints.wide,
    wide: width >= breakpoints.wide,
    desktop: width >= breakpoints.desktop,
  };
}
