import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/theme/appearance';

/**
 * The one progress mark L2 uses for "how much of this is done": plan rows, time with the language,
 * challenges. Full turns into a filled check in the success colour.
 */
export function ProgressRing({ progress, size = 32, stroke = 3.5, color, children, label }: {
  progress: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string;
}) {
  const p = useColors();
  const value = Math.max(0, Math.min(1, progress));
  const done = value >= 1;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return <View accessible={!!label} accessibilityRole={label ? 'progressbar' : undefined} accessibilityLabel={label}
    accessibilityValue={label ? { min: 0, max: 100, now: Math.round(value * 100) } : undefined}
    style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    {done ? <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.success, alignItems: 'center', justifyContent: 'center' }}>
      <Check size={size * 0.5} strokeWidth={3} color="#ffffff" />
    </View> : <>
      <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.border} strokeWidth={stroke} fill="none" />
        {value > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={color ?? p.accent} strokeWidth={stroke} fill="none"
          strokeLinecap="round" strokeDasharray={`${length * value} ${length}`} rotation={-90} origin={`${size / 2},${size / 2}`} />}
      </Svg>
      {children}
    </>}
  </View>;
}
