import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import { Bookmark, CornerUpLeft, X } from 'lucide-react-native';
import { useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Id } from '@backend/_generated/dataModel';
import { Label, useColors } from '@/components/ui';
import { bringIntoTalkItems, CoachAttachmentPreview, handImagesToChat, MAX_COACH_ATTACHMENTS, useCoachAttachments } from '@/domains/coaching/coach-attachments';
import { ConversationFocusPicker } from '@/domains/coaching/conversation-focus-picker';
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
  const { profile } = useL2();
  if (!composer.open || !profile) return null;
  return <Composer replyTo={composer.replyTo} profileId={profile.learningProfileId} language={LANGUAGES[profile.learningLanguage].label} />;
}

type Focus = { coachSessionId: Id<'coachSessions'>; label: string };

function Composer({ replyTo, profileId, language }: { replyTo?: ReplyTo; profileId: Id<'learningProfiles'>; language: string }) {
  const p = useColors();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [focus, setFocus] = useState<Focus | null>(null);
  const [choosingFocus, setChoosingFocus] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const sent = useRef(false);
  const attachments = useCoachAttachments(profileId);
  const ready = text.trim().length > 0 || attachments.images.length > 0;
  const coachSessionId = focus?.coachSessionId ?? replyTo?.coachSessionId;

  function close() {
    haptic('selection');
    closeComposer();
  }

  function send() {
    const content = text.trim();
    if (!ready || attachments.busy || sent.current) return;
    sent.current = true;
    haptic('soft');
    handImagesToChat(attachments.images);
    closeComposer();
    router.push({ pathname: '/chat', params: { chatDraft: content, chatSend: '1', ...(coachSessionId ? { coachSessionId } : {}) } });
  }

  async function bringIn(id: string) {
    if (id === 'focus') { setChoosingFocus(true); return; }
    await attachments.pick(id === 'camera' ? 'camera' : 'library');
    input.current?.focus();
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
        {focus && <View style={[styles.quote, { backgroundColor: p.card }]}>
          <Bookmark size={14} color={p.accent} />
          <Label variant="caption" numberOfLines={1} style={styles.fill}>{focus.label}</Label>
          <Pressable accessibilityRole="button" accessibilityLabel="Remove the Conversation Focus" hitSlop={12}
            onPress={() => setFocus(null)}><X size={14} color={p.muted} /></Pressable>
        </View>}
        {(attachments.images.length > 0 || !!attachments.error) && <View style={[styles.images, { backgroundColor: p.card }]}>
          <CoachAttachmentPreview attachments={attachments} />
        </View>}
        <PhoneComposerRow plusLabel="Add photos or a Conversation Focus" plusMenu={{
          items: bringIntoTalkItems({ images: true, focus: !replyTo && !focus,
            full: attachments.images.length >= MAX_COACH_ATTACHMENTS || attachments.busy }),
          onSelect: id => void bringIn(id),
        }}>
          <TextInput ref={input} autoFocus multiline value={text} onChangeText={setText} maxLength={4000}
            placeholder={`Say anything in ${language}…`} placeholderTextColor={p.muted}
            accessibilityLabel="Message L2" style={[phoneComposerText, styles.input, { color: p.text }]} />
          <PhoneSend visible={ready} enabled={ready && !attachments.busy} onPress={send} />
        </PhoneComposerRow>
      </Animated.View>
    </KeyboardStickyView>
    <ConversationFocusPicker open={choosingFocus} profileId={profileId} sessionId={null} focus={null}
      onClose={() => setChoosingFocus(false)} onClosed={() => input.current?.focus()}
      onCreated={(id, label) => setFocus({ coachSessionId: id, label })} />
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  dock: { position: 'absolute', left: 12, right: 12 },
  stack: { gap: 8 },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%',
    borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  input: { flex: 1, minWidth: 0, maxHeight: 132 },
  images: { alignSelf: 'flex-start', borderRadius: 18, paddingBottom: 8, paddingRight: 8 },
});
