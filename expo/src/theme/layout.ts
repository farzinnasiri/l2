import { control, radius, space } from './tokens';

export const uiLayout = {
  mobileGutter: space.lg,
  collectionWidth: 672,
  iconTarget: control.icon,
  cardRadius: radius.lg,
  sheetRadius: radius.sheet,
  sheetWidth: 672,
  sidebarWidth: 232,
  railWidth: 76,
} as const;
