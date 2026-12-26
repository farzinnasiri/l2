import { useMutation, usePaginatedQuery } from 'convex/react';
import { useEffect, useEffectEvent, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { AudioLines, BookOpen, Bookmark, Image, MessageCircle, MessagesSquare, Target, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, useColors } from '@/components/ui';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { useL2 } from '@/shell/l2-provider';
import { Sheet, type SheetAnchor } from '@/components/sheet';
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

export function CoachHistory({ open, learningProfileId, onClose, onOpen, onRemoved, trigger, anchor }: {
  open: boolean;
  learningProfileId: Id<'learningProfiles'>;
  onClose: () => void;
  onOpen: (coachSessionId: Id<'coachSessions'>) => void;
  onRemoved?: (coachSessionId: Id<'coachSessions'>) => void;
  trigger?: RefObject<ComponentRef<typeof View> | null>;
  anchor?: SheetAnchor;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const { results, status, loadMore } = usePaginatedQuery(api.domains.coaching.interface.listHistory,
    { learningProfileId }, { initialNumItems: PAGE_SIZE });
  const removeFromHistory = useMutation(api.domains.coaching.interface.removeFromHistory);
  const [removed, setRemoved] = useState<ReadonlySet<string>>(() => new Set());
  const sessions = removed.size ? results.filter(item => !removed.has(item.coachSession.id)) : results;
  const swipe = !trigger && !anchor;
  function remove(id: Id<'coachSessions'>) {
    setRemoved(current => new Set(current).add(id));
    onRemoved?.(id);
    void removeFromHistory({ coachSessionId: id }).catch(() => setRemoved(current => {
      const next = new Set(current);
      next.delete(id);
      return next;
    }));
  }
  const loadMoreWhenAPageComesBackShort = useEffectEvent(() => loadMore(PAGE_SIZE));
  useEffect(() => {
    if (open && status === 'CanLoadMore' && sessions.length < PAGE_SIZE) loadMoreWhenAPageComesBackShort();
  }, [open, status, sessions.length]);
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
      const kind = reading || coachSession.mode === 'reading_lab' ? 'Reading Lab'
        : mode ? structuredTitles[mode] : focused?.kind === 'reading' ? 'Conversation · Reading'
          : focused?.kind === 'terms' ? 'Conversation · Your words' : 'Conversation';
      let name: string | null | undefined;
      let state: string | null = null;
      if (reading) {
        name = reading.title ?? reading.topic ?? 'Today’s news';
        state = reading.status === 'failed' ? 'Try again' : reading.status !== 'ready' ? 'L2 is writing it…'
          : reading.estimatedReadTime ? `${Math.max(1, Math.round(reading.estimatedReadTime / 60))} min read` : null;
      } else if (item.roleplaySession) {
        const { status, title: scene, setting } = item.roleplaySession;
        name = scene ?? 'Your roleplay';
        state = status === 'failed' ? 'Try again' : status === 'draft' ? 'L2 is setting the scene…' : setting ?? null;
      } else if (item.guidedLearningSession) {
        const { status, targetLabel } = item.guidedLearningSession;
        name = targetLabel;
        state = status === 'failed' ? 'Try again' : status === 'starting' ? 'L2 is getting it ready…'
          : status === 'active' || status === 'paused' ? 'Carry on' : 'Finished';
      } else if (item.sceneDescriptionSession) {
        const { status, title: scene } = item.sceneDescriptionSession;
        name = scene;
        state = status === 'failed' ? 'Try again' : status === 'ready' ? 'Ready' : status === 'completed' ? 'Finished' : 'L2 is drawing it…';
      } else if (item.speakingSession) {
        const { finalUsageSeconds: seconds, source, mode: speakingMode } = item.speakingSession;
        name = speakingMode === 'planned_practice' ? 'Speaking practice' : 'Open conversation';
        state = source === 'external' ? 'Imported' : seconds === undefined ? null
          : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
      } else if (focused?.kind === 'reading') {
        name = focused.title;
        state = focusLanguage;
      } else if (focused?.kind === 'terms') {
        const labels = focused.labels.length ? focused.labels : focused.terms.map(term => term.term);
        name = labels.slice(0, 3).join(' · ') + (labels.length > 3 ? ` +${labels.length - 3}` : '');
        state = focusLanguage;
      } else {
        name = item.learnerOpening;
      }
      const title = name || kind;
      const detail = [name ? kind : null, state].filter(Boolean).join(' · ') || `${coachSession.turnCount} ${coachSession.turnCount === 1 ? 'turn' : 'turns'}`;
      const Icon = mode === 'roleplay' ? MessagesSquare : mode === 'guided_learning' ? Target
        : mode === 'scene_description' ? Image : mode === 'speaking' ? AudioLines
          : reading || focused?.kind === 'reading' ? BookOpen : focused?.kind === 'terms' ? Bookmark : MessageCircle;
      const date = historyDate(coachSession.updatedAt);
      return <View key={coachSession.id}>
        {(index === 0 || date !== historyDate(sessions[index - 1].coachSession.updatedAt)) && (
          <Label variant="caption" style={styles.group}>{date}</Label>
        )}
        <HistoryRow swipe={swipe} title={title} onDelete={() => remove(coachSession.id)}>
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: !available }} disabled={!available}
            onPress={() => onOpen(coachSession.id)} style={styles.open}>
            <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}><Icon size={17} color={colors.accent} /></View>
            <View style={styles.copy}>
              <View style={styles.titleRow}>
                <Label numberOfLines={1} style={styles.title}>{title}</Label>
                <Label variant="caption" numberOfLines={1}>{clock.format(coachSession.updatedAt)}</Label>
              </View>
              <Label variant="caption" numberOfLines={1}>{detail}</Label>
            </View>
          </Pressable>
        </HistoryRow>
      </View>;
    })}
    {(status === 'CanLoadMore' || status === 'LoadingMore') && <View style={styles.loadMore}>
      <Button label="Load more" variant="secondary" disabled={status === 'LoadingMore'} onPress={() => loadMore(PAGE_SIZE)} />
      {status === 'LoadingMore' && <ActivityIndicator accessibilityLabel="Loading more sessions" color={colors.accent} />}
    </View>}
  </>;
  if (anchor) return <Sheet open={open} anchor={anchor} anchorWidth={380} title="Session history" onClose={onClose} bodyStyle={styles.list} focusClose>
    {content}
  </Sheet>;
  return trigger ? <HomeHeaderOverlay kind="history" trigger={trigger} open={open} title="Session history" onClose={onClose}>
    <View style={styles.list}>{content}</View>
  </HomeHeaderOverlay> : <Sheet open={open} variant="adaptive" maxWidth={512} title="Session history" onClose={onClose} bodyStyle={styles.list} sound={false}>
    {content}
  </Sheet>;
}

