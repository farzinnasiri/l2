import { usePaginatedQuery } from 'convex/react';
import type { ComponentRef, RefObject } from 'react';
import { AudioLines, BookOpen, Bookmark, ChevronRight, Image, MessageCircle, MessagesSquare, Target } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, useColors } from '@/components/ui';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { useL2 } from '@/shell/l2-provider';
import { Sheet } from '@/components/sheet';
import { HomeHeaderOverlay } from './home-header-overlay';
import { structuredMode, structuredTitles } from './structured-model';

const PAGE_SIZE = 12;
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function historyDate(timestamp: number) {
  const date = new Date(timestamp);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Today';
  today.setDate(today.getDate() - 1);
  return date.toDateString() === today.toDateString() ? 'Yesterday' : day.format(date);
}

export function CoachHistory({ open, learningProfileId, onClose, onOpen, trigger }: {
  open: boolean;
  learningProfileId: Id<'learningProfiles'>;
  onClose: () => void;
  onOpen: (coachSessionId: Id<'coachSessions'>) => void;
  trigger?: RefObject<ComponentRef<typeof View> | null>;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const { results, status, loadMore } = usePaginatedQuery(api.domains.coaching.interface.listHistory,
    open ? { learningProfileId } : 'skip', { initialNumItems: PAGE_SIZE });
  const sessions = results;
  const content = <>
    {status === 'LoadingFirstPage' ? <ActivityIndicator color={colors.accent} />
      : !sessions.length && status === 'Exhausted' ? <View style={styles.empty}>
        <Label>No sessions yet</Label>
        <Label variant="muted">Your Readings and conversations will appear here.</Label>
      </View> : null}
    {sessions.map((item, index) => {
      const { coachSession, conversationFocusPreview: focus, readingLabSession: reading } = item;
      const mode = structuredMode(coachSession.mode);
      const available = coachSession.mode === 'general' || coachSession.mode === 'reading_lab' || Boolean(mode);
      const focused = focus;
      const focusLanguage = focused && focused.language !== profile?.learningLanguage ? LANGUAGES[focused.language].label : null;
      const title = reading || coachSession.mode === 'reading_lab' ? 'Reading Lab'
        : mode ? structuredTitles[mode] : focused?.kind === 'reading' ? 'General Conversation · Reading'
          : focused?.kind === 'terms' ? 'General Conversation · Terms' : 'General Conversation';
      let detail: string;
      if (reading) {
        const minutes = reading.estimatedReadTime ? Math.max(1, Math.round(reading.estimatedReadTime / 60)) : null;
        detail = [reading.format, reading.topic || reading.title, minutes && `${minutes} min read`].filter(Boolean).join(' · ');
      } else if (item.roleplaySession) {
        detail = [item.roleplaySession.title, item.roleplaySession.setting].filter(Boolean).join(' · ');
      } else if (item.guidedLearningSession) {
        detail = [item.guidedLearningSession.targetLabel, item.guidedLearningSession.difficulty].filter(Boolean).join(' · ');
      } else if (item.sceneDescriptionSession) {
        detail = [item.sceneDescriptionSession.title, item.sceneDescriptionSession.difficulty, item.sceneDescriptionSession.complexity].filter(Boolean).join(' · ');
      } else if (item.speakingSession) {
        const { finalUsageSeconds: seconds, source, mode: speakingMode } = item.speakingSession;
        const duration = source === 'external' ? 'Imported' : seconds === undefined ? 'Usage pending'
          : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
        detail = [speakingMode === 'planned_practice' ? 'Speaking practice' : 'Open conversation', duration].join(' · ');
      } else if (focused?.kind === 'reading') {
        detail = [focused.title, focusLanguage].filter(Boolean).join(' · ');
      } else if (focused?.kind === 'terms') {
        const labels = focused.labels.length ? focused.labels : focused.terms.map(term => term.term);
        const terms = labels.slice(0, 3).join(' · ') + (labels.length > 3 ? ` +${labels.length - 3}` : '');
        detail = [terms, focusLanguage].filter(Boolean).join(' · ');
      } else {
        detail = `${coachSession.turnCount} ${coachSession.turnCount === 1 ? 'turn' : 'turns'}`;
      }
      const Icon = mode === 'roleplay' ? MessagesSquare : mode === 'guided_learning' ? Target
        : mode === 'scene_description' ? Image : mode === 'speaking' ? AudioLines
          : reading || focused?.kind === 'reading' ? BookOpen : focused?.kind === 'terms' ? Bookmark : MessageCircle;
      const date = historyDate(coachSession.updatedAt);
      return <View key={coachSession.id}>
        {(index === 0 || date !== historyDate(sessions[index - 1].coachSession.updatedAt)) && (
          <Label variant="caption" style={styles.group}>{date}</Label>
        )}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !available }} disabled={!available}
          onPress={() => onOpen(coachSession.id)} style={({ pressed }) => [styles.item, { backgroundColor: pressed ? colors.mutedSurface : undefined }]}>
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}><Icon size={17} color={colors.accent} /></View>
          <View style={styles.copy}>
            <View style={styles.titleRow}>
              <Label numberOfLines={1} style={styles.title}>{title}</Label>
              <Label variant="caption" numberOfLines={1}>{clock.format(coachSession.updatedAt)}</Label>
            </View>
            <Label variant="caption" numberOfLines={1}>{detail}</Label>
          </View>
          {available && <ChevronRight size={16} color={colors.muted} />}
        </Pressable>
      </View>;
    })}
    {(status === 'CanLoadMore' || status === 'LoadingMore') && <View style={styles.loadMore}>
      <Button label="Load more" variant="secondary" disabled={status === 'LoadingMore'} onPress={() => loadMore(PAGE_SIZE)} />
      {status === 'LoadingMore' && <ActivityIndicator accessibilityLabel="Loading more sessions" color={colors.accent} />}
    </View>}
  </>;
  return trigger ? <HomeHeaderOverlay kind="history" trigger={trigger} open={open} title="Session history" onClose={onClose}>
    <View style={styles.list}>{content}</View>
  </HomeHeaderOverlay> : <Sheet open={open} variant="adaptive" maxWidth={512} title="Session history" onClose={onClose} bodyStyle={styles.list} sound={false}>
    {content}
  </Sheet>;
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  loadMore: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 4 },
  group: { paddingHorizontal: 6, paddingTop: 12, fontFamily: 'Inter-SemiBold' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 16 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20, flexShrink: 1 },
});
