import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Activity, Check, GraduationCap, Sparkle, Sprout } from "lucide-react-native";
import Animated, { interpolateColor, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useColors } from "@/components/ui";
import type { Palette } from "@/theme/appearance";
import { motionTiming } from "@/theme/motion";

export const TERM_STATUSES = ["New", "Learning", "Practicing", "Confident", "Mastered"] as const;
// "New" is a sparkle, not a star: the star means a favorite everywhere in L2.
const STATUS_ICONS = [Sparkle, Sprout, Activity, GraduationCap, Check] as const;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function termStatusColor(status: number, colors: Palette) {
  if (status === 0) return colors.muted;
  if (status === 1) return colors.warning;
  if (status === 4) return colors.success;
  return interpolateColor(status === 2 ? 0.45 : 0.8, [0, 1], [colors.warning, colors.success], "LAB");
}

export function formatReviewCount(count: number) {
  return `${count} ${count === 1 ? "review" : "reviews"}`;
}

export function LevelProgressRing({ status, reviewCount }: { status: 0 | 1 | 2 | 3 | 4; reviewCount: number }) {
  const colors = useColors();
  const color = termStatusColor(status, colors);
  const Icon = STATUS_ICONS[status];
  const size = 40;
  const center = size / 2;
  const strokeWidth = 5;
  const radius = size * 0.45 - strokeWidth / 2 + 1;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(status / 4);
  useEffect(() => {
    progress.set(withTiming(status / 4, motionTiming("surface")));
  }, [progress, status]);
  const arc = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.get()),
    opacity: progress.get() > 0 ? 1 : 0,
  }));

  return (
    <View accessible accessibilityRole="image"
      accessibilityLabel={`Status: ${TERM_STATUSES[status]}. ${formatReviewCount(reviewCount)}.`}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
        <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
          <Circle cx={center} cy={center} r={radius} stroke={colors.border} strokeWidth={strokeWidth}
            fill="none" strokeDasharray={status === 0 ? "2 2" : undefined} />
          <AnimatedCircle cx={center} cy={center} r={radius} stroke={color} strokeWidth={strokeWidth}
            fill="none" strokeLinecap="round" strokeDasharray={[circumference, circumference]} animatedProps={arc} />
        </Svg>
      </View>
      <Icon size={14} color={color} strokeWidth={status === 4 ? 3 : 2} />
    </View>
  );
}
