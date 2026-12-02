import { Host, Switch } from '@expo/ui';
import { useMutation } from 'convex/react';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { ConvexError } from 'convex/values';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Check, LockKeyhole } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Field, Label, Screen, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { appDestination } from '@/shell/return-destination';
import { FEATURES } from '@l2/constants/features';
import { CATCH_UP_MILESTONES } from '@l2/domains/learning-plan/catch-up';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { localDateContext } from '@l2/platform/local-date';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { PlanBack } from './plan-route';
import { useCatchUpJourney } from './use-learning-clock';
import { ProgressMeter } from './learning-progress';
import { TabRedirect } from '@/shell/tab-redirect';

const journeyApi = api.domains.learning_plan.catch_up_interface;
type Journey = NonNullable<NonNullable<FunctionReturnType<typeof journeyApi.get>>['journey']>;
type Update = Omit<FunctionArgs<typeof journeyApi.update>, 'learningProfileId'>;
type DayTarget = 30 | 60 | 90;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Same catch_up_interaction event the shipping Journey dialog emits.
function report(userId: string | undefined, profileId: string, action: string, error?: unknown) {
  const event = createWideEvent('catch_up_interaction').set('learning_profile.id', profileId).set('catch_up.action', action);
  if (userId) event.setUser(userId);
  if (error) event.failure(error instanceof Error ? error : new Error(String(error))).emit();
  else event.success().emit();
}

