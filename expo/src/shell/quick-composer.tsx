import { GlassContainer, GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { usePathname, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ArrowUp, CornerUpLeft } from 'lucide-react-native';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Id } from '@backend/_generated/dataModel';
import { Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { KeyboardStickyView } from '@/platform/keyboard/keyboard';
import { useL2 } from '@/shell/l2-provider';
import { nativeTabs, tabForPath } from '@/shell/navigation';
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
  const path = usePathname();
  const { profile } = useL2();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const sent = useRef(false);
  const tab = nativeTabs.find(item => item.name === tabForPath(path)) ?? nativeTabs[0];
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'Italian';
  const glass = isLiquidGlassAvailable();
  const surface = glass ? undefined : { backgroundColor: p.card, borderColor: p.border, borderWidth: StyleSheet.hairlineWidth };
  const ready = text.trim().length > 0;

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
    router.push({ pathname: '/chat', params: {
      chatDraft: content, chatSend: '1', ...(replyTo ? { coachSessionId: replyTo.coachSessionId } : {}),
    } });
  }

  return <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the composer" onPress={close}
        style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? '#00000066' : '#0d101329' }]} />
    </Animated.View>
    <KeyboardStickyView style={[styles.dock, { bottom: Math.max(bottom, 12) }]} offset={{ opened: Math.max(bottom, 12) - 8 }}>
      <Animated.View entering={FadeInDown.springify().damping(18).mass(0.7)}>
        <GlassContainer spacing={12} style={styles.row}>
          <GlassView isInteractive style={[styles.tab, surface]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${tab.label}`} onPress={close} hitSlop={6} style={styles.tabHit}>
              <SymbolView name={tab.sf.selected} size={24} tintColor={p.accent} />
            </Pressable>
          </GlassView>
          <GlassView style={[styles.box, surface]}>
            {replyTo && <View style={[styles.quote, { backgroundColor: p.text + '0d' }]}>
              <CornerUpLeft size={14} color={p.accent} />
              <Label variant="caption" numberOfLines={1} style={styles.fill}>Replying to L2: {replyTo.text}</Label>
            </View>}
            <View style={styles.inputRow}>
              <TextInput autoFocus multiline value={text} onChangeText={setText} maxLength={4000}
                placeholder={`Say anything in ${language}…`} placeholderTextColor={p.muted}
                accessibilityLabel="Message L2" style={[styles.input, { color: p.text }]} />
              <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!ready} onPress={send} hitSlop={6}
                style={({ pressed }) => [styles.send, { backgroundColor: ready ? p.accent : p.text + '1f', transform: [{ scale: pressed ? .92 : 1 }] }]}>
                <ArrowUp size={20} strokeWidth={2.6} color={ready ? p.onAccent : p.muted} />
              </Pressable>
            </View>
          </GlassView>
        </GlassContainer>
      </Animated.View>
    </KeyboardStickyView>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  dock: { position: 'absolute', left: 12, right: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  tab: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden' },
  tabHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  box: { flex: 1, minHeight: 52, borderRadius: 26, paddingLeft: 16, paddingRight: 7, paddingVertical: 7, gap: 6, overflow: 'hidden' },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, marginRight: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 38, maxHeight: 132, paddingTop: 9, paddingBottom: 8, fontFamily: 'Inter-Regular', fontSize: 17, lineHeight: 22 },
  send: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
