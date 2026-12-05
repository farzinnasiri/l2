import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CoachScheduleAllowance, CoachScheduleDraft, CoachScheduleSlot } from '@backend/domains/coach_access/model';
import { ProfileChoice as Choice } from './profile-choice';
import { Button, Card, Field, Label } from '@/components/ui';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const suggestedDays = [1, 3, 5, 2, 4, 6, 7];

export type SchedulePage = 'commitment' | 'times' | 'reminders';

export function ScheduleSetupFields({ page, draft, dayCount, allowance, onChange, onDayCount }: {
  page: SchedulePage; draft: CoachScheduleDraft; dayCount: number; allowance: CoachScheduleAllowance;
  onChange: (draft: CoachScheduleDraft) => void; onDayCount: (days: number) => void;
}) {
  if (page === 'reminders') return <Card>
    <Label variant="heading">Your weekly times</Label>
    {days.map((day, index) => {
      const times = draft.weeklySlots.filter(slot => slot.weekday === index + 1).map(slot => timeLabel(slot.startMinute)).sort();
      return times.length > 0 && <Label key={day} variant="muted">{day} · {times.join(', ')}</Label>;
    })}
    <ScheduleReminders draft={draft} allowance={allowance} onChange={onChange} />
  </Card>;

  if (page === 'times') return <ScheduleFields slots={draft.weeklySlots}
    allowance={{ ...allowance, minDays: dayCount, maxDays: dayCount }}
    onChange={weeklySlots => onChange({ ...draft, weeklySlots })} />;

  return <View style={styles.group}>
    <Label variant="muted" style={{ textAlign: 'center' }}>
      During these times every activity with L2 is open. Outside them you can still have one ordinary chat, and your Readings and Library stay open.
    </Label>
    <View accessibilityRole="radiogroup" accessibilityLabel="Days with L2 each week" style={[styles.options, { justifyContent: 'center' }]}>
      {Array.from({ length: allowance.maxDays - allowance.minDays + 1 }, (_, index) => allowance.minDays + index).map(count =>
        <Choice key={count} label={count === 7 ? 'Every day' : `${count} days`}
          selected={dayCount === count} onPress={() => {
            if (count === dayCount) return;
            const current = [...new Set(draft.weeklySlots.map(slot => slot.weekday))];
            const planned = [...new Set([...current, ...suggestedDays])].slice(0, count);
            const startMinute = allowance.offeredStartMinutes.includes(17 * 60) ? 17 * 60 : allowance.offeredStartMinutes[0] ?? 0;
            onDayCount(count);
            onChange({ ...draft, weeklySlots: planned.flatMap(weekday => current.includes(weekday)
              ? draft.weeklySlots.filter(slot => slot.weekday === weekday)
              : [{ weekday, startMinute }]) });
          }} />)}
    </View>
  </View>;
}

export const schedulePageTitle: Record<SchedulePage, string> = {
  commitment: 'How many days each week?',
  times: 'Which times work for you?',
  reminders: 'Make it a regular thing',
};

