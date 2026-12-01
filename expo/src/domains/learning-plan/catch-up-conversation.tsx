import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { MessageCircle, Pause, Play, Settings2 } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { IconButton, Label, useColors } from '@/components/ui';
import { FEATURES } from '@l2/constants/features';
import { catchUpTurnLimit } from '@l2/domains/learning-plan/catch-up';
import { useCatchUpJourney, useServerBoundary } from './use-learning-clock';

const journeyApi = api.domains.learning_plan.catch_up_interface;

export function useCatchUpConversation(coachSessionId: Id<'coachSessions'> | null) {
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey(key => key + 1), []);
  const result = useQuery(journeyApi.forConversation,
    FEATURES.CATCH_UP_JOURNEY_ENABLED && coachSessionId ? { coachSessionId, refreshKey } : 'skip');
  useServerBoundary(result?.nextRefreshAt, refresh);
  return result;
}

export function CatchUpConversationControls({ coachSessionId, onOpenJourney, disabled }: {
  coachSessionId: Id<'coachSessions'>;
  onOpenJourney?: () => void;
  disabled?: boolean;
}) {
  return <ConversationControls key={coachSessionId} coachSessionId={coachSessionId} onOpenJourney={onOpenJourney} disabled={disabled} />;
}

function ConversationControls({ coachSessionId, onOpenJourney, disabled }: {
  coachSessionId: Id<'coachSessions'>;
  onOpenJourney?: () => void;
  disabled?: boolean;
}) {
  const router = useRouter();
  const p = useColors();
  const session = useCatchUpConversation(coachSessionId);
  const journey = useCatchUpJourney(session?.isToday && session.status === 'paused' ? session.learningProfileId : null);
  const pause = useMutation(journeyApi.pauseConversation);
  const resume = useMutation(journeyApi.start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  if (!session) return null;

  const current = session;
  const canResume = journey?.canStart === true && current.isToday && current.status === 'paused' && current.turnCount < catchUpTurnLimit(current.phase);
  async function changeConversation() {
    if (writing.current || disabled) return;
    writing.current = true;
    setBusy(true);
    setError('');
    try {
      if (current.active) await pause({ coachSessionId });
      else await resume({ learningProfileId: current.learningProfileId });
    } catch {
      setError('Could not update this Catch-up. Try again from the Journey.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  const description = current.active ? current.phase === 'recap' ? 'One last recap' : undefined
    : current.status === 'paused' && current.isToday ? 'Paused' : undefined;

  return <View style={{ gap: 5 }}>
    <View style={[styles.controls, { backgroundColor: p.mutedSurface }]}>
      <MessageCircle size={15} color={p.accent} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Label style={styles.title}>Catch-up</Label>
        {description && <Label variant="caption">{description}</Label>}
      </View>
      {(current.active || canResume) && <IconButton icon={current.active ? Pause : Play} label={current.active ? 'Pause catch-up' : 'Resume catch-up'}
        size={16} disabled={busy || disabled} onPress={() => void changeConversation()} />}
      <IconButton icon={Settings2} label="View Catch-up Journey" size={16} disabled={busy || disabled}
        onPress={onOpenJourney ?? (() => router.push({ pathname: '/catch-up', params: { catchUpProfile: current.learningProfileId } }))} />
    </View>
    {error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
  </View>;
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 12, borderRadius: 12 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 13, lineHeight: 18 },
});
