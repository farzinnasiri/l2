import { X } from 'lucide-react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/theme/appearance';
import { space } from '@/theme/tokens';
import { IconButton, Label } from './ui';

/** The title row shared by every sheet and dialog. */
export function SheetHeader({ title, heading, dismissible, closeLabel, onClose, style, closeRef }: {
  title: string;
  heading?: ReactNode;
  dismissible: boolean;
  closeLabel?: string;
  onClose: () => void;
  style?: StyleProp<ViewStyle>;
  closeRef?: Ref<ComponentRef<typeof Pressable>>;
}) {
  return <View style={[styles.header, Boolean(heading) && styles.customHeader, style]}>
    <View style={styles.heading}>{heading ?? <Label variant="heading">{title}</Label>}</View>
    {dismissible
      ? <IconButton ref={closeRef} icon={X} label={closeLabel ?? `Close ${title}`} onPress={onClose} size={19} />
      : <View style={styles.closeSpace} />}
  </View>;
}

export function SheetFooter({ children, style, bottomInset = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; bottomInset?: number }) {
  const p = useColors();
  return <View style={[styles.footer, style, { borderColor: p.border, paddingBottom: space.md + bottomInset }]}>{children}</View>;
}

export const sheetBody = StyleSheet.create({
  body: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
  workspace: { alignSelf: 'center', width: '100%', maxWidth: 840, paddingHorizontal: space.lg + space.xs },
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.sm - 2, paddingTop: space.xs },
  customHeader: { alignItems: 'flex-start' },
  heading: { flex: 1, paddingVertical: 6 },
  closeSpace: { width: 44, height: 44 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.lg, gap: space.sm },
});
