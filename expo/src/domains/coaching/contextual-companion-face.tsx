import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { hideCoachDock, newCoachDockId, showCoachDock } from "@/shell/coach-dock";
import { GestureDetector } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import type { L2Expression } from "@l2/platform/sensory/model";
import type { L2CompanionAnchor } from "@l2/platform/sensory/l2-face/companion-position";
import { CoachFace } from "./coach-face";
import { uiLayout } from "@/theme/layout";
import { useContentInset } from "@/shell/sidebar-state";
import { desktopCompanionSize, useCompanionAnchor } from "./companion-anchor";

export function ContextualCompanionFace({ label, expression, open, onPress, onClose, docked = false,
  suspended = false, disabled = false, mobileSize = 56, mobilePlacement = "reading", trigger, children,
}: {
  label: string; expression: L2Expression; open: boolean; onPress: () => void; onClose: () => void;
  docked?: boolean; suspended?: boolean; disabled?: boolean; mobileSize?: number;
  mobilePlacement?: "reading" | "upper" | "lower";
  trigger?: RefObject<ComponentRef<typeof View> | null>;
  children?: (anchor: L2CompanionAnchor) => ReactNode;
}) {
  const { width: windowWidth, height } = useWindowDimensions();
  // The face is placed inside the content area, which starts after the desktop sidebar.
  const width = windowWidth - useContentInset();
  const focused = useIsFocused();
  const compact = windowWidth < 640;
  const size = compact ? mobileSize : desktopCompanionSize;
  const mobileTop = Math.max(132, height * 0.323);
  // Tab screens on iOS and phone browsers dock the coach above the tab bar
  // instead of floating it over their rows. Android keeps the floating face
  // in the corner, where Material puts a screen's main action.
  const dockable = compact && docked && Platform.OS !== "android";
  const visible = focused && !suspended && (!compact || !open) && !dockable;
  const [dockId] = useState(newCoachDockId);
  const press = useRef(() => {});
  press.current = () => { if (open) onClose(); else onPress(); };
  useEffect(() => {
    if (!dockable || !focused || suspended) return;
    showCoachDock({ id: dockId, label, expression, open, disabled, press: () => press.current() });
  }, [disabled, dockId, dockable, expression, focused, label, open, suspended]);
  useEffect(() => {
    if (!dockable || !focused || suspended) hideCoachDock(dockId);
  }, [dockId, dockable, focused, suspended]);
  useEffect(() => () => hideCoachDock(dockId), [dockId]);
  const suppressPressUntil = useRef(0);
  const { style, gesture, anchor, moving, view } = useCompanionAnchor({
    width, height, size, compact, mobileTop, docked, active: visible,
    onDrag: () => { suppressPressUntil.current = Date.now() + 180; onClose(); },
    onSettle: () => { suppressPressUntil.current = Date.now() + 60; },
  });

  const placement = !compact || mobilePlacement === "reading" ? style
    : mobilePlacement === "lower" ? styles.lower : styles.upper;

  return <>
    {visible && <Animated.View ref={view} style={[styles.face, placement]} collapsable={false}>
      <GestureDetector gesture={gesture} touchAction={compact ? "manipulation" : "none"}>
        <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={open ? "Close L2 coach" : label}
          accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={() => {
            if (moving.get() || Date.now() < suppressPressUntil.current) return;
            if (open) onClose();
            else onPress();
          }} style={({ pressed }) => ({ opacity: pressed || disabled ? 0.82 : 1 })}>
          <CoachFace size={size} expression={expression} />
        </Pressable>
      </GestureDetector>
    </Animated.View>}
    {children?.(anchor)}
  </>;
}

const styles = StyleSheet.create({
  face: { position: "absolute", left: 0, top: 0, zIndex: 54, borderRadius: 999, boxShadow: "0 10px 32px #10182726" },
  lower: { left: "auto", top: "auto", bottom: 20, right: uiLayout.mobileGutter },
  upper: { left: "auto", top: "32%", right: uiLayout.mobileGutter },
});
