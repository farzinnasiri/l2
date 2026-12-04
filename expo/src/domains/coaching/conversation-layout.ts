import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { uiLayout } from '@/theme/layout';
import { desktopHomeLayout } from './home-layout';

export const conversationMask = {
  // Messages are hidden under the header and fade in below it.
  maskImage: 'linear-gradient(to bottom, transparent 88px, black 152px)',
  overflowAnchor: 'none',
} as ViewStyle;

const webDockBlur = { backdropFilter: 'blur(40px)' } as ViewStyle;

export const conversationLayout = StyleSheet.create({
  phoneHeaderClearance: { paddingTop: 144 },
  desktopHeaderClearance: { paddingTop: 112 },
  transcript: { flexGrow: 1, justifyContent: 'flex-end', gap: 24, paddingTop: 0, paddingBottom: 32 },
  // The transcript shares the composer's lane, so both edges line up.
  desktopTranscript: { maxWidth: desktopHomeLayout.contentWidth + 2 * uiLayout.mobileGutter, paddingHorizontal: uiLayout.mobileGutter },
  dock: { flexShrink: 0, maxWidth: desktopHomeLayout.contentWidth + 2 * uiLayout.mobileGutter, paddingBottom: 30 },
  desktopDock: { paddingBottom: 26 },
  productionSurface: {
    borderWidth: 1, borderRadius: 30, boxShadow: '0 14px 42px -30px #000000a6',
    ...(Platform.OS === 'web' && webDockBlur),
  },
});
