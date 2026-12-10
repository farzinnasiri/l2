import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import { CornerUpLeft } from 'lucide-react-native';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Id } from '@backend/_generated/dataModel';
import { Label, useColors } from '@/components/ui';
import { PhoneComposerRow, PhoneSend, phoneComposerText } from '@/domains/coaching/phone-composer';
import { haptic } from '@/platform/haptics';
import { KeyboardStickyView } from '@/platform/keyboard/keyboard';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';

/**
 * The quick composer: tap the L2 bar (or Reply on Today) and the tab bar folds away while the bar becomes a
 * composer above the keyboard. Sending opens Chat with the message on its way.
 */
type ReplyTo = { coachSessionId: Id<'coachSessions'>; text: string };
type ComposerState = { open: boolean; replyTo?: ReplyTo };

let state: ComposerState = { open: false };
const listeners = new Set<() => void>();
const emit = (next: ComposerState) => { state = next; listeners.forEach(listener => listener()); };

export function openComposer({ replyTo }: { replyTo?: ReplyTo }) {
  emit({ open: true, replyTo });
}

export function closeComposer() {
  if (state.open) emit({ open: false });
}

export function useQuickComposer() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => state, () => state);
}

export function QuickComposer() {
  const composer = useQuickComposer();
  if (!composer.open) return null;
  return <Composer replyTo={composer.replyTo} />;
}

function Composer({ replyTo }: { replyTo?: ReplyTo }) {
  const p = useColors();
  const router = useRouter();
  const { profile } = useL2();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const sent = useRef(false);
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'Italian';
  const ready = text.trim().length > 0;
  const session = replyTo ? { coachSessionId: replyTo.coachSessionId } : {};

  function close() {
    haptic('selection');
    closeComposer();
  }

  function send() {
    const content = text.trim();
    if (!content || sent.current) return;
    sent.current = true;
    haptic('soft');
    closeComposer();
    router.push({ pathname: '/chat', params: { chatDraft: content, chatSend: '1', ...session } });
  }

  // Images, the camera and a Conversation Focus live in Chat; + takes what's written there and opens that menu.
  function attach() {
    if (sent.current) return;
    sent.current = true;
    haptic('light');
    closeComposer();
    const content = text.trim();
    router.push({ pathname: '/chat', params: { attach: '1', ...(content ? { chatDraft: content } : {}), ...session } });
  }

  return <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
      {Platform.OS !== 'web' && <BlurView tint={p.dark ? 'dark' : 'light'} intensity={40} style={StyleSheet.absoluteFill} />}
      <Pressable accessibilityRole="button" accessibilityLabel="Close the composer" onPress={close}
        style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? '#0000008c' : '#0d101352' }]} />
    </Animated.View>
    {/* The same glass row as the L2 bar it replaces and the composer in Chat. Liquid Glass shows what's behind it,
        so Today is blurred under the scrim: a sharp card title would read straight through the text field. */}
    <KeyboardStickyView style={[styles.dock, { bottom: Math.max(bottom, 12) }]} offset={{ opened: Math.max(bottom, 12) - 8 }}>
      <Animated.View entering={FadeIn.duration(200)} style={styles.stack}>
        {replyTo && <View style={[styles.quote, { backgroundColor: p.card }]}>
          <CornerUpLeft size={14} color={p.accent} />
          <Label variant="caption" numberOfLines={1} style={styles.fill}>Replying to L2: {replyTo.text}</Label>
        </View>}
        <PhoneComposerRow onPlus={attach}>
          <TextInput autoFocus multiline value={text} onChangeText={setText} maxLength={4000}
            placeholder={`Say anything in ${language}…`} placeholderTextColor={p.muted}
            accessibilityLabel="Message L2" style={[phoneComposerText, styles.input, { color: p.text }]} />
          <PhoneSend visible={ready} enabled={ready} onPress={send} />
        </PhoneComposerRow>
      </Animated.View>
    </KeyboardStickyView>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  dock: { position: 'absolute', left: 12, right: 12 },
  stack: { gap: 8 },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%',
    borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  input: { flex: 1, minWidth: 0, maxHeight: 132 },
});
