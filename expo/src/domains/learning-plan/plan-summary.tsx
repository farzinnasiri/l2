import { CalendarDays, Check, ChevronDown, ChevronUp, Flag } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { Button, Field, Label, useColors } from '@/components/ui';
import type { PlanningDraft } from '@l2/domains/learning-plan/planning-draft';
import { motionTiming } from '@/theme/motion';
import { FEATURES } from '@l2/constants/features';
import { useLearningDate } from './use-learning-clock';
import { addressedCommitmentIds, nextUnaddressedCommitment } from '@l2/domains/learning-plan/commitment-follow-up';

export type Commitment = NonNullable<PlanningDraft['commitments']>[number];
type Goal = PlanningDraft['goals'][number];
type Attempt = { commitmentId?: string };
export type PlanningFollowUp = { goalId: string; commitmentId?: string; intent: 'check_in' | 'adjust' | 'report' | 'help' };

// Mirrors the shipping PlanningDraftView: a compact next step that opens to
// the active goals, their step timeline, proof and goal date.
export function PlanSummary({ plan, busy = false, attempts = [], onAgree, onDate, onFollowUp, onTalk }: {
  plan: PlanningDraft;
  busy?: boolean;
  attempts?: Attempt[];
  onAgree?: () => void;
  onDate?: (goalId: string, targetDate: string) => Promise<boolean>;
  onFollowUp?: (context: PlanningFollowUp) => void;
  onTalk?: () => void;
}) {
  const p = useColors();
  const { width } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [openGoal, setOpenGoal] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const { localDate } = useLearningDate();
  const followUp = FEATURES.LEARNING_PLAN_FOLLOW_UP_ENABLED ? onFollowUp : undefined;
  const addressed = addressedCommitmentIds(attempts);
  const next = nextUnaddressedCommitment(plan, addressed);
  const firstActivity = plan.activities.find(activity => activity.id === plan.firstActivityId);
  const commitments = plan.commitments ?? [];

  const active = plan.goals.filter(goal => goal.priority === 'focus' || goal.priority === 'maintain');
  const primary = active.find(goal => goal.id === (next?.goalId ?? firstActivity?.goalIds[0])) ?? active[0];
  const primarySteps = commitments.filter(item => item.goalId === primary?.id);
  const nextStep = next ? primarySteps.findIndex(item => item.id === next.id) + 1 : primarySteps.length;
  const nextAction = next?.title ?? (commitments.length ? 'You’ve checked in on every current step.' : firstActivity?.action ?? primary?.proof);
  const selectedGoal = active.some(goal => goal.id === openGoal) ? openGoal : primary?.id;
  const supported = new Set(active.flatMap(goal => goal.supportsGoalIds ?? []));
  const waiting = plan.goals.filter(goal => goal.priority === 'waiting' && !supported.has(goal.id)).length;
  const mode = onAgree ? 'proposal' : onTalk ? 'home' : 'agreed';
  const label = mode === 'proposal' ? 'Proposed plan' : mode === 'agreed' ? 'Current plan' : 'Your plan';
  const wideHome = mode === 'home' && width >= 640;

  return <Animated.View layout={layoutMotion} accessibilityLabel={label} style={[styles.card, mode === 'home'
    ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.border }
    : { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: p.border, backgroundColor: p.mutedSurface }]}>
    {!expanded ? <Animated.View key="next" entering={viewIn} exiting={viewOut}
      style={[styles.body, wideHome && styles.homeBody]}>
      <View style={styles.row}>
        <Flag size={14} color={p.accent} />
        <Label variant="caption" color={p.accent} style={[styles.strong, { flex: 1 }]}>{label}</Label>
        <Label variant="caption" style={styles.strong}>{formatNextDate(next?.targetDate ?? primary?.targetDate ?? null, localDate)}</Label>
      </View>
      {nextAction ? <Label variant="heading" style={[styles.nextAction, wideHome && styles.homeNextAction]}>{nextAction}</Label> : null}
      {primary && <Label variant="caption">{primarySteps.length ? `Step ${nextStep} of ${primarySteps.length} · ` : 'Next for '}{primary.title}</Label>}
      <View style={styles.actions}>
        {followUp && primary && next && <Button label="Check in" style={mode === 'home' && styles.homeButton} disabled={busy}
          onPress={() => followUp({ goalId: primary.id, commitmentId: next.id, intent: 'check_in' })} />}
        {followUp && primary && <Button label="Need help" style={mode === 'home' && styles.homeButton} variant="ghost" disabled={busy}
          onPress={() => followUp({ goalId: primary.id, commitmentId: next?.id, intent: 'help' })} />}
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }}
          onPress={() => { setOpenGoal(primary?.id ?? null); setExpanded(true); }} style={[styles.disclosure, styles.viewPlan]}>
          <Label variant="caption" style={styles.strong}>View plan</Label>
          <ChevronDown size={14} color={p.muted} />
        </Pressable>
      </View>
    </Animated.View> : <Animated.View key="plan" entering={viewIn} exiting={viewOut}>
      <View style={[styles.row, styles.planHeader, wideHome && styles.homeInset]}>
        <Label variant="caption" color={p.accent} style={[styles.strong, { flex: 1 }]}>{label}</Label>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: true }}
          onPress={() => setExpanded(false)} style={styles.disclosure}>
          <Label variant="caption" style={styles.strong}>Collapse</Label>
          <ChevronUp size={16} color={p.muted} />
        </Pressable>
      </View>
      <View style={[styles.goals, wideHome && styles.homeInset]}>
        {active.map(goal => {
          const open = selectedGoal === goal.id;
          const steps = commitments.filter(item => item.goalId === goal.id);
          return <View key={goal.id}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
              onPress={() => setOpenGoal(open ? null : goal.id)} style={styles.goalRow}>
              <Label style={[styles.strong, { flex: 1, fontSize: 14 }]}>{goal.title}</Label>
              <Label variant="caption">{formatGoalDate(goal.targetDate).replace(/^By /, 'Goal ')}</Label>
              <ChevronDown size={16} color={p.muted} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
            </Pressable>
            {open && <View style={styles.goalBody}>
              {steps.length > 0 && <View accessibilityRole="list" style={{ gap: 12 }}>
                {steps.map((step, index) => {
                  const done = addressed.has(step.id);
                  const current = step.id === next?.id;
                  const overdue = !done && step.targetDate < localDate;
                  const stepDate = `${formatGoalDate(step.targetDate).replace(/^By /, '')}${overdue ? ' · Past due' : ''}`;
                  return <View key={step.id} style={styles.step}
                    accessibilityLabel={`${step.title}, ${stepDate}${done ? ', checked in' : current ? ', next step' : ''}`}>
                    <View style={styles.marker}>
                      {index < steps.length - 1 && <View style={[styles.rail, { backgroundColor: p.border }]} />}
                      {done ? <View style={[styles.doneDot, { backgroundColor: p.accent }]}><Check size={8} color={p.onAccent} /></View>
                        : <View style={[styles.dot, {
                          borderColor: overdue ? p.warning : current ? p.accent : p.muted,
                          backgroundColor: overdue ? p.warningSoft : current ? p.accent : p.card,
                        }]} />}
                    </View>
                    <Label variant="caption" style={styles.stepDate}>{stepDate}</Label>
                    <Label variant="caption" color={overdue ? p.onWarningSoft : current ? p.text : p.muted}
                      style={[{ flex: 1, lineHeight: 20 }, (current || overdue) && styles.medium,
                        done && { textDecorationLine: 'line-through', opacity: 0.7 }]}>{step.title}</Label>
                  </View>;
                })}
              </View>}
              <Label variant="caption" style={{ lineHeight: 20 }}>
                <Label variant="caption" color={p.text} style={styles.medium}>Success means: </Label>{goal.proof}
              </Label>
              {onDate && <GoalDate key={goal.targetDate ?? ''} goal={goal} commitments={steps} busy={busy}
                open={editing === goal.id} onToggle={() => setEditing(editing === goal.id ? null : goal.id)} onDate={onDate} />}
            </View>}
          </View>;
        })}
      </View>
      {(waiting > 0 || onTalk) && <View style={[styles.row, styles.footer, wideHome && styles.homeInset]}>
        <Label variant="caption" style={{ flex: 1 }}>{waiting > 0 ? `Later · ${waiting} ${waiting === 1 ? 'goal' : 'goals'}` : ''}</Label>
        {onTalk && <Button label="Adjust with L2" variant="ghost" onPress={onTalk} />}
      </View>}
    </Animated.View>}
    {mode === 'proposal' && onAgree && <View style={[styles.row, styles.agree, { borderTopColor: p.border }]}>
      <Label variant="caption" style={{ flex: 1 }}>Not saved yet</Label>
      <Button label={busy ? 'Saving…' : 'Save plan'} disabled={busy || !active.length} onPress={onAgree} />
    </View>}
  </Animated.View>;
}

