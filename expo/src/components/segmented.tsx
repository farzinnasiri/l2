import SegmentedControl from '@expo/ui/community/segmented-control';
import { useColors } from '@/theme/appearance';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/** The platform segmented control: UISegmentedControl on iOS, Material on Android. */
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const colors = useColors();
  const play = useInteractionSound();
  return <SegmentedControl accessibilityLabel={label} values={options.map(option => option.label)}
    selectedIndex={Math.max(0, options.findIndex(option => option.value === value))}
    appearance={colors.dark ? 'dark' : 'light'} style={{ height: 36 }}
    onChange={({ nativeEvent }) => {
      const next = options[nativeEvent.selectedSegmentIndex]?.value;
      if (!next || next === value) return;
      play('interaction.toggle');
      onChange(next);
    }} />;
}