function formatMinute(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

export function ReturnTime({ returnAt, timeZone }: { returnAt: number; timeZone: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 30_000);
    const state = AppState.addEventListener('change', next => { if (next === 'active') update(); });
    return () => { clearInterval(timer); state.remove(); };
  }, []);
  const minutes = Math.max(0, Math.ceil((returnAt - now) / 60_000));
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone }).format(returnAt);
  if (!minutes) return <Label variant="muted">Checking for another catch-up…</Label>;
  return <Label variant="muted">Another catch-up opens at {time} · {minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`}</Label>;
}

export function CatchUpScreen() {
  const { mode, ...params } = useLocalSearchParams();
  if (!FEATURES.CATCH_UP_JOURNEY_ENABLED) return <Screen title="Catch-up Journey"><Label>This Journey is unavailable.</Label><PlanBack /></Screen>;
  return <TabRedirect href={appDestination('/home', { ...params, catchUp: mode === 'settings' ? 'settings' : 'open' })} />;
}

export function CatchUpJourney({ learningProfileId, settings, onDismiss, onOpen }: {
  learningProfileId: Id<'learningProfiles'>; settings: boolean; onDismiss: () => void; onOpen: (id: Id<'coachSessions'>) => void;
}) {
  const compact = useWindowDimensions().width < 640;
  const p = useColors();
  const { profile } = useL2();
  const play = useInteractionSound();
  const data = useCatchUpJourney(learningProfileId);
  const enroll = useMutation(journeyApi.enroll);
  const start = useMutation(journeyApi.start);
  const update = useMutation(journeyApi.update);
  const [open, setOpen] = useState(true);
  const next = useRef<Id<'coachSessions'> | null>(null);
  const [target, setTarget] = useState<DayTarget>(30);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const journey = data?.journey;

  async function act(name: string, action: () => Promise<unknown>) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      report(data?.userId, learningProfileId, name);
    } catch (cause) {
      report(data?.userId, learningProfileId, name, cause);
      play('notification.error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string'
        ? cause.data : 'Could not update your Journey. Try again.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  async function openConversation() {
    const coachSessionId = await start({ learningProfileId });
    if (!mounted.current) return;
    next.current = coachSessionId;
    setOpen(false);
  }

  const save = (name: string, change: Update) => void act(name, () => update({ learningProfileId, ...change }));
  const active = journey?.status === 'active' && !journey.expired;
  const unfinished = data?.sessions.some(session => session.status === 'active' || session.status === 'paused');
  const canManage = active || journey?.status === 'paused';
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'the language';
  const title = settings && journey ? 'Journey settings' : journey ? `Your day, in ${language}` : 'Tell L2 about your day';

  function onClosed() {
    if (next.current) onOpen(next.current);
    else onDismiss();
  }

  return <Sheet open={open} title={title} variant="dialog" maxWidth={384} focusClose headerStyle={styles.dialogHeader} bodyStyle={styles.dialogBody}
    heading={<View style={[styles.dialogHeading, compact && journey && styles.compactHeading]}>
    <Label variant="heading" style={[styles.title, !journey && styles.introTitle]}>{title}</Label>
    {journey && <Label variant="muted">{journey.completedDays}/{journey.targetDays} catch-up days</Label>}
  </View>} dismissible={!busy} onClose={() => setOpen(false)} onClosed={onClosed}>
    {error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    {!journey && data !== undefined && <Label variant="muted">Once or twice a day, spend about 5–10 minutes talking with L2 in {language} about your plans or how your day went. L2 will guide you through the conversation.</Label>}
    {data === undefined ? <Label variant="muted" accessibilityLiveRegion="polite">Loading your Journey…</Label>
      : !journey && !data?.unlocked ? <>
        <View style={styles.row}>
          <LockKeyhole size={18} color={p.muted} />
          <Label variant="muted" style={styles.flex}>Finish one of today’s activities to unlock this.</Label>
        </View>
      </> : !journey ? <>
        <Label style={{ fontFamily: 'Inter-SemiBold' }}>Your goal</Label>
        <View accessibilityRole="radiogroup" accessibilityLabel="Your Catch-up goal"
          style={[styles.picker, { backgroundColor: p.mutedSurface }]}>
          {([30, 60, 90] as const).map(days => <Pressable key={days} accessibilityRole="radio"
            accessibilityLabel={`${days} catch-up days`} accessibilityState={{ checked: days === target, disabled: busy }}
            disabled={busy} onPress={() => setTarget(days)}
            style={({ pressed }) => [styles.target, { backgroundColor: days === target ? p.card : pressed ? p.accentSurface : 'transparent' }]}>
            <Label color={days === target ? p.text : p.muted} style={{ fontFamily: 'Inter-SemiBold' }}>{days} days</Label>
          </Pressable>)}
        </View>
        <Label variant="muted" accessibilityLiveRegion="polite">Aim for {target} days of conversation over {target * 3} days. Take days off whenever you need.</Label>
        <Button label={busy ? 'Starting…' : 'Start with today'} icon={ArrowRight} iconAfter style={styles.enroll} disabled={busy} onPress={() => void act('enrolled', async () => {
          await enroll({ learningProfileId, targetDays: target, timeZone: localDateContext().timeZone });
          if (!mounted.current) return;
          play('interaction.confirm');
          await openConversation();
        })} />
      </> : <>
        {settings && <>
          <ProgressMeter label="Catch-up Journey progress" value={journey.completedDays / journey.targetDays * 100} />
          <View style={styles.group} accessibilityLabel="Journey milestones">
            {CATCH_UP_MILESTONES.filter(item => item.days <= journey.targetDays).map(item => {
              const reached = journey.completedDays >= item.days;
              return <View key={item.days} style={styles.row}>
                <View style={[styles.milestone, { backgroundColor: reached ? p.accent : p.mutedSurface }]}>
                  {reached ? <Check size={13} color={p.onAccent} /> : <Label variant="caption">{item.days}</Label>}
                </View>
                <Label accessibilityLabel={`${item.title}, ${item.days} days${reached ? ', reached' : ''}`}>{item.title}</Label>
              </View>;
            })}
            <Label variant="caption">Milestones earn extra Battery credit.</Label>
          </View>
          {canManage && <ReminderSettings key={journey.reminderMinute} journey={journey} busy={busy} save={save} />}
        </>}
        {settings ? !active && <Label>{journey.status === 'completed' ? 'Journey complete.'
          : journey.status === 'paused' ? 'Paused. Your remaining time is saved.'
            : 'Journey ended. Progress saved.'}</Label>
          : journey.status === 'paused' && <Label variant="muted">Journey paused.</Label>}
        {active && !data.canStart && data.sessions.some(session => session.status === 'completed') &&
          <Label variant="muted">Today counts ✓</Label>}
        <View style={[styles.row, styles.dialogActions, compact && styles.compactActions]}>
          {((settings && active) || journey.status === 'paused') && <Button label={journey.status === 'paused' ? 'Resume Journey' : 'Pause Journey'}
            style={[styles.action, compact && styles.compactAction]} variant="secondary" disabled={busy}
            onPress={() => save('journey_status_changed', { status: journey.status === 'paused' ? 'active' : 'paused' })} />}
          {data.canStart && <Button label={busy ? 'Opening…' : unfinished ? 'Continue' : data.sessions.length ? 'Catch up again' : 'Catch up'}
            icon={ArrowRight} iconAfter style={[styles.action, compact && styles.compactAction]} disabled={busy}
            onPress={() => void act('conversation_opened', openConversation)} />}
          {!data.canStart && journey.status !== 'paused' && <Button label="Done" style={[styles.action, compact && styles.compactAction]} disabled={busy} onPress={() => setOpen(false)} />}
        </View>
        {settings && canManage && (confirmEnd ? <Card>
          <Label>End this Journey? Your completed days will stay saved.</Label>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            <Button label="End Journey" variant="secondary" disabled={busy} onPress={() => save('journey_ended', { status: 'ended', remindersEnabled: false })} />
            <Button label="Keep it" variant="ghost" disabled={busy} onPress={() => setConfirmEnd(false)} />
          </View>
        </Card> : <Button label="End Journey" variant="ghost" disabled={busy} onPress={() => setConfirmEnd(true)} />)}
      </>}
  </Sheet>;
}

function ReminderSettings({ journey, busy, save }: { journey: Journey; busy: boolean; save: (name: string, change: Update) => void }) {
  const p = useColors();
  const savedTime = formatMinute(journey.reminderMinute);
  const [time, setTime] = useState(savedTime);
  const [invalid, setInvalid] = useState(false);
  function saveTime(value: string) {
    const parts = /^(\d{2}):([0-5]\d)$/.exec(value);
    const reminderMinute = parts ? Number(parts[1]) * 60 + Number(parts[2]) : -1;
    const valid = reminderMinute >= 360 && reminderMinute <= 1380;
    setInvalid(!valid);
    if (valid && value !== savedTime) save('reminder_time_changed', { reminderMinute });
  }
  return <Card>
    <Host matchContents>
      <Switch label="Email me a reminder" value={journey.remindersEnabled} disabled={busy}
        onValueChange={remindersEnabled => save('reminders_changed', { remindersEnabled })} />
    </Host>
    <Label variant="muted">Only if I haven’t caught up that day.</Label>
    {journey.remindersEnabled && <>
      {Platform.OS === 'web' ? <label style={{ color: p.text, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
        At
        <input type="time" min="06:00" max="23:00" value={savedTime} disabled={busy}
          onChange={event => saveTime(event.currentTarget.value)}
          style={{ color: p.text, background: p.card, colorScheme: p.dark ? 'dark' : 'light',
            border: `1px solid ${p.border}`, borderRadius: 8, minHeight: 44, paddingInline: 8, font: 'inherit' }} />
        {journey.timeZone}
      </label> : <>
        <Field label={`Reminder time (HH:MM) · ${journey.timeZone}`} value={time}
          onChangeText={value => { setTime(value); setInvalid(false); }} maxLength={5} editable={!busy} />
        <Button label="Save time" variant="secondary" disabled={busy || time === savedTime} onPress={() => saveTime(time)} />
      </>}
      {invalid && <Label color={p.danger}>Choose a time between 06:00 and 23:00.</Label>}
      <Label variant="caption">Reminder days</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {weekdays.map((day, index) => {
          const selected = journey.reminderWeekdays.includes(index + 1);
          return <Button key={day} label={day} selected={selected} variant={selected ? 'primary' : 'secondary'}
            disabled={busy || (selected && journey.reminderWeekdays.length === 1)} onPress={() => save('reminder_days_changed', {
              reminderWeekdays: selected ? journey.reminderWeekdays.filter(value => value !== index + 1) : [...journey.reminderWeekdays, index + 1],
            })} />;
        })}
      </View>
      <Label variant="caption">Automatically pauses after three unanswered reminders.</Label>
    </>}
  </Card>;
}

const styles = StyleSheet.create({
  dialogHeader: { paddingLeft: 24, paddingTop: 8 },
  dialogHeading: { gap: 4, paddingTop: 9 },
  compactHeading: { alignItems: 'center', marginRight: -26 },
  dialogBody: { gap: 16, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 24 },
  title: { fontSize: 18, lineHeight: 22 },
  introTitle: { fontSize: 22, lineHeight: 27 },
  dialogActions: { flexWrap: 'wrap', justifyContent: 'flex-end' },
  compactActions: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  action: { minHeight: 36, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12 },
  compactAction: { alignSelf: 'stretch' },
  enroll: { minHeight: 48, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  group: { gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  picker: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 16 },
  target: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  milestone: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
