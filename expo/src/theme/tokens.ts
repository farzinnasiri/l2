import { useWindowDimensions } from 'react-native';

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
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

export const control = {
  min: 44,
  regular: 48,
  icon: 44,
} as const;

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