function HistoryRow({ swipe, title, onDelete, children }: { swipe: boolean; title: string; onDelete: () => void; children: ReactNode }) {
  const colors = useColors();
  const [hovered, setHovered] = useState(false);
  const [deleteHovered, setDeleteHovered] = useState(false);
  if (swipe) {
    return <Swipeable friction={1.6} rightThreshold={44} overshootRight={false} renderRightActions={() => (
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${title}`} onPress={onDelete}
        style={[styles.swipeDelete, { backgroundColor: colors.danger }]}>
        <Trash2 size={18} color="#fff" />
        <Label color="#fff" variant="caption" style={styles.swipeLabel}>Delete</Label>
      </Pressable>
    )}>
      <View style={[styles.item, styles.swipeRow, { backgroundColor: colors.background }]}>{children}</View>
    </Swipeable>;
  }
  const hover = Platform.OS === 'web' ? { onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) } : {};
  return <View {...hover} style={[styles.item, { backgroundColor: hovered ? colors.mutedSurface : undefined }]}>
    {children}
    <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${title}`} onPress={onDelete}
      onHoverIn={() => setDeleteHovered(true)} onHoverOut={() => setDeleteHovered(false)}
      style={[styles.delete, { opacity: hovered ? 1 : .55, backgroundColor: deleteHovered ? colors.danger + '1a' : undefined }]}>
      <Trash2 size={16} color={deleteHovered ? colors.danger : colors.muted} />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  loadMore: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 4 },
  group: { paddingHorizontal: 6, paddingTop: 12, fontFamily: 'Inter-SemiBold' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 16 },
  open: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8 },
  delete: { width: 36, height: 36, marginRight: 6, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swipeDelete: { width: 84, marginLeft: 8, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 2 },
  swipeRow: { borderRadius: 0 },
  swipeLabel: { fontFamily: 'Inter-SemiBold' },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20, flexShrink: 1 },
});
