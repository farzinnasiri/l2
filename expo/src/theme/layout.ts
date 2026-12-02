import { control, radius, space } from './tokens';

export const uiLayout = {
  mobileGutter: space.lg,
  collectionWidth: 672,
  iconTarget: control.icon,
  cardRadius: radius.lg,
  sheetRadius: radius.sheet,
  sheetWidth: 672,
  /** Width of the desktop web sidebar. */
  sidebarWidth: 232,
  /** Width of the collapsed desktop web sidebar rail. */
  railWidth: 76,
} as const;
