import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useColors } from '@/components/ui';

export function RecordingWaveform({ sample, elapsed }: { sample: number; elapsed: number }) {
  const colors = useColors();
  const point = Math.floor(elapsed / 100);
  const [history, setHistory] = useState({ point: -1, samples: Array<number>(18).fill(-60) });
  if (point !== history.point) setHistory({ point, samples: [...history.samples.slice(1), sample] });
  return (
    <View accessibilityRole="image" accessibilityLabel="Live microphone signal" style={styles.waveform}>
      {history.samples.map((level, index) => (
        <View key={index} style={{ flex: 1, minWidth: 2, maxWidth: 5, borderRadius: 3, backgroundColor: colors.accent,
          height: Math.max(3, Math.min(26, (level + 60) / 60 * 26)) }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  waveform: { flex: 1, minWidth: 88, height: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2 },
});
