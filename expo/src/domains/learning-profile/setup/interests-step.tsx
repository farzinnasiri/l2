import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { INTERESTS, MOST_INTERESTS, broadInterestIds, interestById } from '@shared/learning-profile/interest_catalog';
import { enter } from '@/theme/motion';
import { Chip, SetupPage, toggled, useStageColors, type Progress } from './stage';

export function InterestsStep({ value, onChange, progress, onBack, onDone, doneLabel = 'Continue', busy, error }: {
  value: string[]; onChange: (value: string[]) => void; progress?: Progress; onBack: () => void; onDone: () => void;
  doneLabel?: string; busy?: boolean; error?: string;
}) {
  const c = useStageColors();
  const chosen = broadInterestIds(value);
  const [open, setOpen] = useState(chosen.at(-1));
  const current = open && chosen.includes(open) ? interestById(open) : undefined;

  function tap(id: string) {
    if (!chosen.includes(id)) {
      onChange([...value, id]);
      setOpen(id);
    } else if (open === id) onChange(value.filter(item => interestById(item)?.id !== id));
    else setOpen(id);
  }

  return <SetupPage field="coral" title="What are you into?" progress={progress} onBack={onBack} error={error}
    action={{ label: doneLabel, onPress: onDone, disabled: !chosen.length || busy }}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
      {INTERESTS.map(({ id, label, emoji }) => <Chip key={id} label={label} emoji={emoji} selected={chosen.includes(id)}
        disabled={!chosen.includes(id) && chosen.length >= MOST_INTERESTS} onPress={() => tap(id)} />)}
    </ScrollView>
    <View style={styles.tray}>
      <Text style={[styles.trayTitle, { color: c.ink }]}>{current ? `${current.label}: anything in particular?` : `Pick up to ${MOST_INTERESTS}. It’s where our first readings and chats start.`}</Text>
      {current && <Animated.View key={current.id} entering={enter.rise}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.picks} contentContainerStyle={styles.pickRow}>
          {current.picks.map(pick => <Chip key={pick.id} label={pick.label} selected={value.includes(pick.id)}
            onPress={() => onChange(toggled(value, pick.id))} />)}
        </ScrollView>
      </Animated.View>}
    </View>
  </SetupPage>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  grid: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-end', gap: 8, paddingVertical: 8 },
  tray: { height: 92, paddingTop: 12, gap: 10 },
  trayTitle: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  picks: { marginHorizontal: -20 },
  pickRow: { gap: 8, paddingHorizontal: 20 },
});
