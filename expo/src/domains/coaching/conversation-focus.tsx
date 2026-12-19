import { useAction, useMutation, useQuery } from 'convex/react';
import { BookOpen, Bookmark, Pencil, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { FunctionReturnType } from 'convex/server';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { ReadingText } from '@/domains/reading/reading-text';
import { readingFromDoc } from '@/domains/reading/projections';
import { CONVERSATION_FOCUS_LIMITS } from '@shared/coaching/policy';
import type { ReadingLabPassage } from './reading-lab';

export type Focus = NonNullable<FunctionReturnType<typeof api.domains.coaching.interface.getConversationFocus>>;

export function FocusedReading({ profileId, sessionId, focus, onClose, onPassage }: {
  profileId: Id<'learningProfiles'>;
  sessionId: Id<'coachSessions'>;
  focus: Extract<Focus, { kind: 'reading' }>;
  onClose: () => void;
  onPassage: (text: string) => void;
}) {
  const colors = useColors();
  const doc = useQuery(api.domains.reading.interface.get, { id: focus.readingId, learningProfileId: profileId });
  const setFocus = useMutation(api.domains.coaching.interface.setConversationFocus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState<string>();
  const lock = useRef(false);
  async function attachPassage({ text, context }: ReadingLabPassage) {
    if (lock.current) return;
    const limit = CONVERSATION_FOCUS_LIMITS;
    if (text.trim().split(/\s+/).length > limit.maxSelectedPassageWords || text.length > limit.maxSelectedPassageChars) {
      setError(`Choose a passage of up to ${limit.maxSelectedPassageWords} words.`);
      return;
    }
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      await setFocus({ coachSessionId: sessionId, focus: {
        kind: 'reading', source: 'reading_selection', readingId: focus.readingId, selectedText: text, contextSentence: context,
      } });
      setAccepted(text);
    } catch {
      setError('Couldn’t add this passage. Select it again to retry.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return <Sheet open={accepted === undefined} title={focus.title} variant="adaptive" maxWidth={768}
    dismissible={!saving} onClose={() => { if (!lock.current) onClose(); }}
    onClosed={() => { if (accepted) { onClose(); onPassage(accepted); } }}>
    {doc === undefined ? <ActivityIndicator color={colors.accent} />
      : !doc || doc.isDeleted ? <Label variant="muted">This Reading is unavailable.</Label>
        : <ReadingText paragraphs={readingFromDoc(doc).paragraphs} variant="article" translated={false}
          learningProfileId={profileId} startIndex={0} onSelect={() => setError('')} onDiscuss={selection => void attachPassage(selection)} />}
    {saving && <Label accessibilityLiveRegion="polite">Adding the passage…</Label>}
    {!!error && <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label>}
  </Sheet>;
}

export function ConversationFocus({ coachSessionId, focus, allowed, busy, onChange, onOpenReading }: {
  coachSessionId: Id<'coachSessions'>;
  focus: Focus;
  allowed: boolean;
  busy: boolean;
  onChange?: () => void;
  onOpenReading?: () => void;
}) {
  const colors = useColors();
  const open = useAction(api.domains.coaching.actions_interface.openFocusedGeneral);
  const remove = useMutation(api.domains.coaching.interface.removeConversationFocus);
  const dismiss = useMutation(api.domains.coaching.interface.dismissFocusedOpening);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(false);
  const requestedOpening = useRef(false);

  useEffect(() => {
    if (!allowed || !focus.available || focus.openingStatus !== 'pending') return;
    const request = () => { void open({ coachSessionId }).catch(() => setError(true)); };
    if (!requestedOpening.current) {
      requestedOpening.current = true;
      request();
    }
    const retry = setInterval(request, CONVERSATION_FOCUS_LIMITS.openingClaimLeaseMs + 1_000);
    return () => clearInterval(retry);
  }, [allowed, coachSessionId, focus.available, focus.openingStatus, open]);

  async function apply(action: 'open' | 'remove' | 'dismiss') {
    if (working) return;
    setWorking(true);
    setError(false);
    try { await (action === 'open' ? open : action === 'remove' ? remove : dismiss)({ coachSessionId }); }
    catch { setError(true); }
    finally { setWorking(false); }
  }
  const openingFailed = focus.openingStatus === 'failed';
  const title = focus.available ? focus.kind === 'reading' ? focus.title
    : focus.terms.map(term => term.term).join(' · ') || focus.labels.join(' · ') : 'This material is unavailable.';
  return (
    <View style={{ gap: 4 }}>
      {focus.available && focus.openingStatus === 'pending' && !error && <Label variant="caption" accessibilityLiveRegion="polite">L2 is preparing an opening…</Label>}
      {(openingFailed || error) && <View style={styles.actions}>
        <Label variant="caption" style={styles.fill} color={colors.danger}>{openingFailed ? 'L2 couldn’t begin this conversation.' : 'Couldn’t update the Conversation Focus.'}</Label>
        {(openingFailed || focus.openingStatus === 'pending') && <>
          <Button label="Retry" variant="ghost" disabled={working || busy || !allowed} onPress={() => void apply('open')} />
          <Button label="I’ll start" variant="ghost" disabled={working || busy || !allowed} onPress={() => void apply('dismiss')} />
        </>}
      </View>}
      <View style={styles.focusRow}>
        {onOpenReading ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${title}`}
          disabled={working || busy || !allowed} onPress={onOpenReading} style={[styles.focusRow, styles.fill]}>
          <BookOpen size={16} color={colors.accent} />
          <Label variant="caption" color={colors.accent} style={styles.fill} numberOfLines={1}>{title}</Label>
        </Pressable> : <>
          <Bookmark size={16} color={colors.muted} />
          <Label variant="caption" style={styles.fill} numberOfLines={1}>{title}</Label>
        </>}
        {onChange && <IconButton icon={Pencil} label="Change Conversation Focus" size={16} disabled={working || busy} onPress={onChange} />}
        <IconButton icon={X} label="Remove Conversation Focus" size={16} disabled={working || busy} onPress={() => void apply('remove')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  focusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
