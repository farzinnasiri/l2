import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { useFocusEffect } from "expo-router";
import { Platform } from "react-native";
import { usePanGesture } from "react-native-gesture-handler";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { COMPANION_FLIGHT_MS, companionStartFromOrigin, takeCompanionOrigin } from "@l2/platform/sensory/l2-face/companion-flight";
import {
  COMPANION_POSITION_KEY, companionBounds, parseCompanionPosition, placeCompanion,
  settleCompanion, type CompanionPosition,
} from "@l2/platform/sensory/l2-face/companion-position";
import { localValue } from "@/platform/storage/local-value";
import { dockHeight, uiLayout } from "@/theme/layout";
import { motionTiming } from "@/theme/motion";

let lastPosition: CompanionPosition | undefined;

function readPosition() {
  try { return parseCompanionPosition(localValue.get(COMPANION_POSITION_KEY), lastPosition); }
  catch { return parseCompanionPosition(null, lastPosition); }
}

function boundsFor(width: number, height: number, size: number, docked: boolean) {
  return companionBounds(width, height, size, docked && Platform.OS !== "web" ? dockHeight + uiLayout.dockBottomWide + 12 : 0);
}

export const desktopCompanionSize = Platform.OS === "web" ? 82 : 72;

export function desktopCompanionAnchor(width: number, height: number, docked: boolean) {
  return placeCompanion(readPosition(), boundsFor(width, height, desktopCompanionSize, docked), desktopCompanionSize);
}

export function useCompanionAnchor({ width, height, size, compact, docked, mobileTop, onDrag, onSettle, active }: {
  width: number; height: number; size: number; compact: boolean; docked: boolean; mobileTop: number;
  onDrag: () => void; onSettle: () => void; active: boolean;
}) {
  const [position, setPosition] = useState(readPosition);
  const reduced = useReducedMotion();
  const bounds = boundsFor(width, height, size, docked);
  const anchor = compact && Platform.OS !== "web" ? { edge: "right" as const, left: bounds.maxLeft, top: mobileTop, size }
    : placeCompanion(position, bounds, size);
  const { left, top } = anchor;
  const x = useSharedValue(left);
  const y = useSharedValue(top);
  const scale = useSharedValue(1);
  const moving = useSharedValue(false);
  const gestureSequence = useSharedValue(0);
  const dragStart = useSharedValue({ x: left, y: top });
  const view = useRef<ComponentRef<typeof Animated.View>>(null);

  useFocusEffect(useCallback(() => { setPosition(readPosition()); }, []));

  useLayoutEffect(() => {
    if (!active) return;
    // A face entering from Home owns both the flight and the settled position.
    // Read the face's offset relative to the viewport so safe area and route insets are respected.
    const node = view.current;
    if (Platform.OS === "web" && !compact && node instanceof HTMLElement) {
      const origin = takeCompanionOrigin();
      if (origin && !reduced) {
        const rect = node.getBoundingClientRect();
        const from = companionStartFromOrigin(origin, { width: size, height: size });
        const startX = from.x - (rect.left - x.get());
        const startY = from.y - (rect.top - y.get());
        const startScale = origin.width / size;
        // Put the first browser paint at Home before Reanimated drives the flight.
        node.style.transform = `translateX(${startX}px) translateY(${startY}px) scale(${startScale})`;
        x.set(startX);
        y.set(startY);
        scale.set(startScale);
        moving.set(true);
        const flight = { ...motionTiming("fast"), duration: COMPANION_FLIGHT_MS };
        x.set(withTiming(left, flight));
        y.set(withTiming(top, flight));
        scale.set(withTiming(1, flight, finished => {
          if (finished) moving.set(false);
        }));
        return;
      }
    }
    x.set(left);
    y.set(top);
    scale.set(1);
    moving.set(false);
  }, [active, compact, height, left, moving, reduced, scale, size, top, width, x, y]);

  function finish(next: CompanionPosition | null, sequence: number) {
    if (gestureSequence.get() !== sequence) return;
    onSettle();
    if (next) {
      lastPosition = next;
      try { localValue.set(COMPANION_POSITION_KEY, JSON.stringify(next)); } catch { /* In-memory position still works. */ }
      setPosition(next);
    }
    moving.set(false);
  }

  const gesture = usePanGesture({
    enabled: active && !compact,
    minDistance: 4,
    maxPointers: 1,
    onActivate: () => {
      "worklet";
      gestureSequence.set(value => value + 1);
      cancelAnimation(x);
      cancelAnimation(y);
      cancelAnimation(scale);
      scale.set(1);
      moving.set(true);
      dragStart.set({ x: x.get(), y: y.get() });
      scheduleOnRN(onDrag);
    },
    onUpdate: ({ translationX, translationY }) => {
      "worklet";
      const start = dragStart.get();
      x.set(Math.max(bounds.gap, Math.min(bounds.maxLeft, start.x + translationX)));
      y.set(Math.max(bounds.gap, Math.min(bounds.maxTop, start.y + translationY)));
    },
    onDeactivate: ({ canceled, velocityX, velocityY }) => {
      "worklet";
      const next = canceled ? position : settleCompanion(x.get(), y.get(), velocityX, velocityY, bounds);
      const landing = placeCompanion(next, bounds, size);
      const sequence = gestureSequence.get();
      x.set(withTiming(landing.left, motionTiming("fast")));
      y.set(withTiming(landing.top, motionTiming("fast"), finished => {
        if (finished) scheduleOnRN(finish, canceled ? null : next, sequence);
      }));
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));
  return { style, gesture, anchor, moving, view };
}
