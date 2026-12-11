import { useRouter } from 'expo-router';
import { Bookmark, CornerUpLeft, X } from 'lucide-react-native';
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Id } from '@backend/_generated/dataModel';
import { liquidGlass } from '@/components/glass';
import { Label, useColors } from '@/components/ui';
import { bringIntoTalkItems, type BringIntoTalk, CoachAttachmentPreview, handImagesToChat, MAX_COACH_ATTACHMENTS, useCoachAttachments } from '@/domains/coaching/coach-attachments';
import { CoachDictation } from '@/domains/coaching/coach-dictation';
import { ConversationFocusPicker } from '@/domains/coaching/conversation-focus-picker';
import { PHONE_COMPOSER_HEIGHT, PhoneComposerRow, PhoneSend, phoneComposerText } from '@/domains/coaching/phone-composer';
import { haptic } from '@/platform/haptics';
import { KeyboardStickyView } from '@/platform/keyboard/keyboard';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';

/**
 * The quick composer: tap the L2 bar (or Reply on Today) and the tab bar folds away while the bar becomes a
 * composer above the keyboard. Sending opens Chat with the message on its way.
 */
type ReplyTo = { coachSessionId: Id<'coachSessions'>; text: string };
type ComposerState = { open: boolean; replyTo?: ReplyTo; bringIn?: BringIntoTalk };

let state: ComposerState = { open: false };
const listeners = new Set<() => void>();
const emit = (next: ComposerState) => { state = next; listeners.forEach(listener => listener()); };

/** `bringIn` is what the L2 bar's + picked: the composer opens with that picker already up. */
export function openComposer({ replyTo, bringIn }: { replyTo?: ReplyTo; bringIn?: BringIntoTalk }) {
  emit({ open: true, replyTo, bringIn });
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
  return <Composer replyTo={composer.replyTo} startWith={composer.bringIn} profileId={profile.learningProfileId} language={LANGUAGES[profile.learningLanguage].label} />;
}

type Focus = { coachSessionId: Id<'coachSessions'>; label: string };

function Composer({ replyTo, startWith, profileId, language }: {
  replyTo?: ReplyTo; startWith?: BringIntoTalk; profileId: Id<'learningProfiles'>; language: string;
}) {
  const p = useColors();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [focus, setFocus] = useState<Focus | null>(null);
  const [choosingFocus, setChoosingFocus] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [micError, setMicError] = useState('');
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
    if (!ready || attachments.busy || dictating || sent.current) return;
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

  const startedWith = useRef(false);
  useEffect(() => {
    if (!startWith || startedWith.current) return;
    startedWith.current = true;
    void bringIn(startWith);
  });

  return <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the composer" onPress={close}
        style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? '#0000008c' : '#0d101352' }]} />
    </Animated.View>
    {/* The same glass row as the L2 bar it replaces and the composer in Chat. Glass never sits over a blur or inside
        a fade, since iOS drops the material in both; a tint keeps a card title behind it from reading through. */}
    <KeyboardStickyView style={[styles.dock, { bottom: Math.max(bottom, 12) }]} offset={{ opened: Math.max(bottom, 12) - 8 }}>
      <View style={styles.stack}>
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
        {!!micError && <View style={[styles.quote, { backgroundColor: p.card }]}>
          <Label variant="caption" color={p.danger} accessibilityLiveRegion="polite" style={styles.fill}>{micError}</Label>
        </View>}
        {(attachments.images.length > 0 || !!attachments.error) && <View style={[styles.images, { backgroundColor: p.card }]}>
          <CoachAttachmentPreview attachments={attachments} />
        </View>}
        <PhoneComposerRow tint={liquidGlass ? p.card + '8c' : undefined} plusLabel="Add photos or a Conversation Focus" plusMenu={{
          items: bringIntoTalkItems({ images: true, focus: !replyTo && !focus,
            full: attachments.images.length >= MAX_COACH_ATTACHMENTS || attachments.busy }),
          onSelect: id => void bringIn(id),
        }}>
          {!dictating && <TextInput ref={input} autoFocus={!startWith} multiline value={text} onChangeText={setText} maxLength={4000}
            placeholder={`Say anything in ${language}…`} placeholderTextColor={p.muted}
            accessibilityLabel="Message L2" style={[phoneComposerText, styles.input, { color: p.text }]} />}
          <View style={[styles.actions, dictating && styles.fill]}>
            <CoachDictation disabled={attachments.busy} expanded={dictating} onBusy={setDictating} onError={setMicError}
              onText={spoken => setText(current => [current.trimEnd(), spoken].filter(Boolean).join(' ').slice(0, 4000))} />
            {!dictating && <PhoneSend visible={ready} enabled={ready && !attachments.busy} onPress={send} />}
          </View>
        </PhoneComposerRow>
      </View>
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
  actions: { flexDirection: 'row', alignItems: 'flex-end', minHeight: PHONE_COMPOSER_HEIGHT },
  images: { alignSelf: 'flex-start', borderRadius: 18, paddingBottom: 8, paddingRight: 8 },
});
