import { ArrowUp, Minimize2 } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleButton, Label, useColors } from '@/components/ui';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';

/** Lines of draft after which the phone composer offers to open the draft full screen. */
export const LINES_BEFORE_EXPANDING = 4;

/**
 * A long draft, opened full screen on a phone: the whole message in view, scrolling, with returns where you put
 * them. Collapsing keeps the draft in the composer; Send sends it from here.
 */
export function ExpandedDraft({ open, value, placeholder, maxLength, canSend, onChange, onCollapse, onSend }: {
  open: boolean; value: string; placeholder: string; maxLength: number; canSend: boolean;
  onChange: (text: string) => void; onCollapse: () => void; onSend: () => void;
}) {
  const p = useColors();
  const { top, bottom } = useSafeAreaInsets();
  return <Modal visible={open} animationType="slide" onRequestClose={onCollapse}>
    <View style={[styles.screen, { backgroundColor: p.background, paddingTop: top + 8 }]}>
      <View style={styles.header}>
        <CircleButton label="Back to the conversation" icon={Minimize2} onPress={onCollapse} />
        <Label variant="heading" style={styles.title}>Your message</Label>
        <Pressable accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !canSend }}
          disabled={!canSend} onPress={onSend} hitSlop={6}
          style={({ pressed }) => [styles.send, { backgroundColor: canSend ? p.accent : p.text + '1f', transform: [{ scale: pressed ? .92 : 1 }] }]}>
          <ArrowUp size={20} strokeWidth={2.6} color={canSend ? p.onAccent : p.muted} />
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior="padding" style={styles.body}>
        <TextInput autoFocus multiline scrollEnabled value={value} onChangeText={onChange} maxLength={maxLength}
          placeholder={placeholder} placeholderTextColor={p.muted} accessibilityLabel="Your message"
          style={[styles.input, { color: p.text, paddingBottom: bottom + 16 }]} />
      </KeyboardAvoidingView>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingBottom: 8 },
  title: { flex: 1, textAlign: 'center' },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  body: { flex: 1 },
  input: { flex: 1, fontFamily: 'Inter-Regular', fontSize: 17, lineHeight: 24, paddingHorizontal: 20, paddingTop: 8, textAlignVertical: 'top' },
});
