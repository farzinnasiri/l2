import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Field, Label, useColors } from '@/components/ui';
import { describeCoachScheduleSaveError } from '@l2/domains/coach-access/schedule-errors';

type Schedule = FunctionReturnType<typeof api.domains.coach_access.availability_interface.getSchedule>;
type Appointment = Schedule['upcoming'][number];
type Change = { kind: 'move' | 'cancel' | 'restore'; item: Appointment };

export function UpcomingAppointments({ schedule, profileId }: { schedule: Schedule; profileId: Id<'learningProfiles'> }) {
  const colors = useColors();
  const cancel = useMutation(api.domains.coach_access.availability_interface.cancelAppointment);
  const move = useMutation(api.domains.coach_access.availability_interface.rescheduleAppointment);
  const restore = useMutation(api.domains.coach_access.availability_interface.restoreAppointment);
  const [change, setChange] = useState<Change | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const upcoming = schedule.upcoming.filter(item => item.status !== 'missed' && item.status !== 'superseded').slice(0, 8);
  const parts = /^(\d{1,2}):(\d{2})$/.exec(time);
  const start = parts && Number(parts[1]) < 24 && Number(parts[2]) < 60 ? Number(parts[1]) * 60 + Number(parts[2]) : -1;
  const validMove = /^\d{4}-\d{2}-\d{2}$/.test(date) && start >= 0 && start % schedule.policy.timeIncrementMinutes === 0;

  function begin(kind: Change['kind'], item: Appointment) {
    setDate(item.localDate);
    setTime(new Intl.DateTimeFormat('en-GB', { timeZone: item.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(item.startAt));
    setError('');
    setChange({ kind, item });
  }

  async function save() {
    if (!change || lock.current || (change.kind === 'move' && !validMove)) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (change.kind === 'move') await move({ learningProfileId: profileId, appointmentId: change.item.id, targetLocalDate: date, targetStartMinute: start });
      else if (change.kind === 'restore' && change.item.exceptionId) await restore({ learningProfileId: profileId, exceptionId: change.item.exceptionId });
      else if (change.kind === 'cancel') await cancel({ learningProfileId: profileId, appointmentId: change.item.id });
      setChange(null);
    } catch (cause) { setError(describeCoachScheduleSaveError(cause).message); }
    finally { lock.current = false; setBusy(false); }
  }

  return <Card>
    <Label variant="heading">Upcoming appointments</Label>
    <Label variant="muted">Move or cancel one date and keep your weekly schedule.</Label>
    {!upcoming.length && <Label variant="muted">Your next appointments will appear here.</Label>}
    {upcoming.map(item => {
      const when = new Intl.DateTimeFormat(undefined, { timeZone: item.timeZone, weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(item.startAt);
      return <View key={item.id} style={{ borderTopWidth: 1, borderColor: colors.border, gap: 5, paddingTop: 10 }}>
        <Label>{when}</Label>
        {item.status === 'cancelled' && <Label variant="caption">Cancelled</Label>}
        {item.source === 'rescheduled' && <Label variant="caption">Moved</Label>}
        {change?.item.id === item.id ? <>
          {change.kind === 'move' && <>
            <Field label="New date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10} editable={!busy} />
            <Field label="New time (HH:MM)" value={time} onChangeText={setTime} maxLength={5} editable={!busy} />
            <Label variant="caption">Choose a future time within {schedule.policy.rescheduleHorizonDays} days in {item.timeZone}.</Label>
          </>}
          {change.kind === 'cancel' && <Label>Cancel this appointment?</Label>}
          {change.kind === 'restore' && <Label>Restore the original time?</Label>}
          {!!error && <Label color={colors.danger}>{error}</Label>}
          <Button label={busy ? 'Saving…' : change.kind === 'move' ? 'Move appointment' : change.kind === 'cancel' ? 'Confirm cancellation' : 'Restore appointment'}
            disabled={busy || change.kind === 'move' && !validMove} onPress={() => void save()} />
          <Button label="Back" variant="ghost" disabled={busy} onPress={() => setChange(null)} />
        </> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {item.exceptionId ? <Button label="Restore" variant="secondary" disabled={busy} onPress={() => begin('restore', item)} />
            : item.status === 'scheduled' && <>
              <Button label="Move" variant="secondary" disabled={busy} onPress={() => begin('move', item)} />
              <Button label="Cancel appointment" variant="ghost" disabled={busy} onPress={() => begin('cancel', item)} />
            </>}
        </View>}
      </View>;
    })}
  </Card>;
}
