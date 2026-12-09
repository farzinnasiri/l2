import { Activity, Check, GraduationCap, Sparkle, Sprout } from "lucide-react-native";
import { interpolateColor } from "react-native-reanimated";
import { ProgressRing } from "@/components/progress-ring";
import { useColors } from "@/components/ui";
import type { Palette } from "@/theme/appearance";

export const TERM_STATUSES = ["New", "Learning", "Practicing", "Confident", "Mastered"] as const;
const STATUS_ICONS = [Sparkle, Sprout, Activity, GraduationCap, Check] as const;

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
  return <ProgressRing progress={status / 4} color={color} role="image"
    label={`Status: ${TERM_STATUSES[status]}. ${formatReviewCount(reviewCount)}.`}>
    <Icon size={14} color={color} strokeWidth={2} />
  </ProgressRing>;
}
