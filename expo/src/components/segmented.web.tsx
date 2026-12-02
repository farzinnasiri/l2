import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useColors } from '@/theme/appearance';
import { radius, space, type } from '@/theme/tokens';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/** A segmented tab list with arrow-key navigation. */
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const colors = useColors();
  const play = useInteractionSound();
  const items = useRef<Partial<Record<T, ComponentRef<typeof Pressable> | null>>>({});

  function select(next: T, focus = false) {
    if (focus) items.current[next]?.focus();
    if (next === value) return;
    play('interaction.toggle');
    onChange(next);
  }

  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[styles.track, { backgroundColor: colors.mutedSurface }]}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return <Pressable key={option.value} ref={node => { items.current[option.value] = node; }}
          accessibilityRole="tab" accessibilityState={{ selected }} tabIndex={selected ? 0 : -1}
          onKeyDown={event => {
            const last = options.length - 1;
            const keys: Record<string, number> = { ArrowLeft: (index + last) % options.length, ArrowRight: (index + 1) % options.length, Home: 0, End: last };
            const target = keys[event.nativeEvent.key];
            if (target === undefined) return;
            event.preventDefault();
            select(options[target].value, true);
          }}
          onPress={() => select(option.value)}
          style={[styles.segment, transition, selected && [styles.selected, { backgroundColor: colors.background }]]}>
          <Text numberOfLines={1} style={[styles.label, { color: selected ? colors.text : colors.muted }]}>{option.label}</Text>
        </Pressable>;
      })}
    </View>
  );
}

const transition = { transitionProperty: 'background-color, box-shadow', transitionDuration: '160ms', cursor: 'pointer' } as ViewStyle;

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 3, gap: 2, borderRadius: radius.md },
  segment: { flex: 1, minWidth: 0, minHeight: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm, borderRadius: radius.sm + 1 },
  selected: { boxShadow: '0 1px 3px #0d10131f, 0 1px 1px #0d10130d' },
  label: { ...type.label, fontSize: 13, lineHeight: 18 },
});
