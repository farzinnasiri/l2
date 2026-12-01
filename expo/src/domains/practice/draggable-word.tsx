import { useRef, useState, type ComponentProps } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Animated, {
  LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming,
} from "react-native-reanimated";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { X } from "lucide-react-native";
import { IconButton, useColors } from "@/components/ui";
import { PRACTICE_MOTION } from "@l2/domains/practice/ui/practice-motion";
import { motionTiming } from "@/theme/motion";
import { PracticeTile } from "./practice-tile";
import type { Point } from "./sentence-drop";

const settlement = LinearTransition.springify().duration(PRACTICE_MOTION.layoutSpring.duration * 1000).dampingRatio(0.8);

export function DraggableWord({ enabled, onLayout, onDrop, onDragging, onPress, onRemove, raised, ...tile }: {
  enabled: boolean;
  onLayout: (event: LayoutChangeEvent) => void;
  onDrop?: (point: Point) => void;
  onDragging: (dragging: boolean) => void;
  onPress: () => void;
  onRemove?: () => void;
  raised?: boolean;
} & Pick<ComponentProps<typeof PracticeTile>, "label" | "selected" | "tone" | "accessibilityLabel" | "onKeyDown">) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const rotation = useSharedValue(0);
  const [dragging, setDragging] = useState(false);
  const origin = useRef<{ local: Point; absolute: Point } | null>(null);
  const lastDrag = useRef(0);
  const translation = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${rotation.get()}deg` }] }));
  const pan = usePanGesture({
    enabled: enabled && !!onDrop,
    minDistance: 5,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    activeCursor: "grabbing",
    runOnJS: true,
    onBegin: (event) => {
      origin.current = {
        local: { x: event.x, y: event.y },
        absolute: { x: event.absoluteX, y: event.absoluteY },
      };
    },
    onActivate: () => {
      lastDrag.current = Date.now();
      setDragging(true);
      onDragging(true);
    },
    onUpdate: (event) => {
      const start = origin.current?.absolute;
      if (start) {
        x.set(event.absoluteX - start.x);
        y.set(event.absoluteY - start.y);
      }
    },
    onDeactivate: (event) => {
      const start = origin.current;
      lastDrag.current = Date.now();
      x.set(0);
      y.set(0);
      setDragging(false);
      onDragging(false);
      if (!event.canceled && start) {
        onDrop?.({
          x: start.local.x + event.absoluteX - start.absolute.x,
          y: start.local.y + event.absoluteY - start.absolute.y,
        });
      }
    },
    onFinalize: () => { origin.current = null; },
  });

  return (
    <Animated.View layout={reducedMotion || dragging ? undefined : settlement}
      onLayout={onLayout} style={[{ maxWidth: "100%", zIndex: dragging ? 2 : 0, flexDirection: "row", alignItems: "center",
        borderRadius: 12, backgroundColor: onRemove ? colors.accent : undefined }, translation]}>
      <GestureDetector gesture={pan} touchAction={onDrop ? "none" : "manipulation"} userSelect="none">
        <View collapsable={false} style={{ flexShrink: 1 }}>
          <PracticeTile {...tile} raised={raised} disabled={!enabled} onPress={() => {
            if (Date.now() - lastDrag.current <= 120) return;
            if (!reducedMotion && tile.tone === "placed" && !tile.selected) {
              const timing = motionTiming("press");
              rotation.set(withSequence(withTiming(-2, timing), withTiming(0, timing)));
            }
            onPress();
          }} />
        </View>
      </GestureDetector>
      {onRemove && <IconButton icon={X} label={`Remove ${tile.label}`} size={16} color={colors.onAccent} onPress={onRemove} />}
    </Animated.View>
  );
}
