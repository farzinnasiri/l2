import { useMutation, useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { localValue } from '@/platform/storage/local-value';
import { coachScheduleDraftMatchesAllowance } from '@backend/domains/coach_access/coach_policy';
import { describeCoachScheduleSaveError } from '@/domains/coach-access/schedule-errors';
import { scheduleReviewCopy, scheduleSummary } from '@/domains/coach-access/schedule-review-copy';
import { createWideEvent } from '@shared/observability/wide-events';
import type { FunctionReturnType } from 'convex/server';
import { ScheduleSetupFields, schedulePageTitle } from './schedule-fields';
import { CoachFace } from '@/domains/coaching/coach-face';

const contract = api.domains.coach_access.schedule_review_interface;
type ReviewResult = FunctionReturnType<typeof contract.get>;
type Recommendation = Extract<ReviewResult, { status: 'recommended' }>;
const dayMs = 86_400_000;

export function useCoachScheduleReview(profileId: Id<'learningProfiles'>, now: number, enabled: boolean) {
  const live = useQuery(contract.get, enabled
    ? { learningProfileId: profileId, presentationNow: Math.floor(now / 60_000) * 60_000 } : 'skip');
  const [held, setHeld] = useState<{ profileId: typeof profileId; result: ReviewResult }>();
  useEffect(() => {
    if (live !== undefined) setHeld({ profileId, result: live });
  }, [live, profileId]);
  const result = live === undefined && held?.profileId === profileId ? held.result : live;
  return enabled && result?.status === 'recommended' ? result : null;
}

export function CoachScheduleReview({ profileId, name, result, blocked }: {
  profileId: Id<'learningProfiles'>; name?: string; result: Recommendation | null; blocked: boolean;
}) {
  if (!result) return null;
  return <RecommendationDialog key={result.recommendation.key} {...{ profileId, name, result, blocked }} />;
}

function RecommendationDialog({ profileId, name, result, blocked }: {
  profileId: Id<'learningProfiles'>; name?: string; result: Recommendation; blocked: boolean;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const respond = useMutation(contract.respond);
  const update = useMutation(api.domains.coach_access.availability_interface.saveRecurringSchedule);
  const { recommendation, schedule, allowance } = result;
  const key = `l2:coach-schedule-review:dismissal:${profileId}`;
  const [eligible] = useState(() => {
    if (!result.autoOpen) return false;
    try {
      const stored = JSON.parse(localValue.get(key) ?? 'null');
      return stored?.recommendationKey !== recommendation.key || !(stored.dismissedUntil > Date.now());
    } catch { return true; }
  });
  const [presented, setPresented] = useState(false);
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState<'review' | 'commitment' | 'times'>('review');
  const [draft, setDraft] = useState(() => ({
    timeZone: schedule.timeZone, weeklySlots: recommendation.proposedSlots,
    notificationsEnabled: schedule.notificationsEnabled, reminderOffsetMinutes: schedule.reminderOffsetMinutes,
  }));
  const [dayCount, setDayCount] = useState(() => new Set(draft.weeklySlots.map(slot => slot.weekday)).size);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const copy = scheduleReviewCopy(recommendation, name);

  useEffect(() => {
    if (!eligible || blocked || presented) return;
    setPresented(true);
    createWideEvent('coach_schedule_review').set('learning_profile.id', profileId)
      .set('coach_schedule_review.action', 'auto_open').success().emit();
  }, [blocked, eligible, presented, profileId]);

  function remember(days: number) {
    try { localValue.set(key, JSON.stringify({
      learningProfileId: profileId, recommendationKey: recommendation.key, dismissedUntil: Date.now() + days * dayMs,
    })); } catch { /* The response is also saved to Convex. */ }
  }

  async function apply(decision: 'applied' | 'kept' | 'deferred' | 'temporary', dismiss = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    if (dismiss) { remember(1); setClosed(true); }
    try {
      if (decision === 'applied') {
        await update({ learningProfileId: profileId, draft, expectedRevision: schedule.revision, reviewRecommendationKey: recommendation.key });
        play('notification.success');
      } else {
        await respond({ learningProfileId: profileId, scheduleId: schedule.id, recommendationKey: recommendation.key, decision });
        if (!dismiss) remember(decision === 'temporary' ? 7 : decision === 'kept' ? 28 : 1);
      }
      setClosed(true);
    } catch (failure) {
      setError(describeCoachScheduleSaveError(failure).message);
      play('notification.error');
    } finally { lock.current = false; setBusy(false); }
  }

  const title = step === 'review' ? copy.title : schedulePageTitle[step];
  return <Sheet open={presented && !closed} title={title} variant="adaptive" maxWidth={768} dismissible={!busy}
    onClose={() => void apply('deferred', true)} closeLabel="Close Coach Schedule review"
    heading={<View style={[styles.hero, { backgroundColor: colors.accentSurface }]}>
      <CoachFace expression="thinking" size={64} />
      <Card style={styles.speech}>
        <Label variant="caption">{step === 'review' ? 'I HAVE AN IDEA' : step === 'commitment' ? '1 OF 2' : '2 OF 2'}</Label>
        <Label variant="heading">{title}</Label>
        {step === 'review' && <Label>{copy.body}</Label>}
      </Card>
    </View>}>
    {step === 'review' ? <>
      <Label variant="caption">WHAT I’D CHANGE</Label>
      <View style={styles.comparison}>
        <Card style={styles.speech}><Label variant="caption">Right now</Label><Label>{scheduleSummary(recommendation.currentSlots)}</Label></Card>
        <Card style={[styles.speech, { backgroundColor: colors.accentSurface }]}><Label variant="caption">Let’s try</Label><Label>{scheduleSummary(draft.weeklySlots)}</Label></Card>
      </View>
    </> : <ScheduleSetupFields page={step} draft={draft} dayCount={dayCount} allowance={allowance}
      onChange={next => { if (!lock.current) setDraft(next); }} onDayCount={count => { if (!lock.current) setDayCount(count); }} />}
    {!!error && <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label>}
    {step === 'review' ? <>
      <Button label={busy ? 'Updating…' : 'Use these times'} disabled={busy || !coachScheduleDraftMatchesAllowance(draft, allowance)}
        onPress={() => void apply('applied')} />
      <Button label="Change suggested times" variant="secondary" disabled={busy} onPress={() => setStep('commitment')} />
      <View style={styles.actions}>
        <Button label="Keep my schedule" variant="ghost" disabled={busy} onPress={() => void apply('kept')} />
        <Button label="This week was unusual" variant="ghost" disabled={busy} onPress={() => void apply('temporary')} />
        <Button label="Ask me later" variant="ghost" disabled={busy} onPress={() => void apply('deferred')} />
      </View>
    </> : <View style={styles.actions}>
      <Button label="Back" variant="ghost" disabled={busy} onPress={() => setStep(step === 'times' ? 'commitment' : 'review')} />
      {step === 'commitment' ? <Button label="Choose times" onPress={() => setStep('times')} />
        : <Button label={busy ? 'Updating…' : 'Use these times'}
          disabled={busy || !coachScheduleDraftMatchesAllowance(draft, { ...allowance, minDays: dayCount, maxDays: dayCount })}
          onPress={() => void apply('applied')} />}
    </View>}
  </Sheet>;
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16 },
  speech: { flex: 1, minWidth: 0 },
  comparison: { flexDirection: 'row', gap: 8 },
  actions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});
