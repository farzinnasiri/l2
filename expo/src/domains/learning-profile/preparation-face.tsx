import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { Circle, G, Path, Rect, Svg } from 'react-native-svg';
import type { L2Expression } from '@l2/platform/sensory/model';
import type { LanguageDressing } from '@l2/domains/learning-profile/ui/getting-ready/getting-ready-content';
import { CoachFace } from '@/domains/coaching/coach-face';

const art: Record<LanguageDressing['accessory'], React.ReactNode> = {
    mustache: (
        <Svg width="100%" height="100%" viewBox="0 0 160 64">
            <Path
                d="M80 29C68 10 52 12 40 24 29 35 17 34 5 20c0 22 19 36 38 28 15-6 25-16 37-19 12 3 22 13 37 19 19 8 38-6 38-28-12 14-24 15-35 4-12-12-28-14-40 5Z"
                fill="#211a14"
            />
            <Path d="M71 28c3-6 15-6 18 0-3 7-15 7-18 0Z" fill="#2c2017" />
        </Svg>
    ),
    glasses: (
        <Svg width="100%" height="100%" viewBox="0 0 180 64"
            fill="#27231922"
            stroke="#272319"
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
     >
            <Path d="M10 18 3 12M170 18l7-6" />
            <Rect x="12" y="14" width="62" height="38" rx="15" />
            <Rect x="106" y="14" width="62" height="38" rx="15" />
            <Path d="M74 27c10-8 22-8 32 0" />
        </Svg>
    ),
    carnation: (
        <Svg width="100%" height="100%" viewBox="0 0 100 120">
            <Path d="M50 55c1 26 10 39 25 57M58 82c10-1 18-7 22-15" fill="none" stroke="#215336" strokeWidth={7} strokeLinecap="round" />
            <Path d="M59 84c13-2 22-9 25-20-13 1-22 8-25 20Z" fill="#318355" />
            <G fill="#d33135" stroke="#a42529" strokeWidth={2}>
                <Circle cx="50" cy="34" r="19" />
                <Circle cx="31" cy="39" r="17" />
                <Circle cx="69" cy="39" r="17" />
                <Circle cx="39" cy="21" r="16" />
                <Circle cx="61" cy="21" r="16" />
                <Circle cx="50" cy="42" r="17" />
            </G>
            <Circle cx="50" cy="34" r="12" fill="#ee5658" />
        </Svg>
    ),
    scarf: (
        <Svg width="100%" height="100%" viewBox="0 0 220 105">
            <Path d="M27 18c39 27 127 29 166 0l-9 37c-42 22-106 22-148 0L27 18Z" fill="#f7f0dc" stroke="#baa885" strokeWidth={2} />
            <Path d="M47 35c38 17 88 20 126 7-36 27-92 31-137 13l11-20Z" fill="#178349" />
            <Path d="m143 56 38-4-11 48-24-19Z" fill="#178349" />
            <Path d="m171 53 23-4 7 43-31 8Z" fill="#c52f37" />
            <Path d="M140 49c13-6 30-3 38 7-5 13-22 19-37 11-5-7-5-12-1-18Z" fill="#f7f0dc" stroke="#8e8067" strokeWidth={2} />
        </Svg>
    ),
};

const positions = {
  mustache: { left: 0.255, top: 0.58, width: 0.49, height: 0.22 },
  glasses: { left: 0.15, top: 0.31, width: 0.7, height: 0.25 },
  carnation: { left: 0.75, top: -0.01, width: 0.32, height: 0.38 },
  scarf: { left: 0.09, top: 0.76, width: 0.82, height: 0.39 },
};

export function PreparationFace({ expression, size, accessory, colors }: {
  expression: L2Expression; size: number; accessory?: LanguageDressing['accessory']; colors?: LanguageDressing['face'];
}) {
  const reduced = useReducedMotion();
  const position = accessory && positions[accessory];
  return <View style={{ width: size, height: size * (accessory === 'scarf' ? 1.15 : 1) }}>
    <CoachFace expression={expression} size={size} />
    {colors && <View pointerEvents="none" style={{ position: 'absolute', inset: 0, width: size, height: size }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={47.5} strokeWidth={5} stroke={colors.outer} fill="none" />
        <Circle cx={50} cy={50} r={42.3} strokeWidth={5.4} stroke={colors.inner} fill="none" />
      </Svg>
    </View>}
    {accessory && position && <Animated.View key={accessory} pointerEvents="none"
      entering={reduced ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out)}
      style={{ position: 'absolute', left: position.left * size, top: position.top * size,
        width: position.width * size, height: position.height * size }}>
      {art[accessory]}
    </Animated.View>}
  </View>;
}
