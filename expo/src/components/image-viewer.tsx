import { Image } from 'expo-image';
import { Minus, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { clamp, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleButton, Label, useColors } from '@/components/ui';

export function ImageViewer({ uri, alt, onClose }: { uri: string; alt: string; onClose: () => void }) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const scale = useSharedValue(1);
  const start = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const pinch = usePinchGesture({
    onActivate: () => { start.set(scale.get()); },
    onUpdate: event => { scale.set(clamp(start.get() * event.scale, 1, 5)); },
  });
  const pan = usePanGesture({
    onUpdate: event => {
      const boundX = size.width * (scale.get() - 1) / 2;
      const boundY = size.height * (scale.get() - 1) / 2;
      x.set(clamp(x.get() + event.changeX, -boundX, boundX));
      y.set(clamp(y.get() + event.changeY, -boundY, boundY));
    },
  });
  const gestures = useSimultaneousGestures(pinch, pan);
  const transform = useAnimatedStyle(() => {
    const boundX = size.width * (scale.get() - 1) / 2;
    const boundY = size.height * (scale.get() - 1) / 2;
    return { transform: [
      { translateX: clamp(x.get(), -boundX, boundX) },
      { translateY: clamp(y.get(), -boundY, boundY) },
      { scale: scale.get() },
    ] };
  });
  function zoom(delta: number) {
    scale.set(clamp(scale.get() + delta, 1, 5));
    if (scale.get() === 1) { x.set(0); y.set(0); }
  }
  return <Modal onRequestClose={onClose} animationType="fade" accessibilityLabel={alt}>
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background, paddingTop: top, paddingBottom: bottom }}>
      <View style={styles.toolbar}>
        <CircleButton label="Zoom out" icon={Minus} onPress={() => zoom(-1)} />
        <CircleButton label="Zoom in" icon={Plus} onPress={() => zoom(1)} />
        <View style={styles.space} />
        <CircleButton label="Close image" icon={X} onPress={onClose} />
      </View>
      <GestureDetector gesture={gestures} touchAction="none">
        <View style={styles.viewport} onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}>
          {failed ? <Label accessibilityLiveRegion="polite">Couldn’t load the image.</Label> :
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, transform]}>
              <Image source={{ uri }} alt={alt} style={styles.image} contentFit="contain" onError={() => setFailed(true)} />
            </Animated.View>}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  </Modal>;
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  space: { flex: 1 },
  viewport: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
});
