import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, Clock, ExternalLink, type LucideIcon } from "lucide-react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useEffect, useState } from "react";
import { Card, Label, useColors } from "@/components/ui";
import { uiLayout } from "@/theme/layout";
import { motionTiming } from "@/theme/motion";

export function ReadingIcon({ label, Icon, selected, disabled, onPress, size = 17, targetSize = uiLayout.iconTarget, tone = "accent" }: {
  label: string; Icon: LucideIcon; selected?: boolean; disabled?: boolean; onPress: () => void;
  size?: number; targetSize?: number; tone?: "accent" | "warning" | "danger";
}) {
  const colors = useColors();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      accessibilityState={{ ...(selected === undefined ? {} : { selected }), disabled: !!disabled }}
      disabled={disabled} onPress={onPress} hitSlop={Math.max(0, (uiLayout.iconTarget - targetSize) / 2)}
      style={({ pressed }) => [styles.icon, {
        width: targetSize, height: targetSize, borderRadius: targetSize / 2,
        backgroundColor: selected ? (tone === "warning" ? colors.warningSoft : colors.accentSoft) : hovered || pressed ? colors.mutedSurface : "transparent",
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        borderColor: focused ? colors.focus : "transparent", borderWidth: 1,
      }]}>
      <Icon size={size} color={selected ? (tone === "warning" ? colors.warning : colors.accent) : hovered && tone === "danger" ? colors.danger : colors.muted} />
    </Pressable>
  );
}

export function ReadingProgress({ progress, complete, thickness = 6, label = "Reading progress" }: {
  progress: number; complete?: boolean; thickness?: number; label?: string;
}) {
  const colors = useColors();
  const percent = Math.min(100, Math.max(0, progress));
  const fill = useSharedValue(percent);
  useEffect(() => { fill.set(withTiming(percent, motionTiming("surface"))); }, [fill, percent]);
  const style = useAnimatedStyle(() => ({ width: `${fill.get()}%` }));
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      style={[styles.progress, { height: thickness, backgroundColor: colors.mutedSurface }]}>
      <Animated.View style={[styles.fill, { backgroundColor: complete ? colors.success : colors.accent }, style]} />
    </View>
  );
}

export function ReadingTile({ title, hook, medium, minutes, progress, complete, inProgress, source,
  onOpen, titleEditor, editAction, sideAction, footerActions, pending }: {
  title: string; hook?: string; medium?: string; minutes: number; progress: number;
  complete: boolean; inProgress: boolean; source?: string; onOpen: () => void;
  titleEditor?: ReactNode; editAction?: ReactNode; sideAction?: ReactNode; footerActions?: ReactNode; pending?: boolean;
}) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <Card variant="raised" style={[styles.card, focused && { borderColor: colors.focus }, pending && { opacity: 0.5 }]}>
      {!titleEditor && (
        <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={pending} onPress={onOpen} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={styles.cardTarget} />
      )}
      <View pointerEvents="box-none" style={styles.header}>
        <View pointerEvents="box-none" style={styles.main}>
          <View pointerEvents="box-none" style={styles.titleRow}>
            {titleEditor || (
              <>
                <Text accessibilityRole="header" aria-level={3} numberOfLines={1} style={[styles.title, { color: colors.text }]} pointerEvents="none">
                  {title}
                </Text>
                {editAction}
              </>
            )}
          </View>
          {!!hook && (
            <Text pointerEvents="none" numberOfLines={2} style={[styles.hook, { color: colors.muted }]}>💡 {hook}</Text>
          )}
          <View pointerEvents="box-none" style={styles.metadata}>
            {!!medium && <>
              <View pointerEvents="none"><Label variant="caption" style={[styles.medium, { backgroundColor: colors.mutedSurface }]}>{medium.toUpperCase()}</Label></View>
              <View pointerEvents="none"><Label variant="caption" style={styles.dot}>•</Label></View>
            </>}
            <View pointerEvents="none" style={styles.metaItem}>
              <Clock size={14} color={colors.muted} />
              <Label style={[styles.metaText, { color: colors.muted }]}>{minutes} min</Label>
            </View>
            {!!source && <>
              <View pointerEvents="none"><Label variant="caption" style={styles.dot}>•</Label></View>
              <View pointerEvents="none" style={styles.metaItem}>
                <ExternalLink size={14} color={colors.muted} />
                <Text numberOfLines={1} style={[styles.metaText, { color: colors.muted, flexShrink: 1 }]}>{source}</Text>
              </View>
            </>}
          </View>
        </View>
        {sideAction}
      </View>
      <View pointerEvents="none">
        <ReadingProgress progress={progress} complete={complete} />
      </View>
      <View pointerEvents="box-none" style={[styles.footer, footerActions ? styles.withActions : undefined]}>
        <View pointerEvents="none" style={styles.metaItem}>
          {complete ? (
            <><Check size={14} color={colors.success} /><Label variant="caption" color={colors.success} style={styles.status}>Completed</Label></>
          ) : inProgress ? (
            <Label variant="caption" style={styles.status}>{progress}% complete</Label>
          ) : (
            <Label color={colors.accent} style={[styles.status, styles.new, { backgroundColor: colors.accentSoft }]}>New</Label>
          )}
        </View>
        {!!footerActions && <View pointerEvents="box-none" style={styles.footerActions}>{footerActions}</View>}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16 },
  cardTarget: { ...StyleSheet.absoluteFill, borderRadius: uiLayout.cardRadius },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  main: { flex: 1, minWidth: 0, gap: 4 },
  titleRow: { flexDirection: "row", minHeight: 28, alignItems: "center", gap: 6 },
  title: { flexShrink: 1, minWidth: 0, fontFamily: "Inter-SemiBold", fontSize: 18, lineHeight: 28 },
  hook: { fontFamily: "Inter-Regular", opacity: 0.8, fontSize: 14, lineHeight: 20 },
  metadata: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 6, marginTop: 2 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%" },
  metaText: { fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20 },
  medium: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, fontSize: 11, lineHeight: 16, fontFamily: "Inter-SemiBold" },
  dot: { opacity: 0.5 },
  progress: { borderRadius: 12, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 12 },
  icon: { alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 20 },
  withActions: { minHeight: 40 },
  footerActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  status: { fontSize: 12, lineHeight: 16 },
  new: { fontFamily: "Inter-SemiBold", borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 },
});
