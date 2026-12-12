import { useEffect, useEffectEvent, useRef, type ComponentRef, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, Label, useColors } from "@/components/ui";
import { space, type } from "@/theme/tokens";

type Action = { label: string; disabled: boolean; onPress: () => void };

export function TaskFrame({ instruction, children, controls, action, onNumber, feedback }: {
  instruction: string;
  children: ReactNode;
  controls?: ReactNode;
  action?: Action;
  onNumber?: (index: number) => void;
  feedback?: { success: boolean; title: string };
}) {
  const colors = useColors();
  const root = useRef<ComponentRef<typeof View>>(null);
  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.defaultPrevented || !(event.target instanceof HTMLElement) ||
      event.target.closest("input, textarea, [contenteditable=true]")) return;
    if (event.key === "Enter" && action && !action.disabled && !event.target.closest('button, [role="button"]')) {
      event.preventDefault();
      action.onPress();
    } else if (onNumber && /^[1-9]$/.test(event.key)) {
      event.preventDefault();
      onNumber(Number(event.key) - 1);
    }
  });
  useEffect(() => {
    if (Platform.OS !== "web" || !(root.current instanceof HTMLElement)) return;
    const element = root.current;
    if (document.activeElement === document.body) element.focus({ preventScroll: true });
    element.addEventListener("keydown", shortcut);
    return () => element.removeEventListener("keydown", shortcut);
  }, []);
  return <View style={styles.fill} ref={root} tabIndex={-1} accessibilityLabel={instruction}>
    <ScrollView style={styles.fill} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.effort}>
        <Label style={styles.instruction} color={colors.muted}>{instruction}</Label>
        {children}
      </View>
    </ScrollView>
    {(controls || action) && <View style={styles.dock}>
      {controls}
      {feedback && <View style={[styles.status, { backgroundColor: feedback.success ? colors.successSoft : colors.warningSoft }]}>
        <Label accessibilityLiveRegion="polite" color={feedback.success ? colors.onSuccessSoft : colors.onWarningSoft}
          style={styles.instruction}>{feedback.title}</Label>
      </View>}
      {action && <Button {...action} />}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingVertical: space.lg },
  effort: { width: "100%", maxWidth: 536, alignSelf: "center", gap: space.lg },
  instruction: { ...type.label, textAlign: "center" },
  dock: { width: "100%", maxWidth: 480, alignSelf: "center", gap: space.sm, paddingVertical: space.sm },
  status: { padding: space.md, borderRadius: 12 },
});
