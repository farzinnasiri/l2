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

export function Sheet(props: SheetProps) {
  const { open, title, onClose, onClosed, children, variant = 'content', tall = false, anchor, heading, closeLabel, dismissible = true,
    sound = variant !== 'workspace', soundVolume = 1, bodyStyle, headerStyle, footer, footerStyle } = props;
  const p = useColors();
  const { height } = useWindowDimensions();
  const { bottom, top } = useSafeAreaInsets();
  const play = useInteractionSound();
  const [mounted, setMounted] = useState(open);
  const sheet = useRef<BottomSheet>(null);
  const closing = useRef(false);
  const wasMounted = useRef(false);
  const notifyClosed = useEffectEvent(() => onClosed?.());
  const playCue = useEffectEvent((opening: boolean) => { if (sound && !anchor) play(opening ? 'overlay.open' : 'overlay.close', soundVolume); });
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open !== wasOpen.current) playCue(open);
    wasOpen.current = open;
  }, [open]);
  useEffect(() => {
    if (anchor) return;
    if (mounted) {
      wasMounted.current = true;
      if (!open && !closing.current && sheet.current) {
        closing.current = true;
        sheet.current.close();
      }
    } else if (open) {
      setMounted(true);
    } else if (wasMounted.current) {
      wasMounted.current = false;
      notifyClosed();
    }
  }, [anchor, mounted, open]);

  if (anchor) return <Popover {...props} anchor={anchor} />;
  if (!mounted) return null;

  const workspace = variant === 'workspace';
  const fixed = workspace || tall;
  const requestClose = () => { if (dismissible) onClose(); };
  return (
    <BottomSheet ref={sheet} snapPoints={fixed ? FULL : undefined} enablePanDownToClose={dismissible}
      backgroundStyle={{ backgroundColor: p.background }}
      onDismiss={() => {
        const requestedClose = closing.current;
        closing.current = false;
        setMounted(false);
        if (open && !requestedClose) onClose();
      }}>
      {/* A sheet that fits its content never grows past the screen: the body scrolls, the title and footer stay. */}
      <View style={fixed ? { flex: 1 } : { maxHeight: height - top - 56 }} accessibilityViewIsModal accessibilityLabel={title}>
        <SheetHeader title={title} heading={heading} dismissible={dismissible} closeLabel={closeLabel} onClose={requestClose} style={headerStyle} />
        <ScrollView style={fixed ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive"
          contentContainerStyle={[sheetBody.body, workspace && sheetBody.workspace, { paddingBottom: footer ? 16 : 16 + bottom }, bodyStyle]}>
          {children}
        </ScrollView>
        {!!footer && <SheetFooter style={footerStyle} bottomInset={bottom}>{footer}</SheetFooter>}
      </View>
    </BottomSheet>
  );
}
