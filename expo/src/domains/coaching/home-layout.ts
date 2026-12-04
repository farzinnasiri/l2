export const desktopHomeLayout = {
  // The header buttons line up with the composer and cards below them.
  headerWidth: 768,
  headerGutter: 32,
  headerPaddingY: 20,
  headerRowHeight: 54,
  contentWidth: 768,
  faceSize: 120,
} as const;

export const continueRowLayout = { actionHeight: 36, paddingY: 9 } as const;

export function desktopHomeSpacing(height: number, showContinue = false) {
  if (height > 800) {
    if (showContinue && height <= 940) return { related: 10, section: 14, major: 12 };
    return {
      related: Math.min(20, Math.max(12, Math.round(height * .016))),
      section: Math.min(32, Math.max(20, Math.round(height * .026))),
      major: Math.min(44, Math.max(24, Math.round(height * .038))),
    };
  }
  return {
    related: Math.min(12, Math.max(8, Math.round(height * .012))),
    section: Math.min(20, Math.max(14, Math.round(height * .02))),
    major: Math.min(30, Math.max(20, Math.round(height * .03))),
  };
}
