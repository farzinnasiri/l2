import Slider from '@expo/ui/community/slider';
import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { DURATION_OPTIONS, durationIndexForMinutes, durationMinutesAtIndex } from '@/domains/learning-plan/duration-options';
import { formatExposureDuration } from '@backend/domains/learning_plan/exposure';

export type ExposureDurationProps = {
  value: number; suggestedMinutes: number; goalComplete: boolean; onChange: (minutes: number) => void; onCommit: () => void;
};

export function ExposureDuration({ value, suggestedMinutes, goalComplete, onChange, onCommit }: ExposureDurationProps) {
  const colors = useColors();
  const index = durationIndexForMinutes(value);
  function adjust(minutes: number) { onChange(minutes); onCommit(); }
  return <View>
    <View style={styles.row}>
      <IconButton icon={Minus} label="Use the previous duration" disabled={index === 0} onPress={() => adjust(durationMinutesAtIndex(index - 1))} />
      <View style={styles.readout}>
        <Label variant="title" accessibilityLiveRegion="polite">{formatExposureDuration(value)}</Label>
        <Label variant="caption" style={{ textAlign: 'center' }}>{goalComplete ? 'Today is already covered'
          : `Suggested today: ${formatExposureDuration(suggestedMinutes)}`}</Label>
      </View>
      <IconButton icon={Plus} label="Use the next duration" disabled={index === DURATION_OPTIONS.length - 1} onPress={() => adjust(durationMinutesAtIndex(index + 1))} />
    </View>
    <View onTouchEnd={onCommit}>
      <Slider minimumValue={0} maximumValue={DURATION_OPTIONS.length - 1} step={1} value={index}
        onValueChange={next => onChange(durationMinutesAtIndex(next))}
        accessibilityLabel="Time spent with the language" minimumTrackTintColor={colors.accent} style={{ width: '100%', minHeight: 28 }} />
    </View>
    <View style={styles.row}>
      {[5, 30, 60, 240].map(minutes => <Button key={minutes} label={formatExposureDuration(minutes)} variant="ghost"
        selected={minutes === value} onPress={() => adjust(minutes)} />)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  readout: { flex: 1, alignItems: 'center' },
});