export function timeLabel(minute: number) {
  return `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

export function ScheduleFields({ slots, allowance, onChange }: {
  slots: CoachScheduleSlot[];
  allowance: CoachScheduleAllowance;
  onChange: (slots: CoachScheduleSlot[]) => void;
}) {
  const [activeDay, setActiveDay] = useState(1);
  const [custom, setCustom] = useState(false);
  const [customTime, setCustomTime] = useState('');
  const occupiedDays = new Set(slots.map(slot => slot.weekday));
  const dayName = days[activeDay - 1];
  const day = slots.filter(slot => slot.weekday === activeDay);
  const times = [...new Set([...allowance.offeredStartMinutes, ...day.map(slot => slot.startMinute)])].sort((a, b) => a - b);
  const dayAvailable = occupiedDays.has(activeDay) || occupiedDays.size < allowance.maxDays;
  const allDay = allowance.offeredStartMinutes.length > 0 && allowance.offeredStartMinutes.every(start => day.some(slot => slot.startMinute === start));
  const canAdd = dayAvailable && day.length < allowance.maxSlotsPerDay;
  const match = /^(\d{1,2}):(\d{2})$/.exec(customTime.trim());
  const minute = match && Number(match[1]) < 24 && Number(match[2]) < 60 ? Number(match[1]) * 60 + Number(match[2]) : -1;
  return (
    <View style={styles.group}>
      <Label variant="muted">{occupiedDays.size} of {allowance.maxDays} days selected. Times are local to your schedule.</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Day to edit" style={styles.options}>
        {days.map((day, index) => <Choice key={day} label={day.slice(0, 3)}
          accessibilityLabel={`${day}${occupiedDays.has(index + 1) ? ', times chosen' : ''}`}
          detail={occupiedDays.has(index + 1) ? 'Set' : undefined}
          selected={activeDay === index + 1} onPress={() => { setActiveDay(index + 1); setCustom(false); }} />)}
      </View>
      <View style={styles.day}>
        <Label variant="caption">{dayName}</Label>
        {!dayAvailable && <Label variant="caption">Clear the last time on a selected day before adding another day.</Label>}
        <View style={styles.options}>
          {times.map(startMinute => {
            const selected = day.some(slot => slot.startMinute === startMinute);
            return <Choice key={startMinute} multiple label={timeLabel(startMinute)}
              accessibilityLabel={`${dayName}, ${timeLabel(startMinute)}`} selected={selected} disabled={!selected && !canAdd}
              onPress={() => onChange(selected
                ? slots.filter(slot => slot.weekday !== activeDay || slot.startMinute !== startMinute)
                : [...slots, { weekday: activeDay, startMinute }])} />;
          })}
          {allowance.allowAllDay && allowance.offeredStartMinutes.length <= allowance.maxSlotsPerDay && <Choice label="All day" multiple
            accessibilityLabel={`${dayName}, all day`} selected={allDay} disabled={!dayAvailable}
            onPress={() => onChange([...slots.filter(slot => slot.weekday !== activeDay),
              ...(allDay ? [] : allowance.offeredStartMinutes.map(startMinute => ({ weekday: activeDay, startMinute })))])} />}
          {canAdd && <Button label={custom ? 'Cancel' : 'Custom time'} variant="ghost" onPress={() => {
            setCustom(!custom);
            setCustomTime('');
          }} />}
        </View>
        {custom && canAdd && <>
          <Field label={`${dayName} start time (HH:MM)`} value={customTime} onChangeText={setCustomTime} placeholder="14:30" maxLength={5} />
          <Label variant="caption">Use {allowance.customTimeIncrementMinutes}-minute increments.</Label>
          <Button label="Add time" variant="secondary"
            disabled={minute < 0 || minute % allowance.customTimeIncrementMinutes !== 0 || day.some(slot => slot.startMinute === minute)}
            onPress={() => { onChange([...slots, { weekday: activeDay, startMinute: minute }]); setCustom(false); }} />
        </>}
      </View>
    </View>
  );
}

export function ScheduleReminders({ draft, allowance, onChange }: {
  draft: CoachScheduleDraft; allowance: CoachScheduleAllowance; onChange: (draft: CoachScheduleDraft) => void;
}) {
  return <View style={styles.group}>
    <Choice label="Email appointment reminders" multiple selected={draft.notificationsEnabled}
      onPress={() => onChange({ ...draft, notificationsEnabled: !draft.notificationsEnabled })} />
    {draft.notificationsEnabled && <View accessibilityRole="radiogroup" accessibilityLabel="Reminder time" style={styles.options}>
      {allowance.reminderOffsetsMinutes.map(minutes => <Choice key={minutes} label={`${minutes} min before`}
        selected={minutes === draft.reminderOffsetMinutes} onPress={() => onChange({ ...draft, reminderOffsetMinutes: minutes })} />)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  day: { gap: 5 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
