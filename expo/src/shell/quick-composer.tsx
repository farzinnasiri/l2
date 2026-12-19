import { useRouter } from 'expo-router';
import { Bookmark, CornerUpLeft, X } from 'lucide-react-native';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Id } from '@backend/_generated/dataModel';
import { Label, useColors } from '@/components/ui';
import { bringIntoTalkItems, type BringIntoTalk, CoachAttachmentPreview, handImagesToChat, MAX_COACH_ATTACHMENTS, useCoachAttachments } from '@/domains/coaching/coach-attachments';
import { CoachComposer, type ComposerHandle } from '@/domains/coaching/coach-composer';
import { ConversationFocusPicker } from '@/domains/coaching/conversation-focus-picker';
import { haptic } from '@/platform/haptics';
import { KeyboardStickyView } from '@/platform/keyboard/keyboard';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES } from '@shared/learning-profile/languages';

type ReplyTo = { coachSessionId: Id<'coachSessions'>; text: string };
type ComposerState = { open: boolean; replyTo?: ReplyTo; bringIn?: BringIntoTalk; dictate?: boolean };

let state: ComposerState = { open: false };
const listeners = new Set<() => void>();
const emit = (next: ComposerState) => { state = next; listeners.forEach(listener => listener()); };

export function openComposer({ replyTo, bringIn, dictate }: { replyTo?: ReplyTo; bringIn?: BringIntoTalk; dictate?: boolean }) {
  emit({ open: true, replyTo, bringIn, dictate });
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
  return <Composer replyTo={composer.replyTo} startWith={composer.bringIn} dictate={composer.dictate} profileId={profile.learningProfileId} language={LANGUAGES[profile.learningLanguage].label} />;
}

type Focus = { coachSessionId: Id<'coachSessions'>; label: string };

function Composer({ replyTo, startWith, dictate, profileId, language }: {
  replyTo?: ReplyTo; startWith?: BringIntoTalk; dictate?: boolean; profileId: Id<'learningProfiles'>; language: string;
}) {
  const p = useColors();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [focus, setFocus] = useState<Focus | null>(null);
  const [choosingFocus, setChoosingFocus] = useState(false);
  const input = useRef<ComposerHandle>(null);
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
        {(attachments.images.length > 0 || !!attachments.error) && <View style={[styles.images, { backgroundColor: p.card }]}>
          <CoachAttachmentPreview attachments={attachments} />
        </View>}
        <CoachComposer ref={input} maxLength={4000} autoFocus={!startWith && !dictate} dictateOnOpen={dictate} value={text} onChange={setText} onSend={send}
          disabled={attachments.busy} hasAttachments={!!attachments.images.length} placeholder={`Say anything in ${language}…`}
          attachMenu={{
            items: bringIntoTalkItems({ images: true, focus: !replyTo && !focus,
              full: attachments.images.length >= MAX_COACH_ATTACHMENTS || attachments.busy }),
            onSelect: id => void bringIn(id),
          }} />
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
  images: { alignSelf: 'flex-start', borderRadius: 18, paddingBottom: 8, paddingRight: 8 },
});
