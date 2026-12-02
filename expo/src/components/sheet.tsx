import { BottomSheet } from '@expo/ui/community/bottom-sheet';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useColors } from '@/theme/appearance';
import { Popover } from './popover';
import { SheetFooter, SheetHeader, sheetBody } from './sheet-chrome';
import type { SheetProps } from './sheet-types';

export type { SheetAnchor, SheetProps } from './sheet-types';

const FULL = ['100%'];

/**
 * iOS and Android present the platform sheet (SwiftUI `.sheet` with detents,
 * Material `ModalBottomSheet`): the system owns the drag, the velocity, the
 * scroll hand-off, the keyboard and the dimming. Content sheets size to their
 * content; `workspace` sheets take the large detent.
 */
export function Sheet(props: SheetProps) {
  const { open, title, onClose, onClosed, children, variant = 'content', anchor, heading, closeLabel, dismissible = true,
    sound = variant !== 'workspace', soundVolume = 1, bodyStyle, headerStyle, footer, footerStyle } = props;
  const p = useColors();
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const play = useInteractionSound();
  const [mounted, setMounted] = useState(open);
  const openRef = useRef(open);
  openRef.current = open;
  const playCue = useEffectEvent((opening: boolean) => { if (sound && !anchor) play(opening ? 'overlay.open' : 'overlay.close', soundVolume); });
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open) setMounted(true);
    if (open !== wasOpen.current) playCue(open);
    wasOpen.current = open;
  }, [open]);

  if (anchor) return <Popover {...props} anchor={anchor} />;
  if (!mounted) return null;

  const workspace = variant === 'workspace';
  const requestClose = () => { if (dismissible) onClose(); };
  return (
    <BottomSheet index={open ? 0 : -1} snapPoints={workspace ? FULL : undefined} enablePanDownToClose={dismissible}
      backgroundStyle={{ backgroundColor: p.background }}
      onClose={() => {
        // The system dismissed the sheet (swipe or scrim) while it was still open.
        if (openRef.current) onClose();
        setMounted(false);
        onClosed?.();
      }}>
      <View style={workspace ? { flex: 1 } : undefined} accessibilityViewIsModal accessibilityLabel={title}>
        <SheetHeader title={title} heading={heading} dismissible={dismissible} closeLabel={closeLabel} onClose={requestClose} style={headerStyle} />
        <ScrollView style={workspace ? { flex: 1 } : { maxHeight: height * 0.78 }} keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive"
          contentContainerStyle={[sheetBody.body, workspace && sheetBody.workspace, { paddingBottom: footer ? 16 : 16 + bottom }, bodyStyle]}>
          {children}
        </ScrollView>
        {!!footer && <SheetFooter style={footerStyle} bottomInset={bottom}>{footer}</SheetFooter>}
      </View>
    </BottomSheet>
  );
}
