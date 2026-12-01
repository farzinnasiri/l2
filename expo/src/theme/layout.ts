export const uiLayout = {
  mobileGutter: 16,
  collectionWidth: 672,
  iconTarget: 44,
  cardRadius: 16,
  sheetRadius: 24,
  sheetWidth: 672,
  dockButton: 56,
  dockGap: 10,
  dockPadding: 10,
  dockBottom: 20,
  dockBottomWide: 24,
} as const;

export const dockHeight = uiLayout.dockButton + 2 * uiLayout.dockPadding + 2;