export function formatGoalDate(value: string | null | undefined) {
  if (!value) return 'Date to discuss';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return `By ${date.toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  })}`;
}

export function formatCalendarDate(value: string) {
  return formatGoalDate(value).replace(/^By /, '');
}

function formatNextDate(value: string | null, localDate: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatGoalDate(value);
  const days = Math.round((Date.parse(`${value}T12:00:00Z`) - Date.parse(`${localDate}T12:00:00Z`)) / 86_400_000);
  // A status, not an action: the Check in button below is the action.
  if (days < 0) return 'Past due';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return `In ${days} days`;
  return formatGoalDate(value);
}

function GoalDate({ goal, commitments, busy, open, onToggle, onDate }: {
  goal: Goal;
  commitments: Commitment[];
  busy: boolean;
  open: boolean;
  onToggle: () => void;
  onDate: (goalId: string, targetDate: string) => Promise<boolean>;
}) {
  const p = useColors();
  const [date, setDate] = useState(() => goal.targetDate?.match(/^\d{4}-\d{2}-\d{2}$/) ? goal.targetDate : '');
  const latest = commitments.reduce<string | null>((last, item) =>
    /^\d{4}-\d{2}-\d{2}$/.test(item.targetDate) && (!last || item.targetDate > last) ? item.targetDate : last, null);
  const tooEarly = !!latest && !!date && date < latest;
  const parsed = new Date(`${date}T12:00:00Z`);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  return <View style={{ gap: 6 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open, disabled: busy }} disabled={busy}
      onPress={onToggle} style={[styles.disclosure, { alignSelf: 'flex-start', opacity: busy ? 0.45 : 1 }]}>
      <CalendarDays size={14} color={p.text} />
      <Label variant="caption" color={p.text} style={styles.medium}>Change goal date</Label>
    </Pressable>
    {open && <>
      {Platform.OS === 'web' ? <label style={{ color: p.text, display: 'grid', gap: 4, fontSize: 14 }}>
        Target date for {goal.title}
        <input type="date" value={date} min={latest ?? undefined} disabled={busy}
          onChange={event => setDate(event.currentTarget.value)}
          style={{ color: p.text, background: p.card, colorScheme: p.dark ? 'dark' : 'light',
            border: `1px solid ${p.border}`, borderRadius: 8, minHeight: 44, paddingInline: 10, font: 'inherit' }} />
      </label> : <Field label={`Target date for ${goal.title} (YYYY-MM-DD)`} value={date} onChangeText={setDate}
        maxLength={10} editable={!busy}
        onSubmitEditing={() => { if (!busy && valid && !tooEarly && date !== goal.targetDate) void onDate(goal.id, date); }} />}
      <View style={{ flexDirection: 'row' }}>
        <Button label="Save date" disabled={busy || !valid || tooEarly || date === goal.targetDate}
          onPress={() => void onDate(goal.id, date)} />
      </View>
      {tooEarly && !!latest && <Label variant="caption">
        The last step is {formatCalendarDate(latest)}. Pick that day or later, or ask L2 to adjust the steps.
      </Label>}
    </>}
  </View>;
}

const viewIn = FadeIn.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing);
const viewOut = FadeOut.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing);
const layoutMotion = LinearTransition.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing);
const styles = StyleSheet.create({
  homeButton: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  homeBody: { paddingHorizontal: 20, paddingVertical: 20 },
  homeInset: { paddingHorizontal: 20 },
  card: { overflow: 'hidden' },
  body: { paddingHorizontal: 16, paddingVertical: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strong: { fontFamily: 'Inter-SemiBold' },
  medium: { fontFamily: 'Inter-SemiBold' },
  nextAction: { marginTop: 8, fontSize: 18, lineHeight: 28, letterSpacing: -0.27 },
  homeNextAction: { fontSize: 20 },
  actions: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8 },
  disclosure: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewPlan: { marginLeft: 'auto' },
  planHeader: { paddingHorizontal: 16, paddingTop: 8 },
  goals: { paddingHorizontal: 16, paddingBottom: 8 },
  goalRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  goalBody: { paddingBottom: 20, gap: 14 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  marker: { width: 16, height: 20, alignItems: 'center', justifyContent: 'center' },
  rail: { position: 'absolute', top: 16, width: StyleSheet.hairlineWidth, height: 28 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1 },
  doneDot: { width: 12, height: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  stepDate: { width: 68, lineHeight: 20 },
  footer: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 4 },
  agree: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 10 },
});
