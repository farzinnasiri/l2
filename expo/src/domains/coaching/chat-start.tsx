import { useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, FadeOutDown, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';

const heroGlide = LinearTransition.duration(260).easing(Easing.bezier(0.77, 0, 0.175, 1));
const starterIn = FadeIn.duration(200);
const starterAway = FadeOut.duration(140);
const starterIntoComposer = FadeOutDown.duration(240).easing(Easing.bezier(0.77, 0, 0.175, 1));

export function ChatStart({ starters, disabled, hidden, heroRef, onPick }: {
  starters: { message: string }[]; disabled: boolean; hidden: boolean;
  heroRef: RefObject<ComponentRef<typeof View> | null>; onPick: (content: string) => void;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<string | null>(null);
  return <Pressable accessible={false} onPress={Keyboard.dismiss} style={chatStart.wrap}>
    <Animated.View layout={reduced ? undefined : heroGlide} style={chatStart.hello}>
      <View ref={heroRef}><L2Face size={72} expression="happy" /></View>
      <Label variant="heading" style={chatStart.title}>What’s on your mind?</Label>
      <Label variant="muted" style={chatStart.center}>Write or talk. L2 answers in the language you’re learning.</Label>
    </Animated.View>
    <View style={chatStart.starters}>
      {!hidden && starters.slice(0, 3).map(starter => <Animated.View key={starter.message} entering={reduced ? undefined : starterIn}
        exiting={reduced ? starterAway : starter.message === picked ? starterIntoComposer : starterAway}>
        <Pressable accessibilityRole="button" accessibilityHint="Puts it in the message box" disabled={disabled}
          onPress={() => {
            haptic('light');
            setPicked(starter.message);
            requestAnimationFrame(() => onPick(starter.message));
          }}
          style={({ pressed }) => [chatStart.starter, { borderColor: colors.border, backgroundColor: pressed ? colors.mutedSurface : colors.card }]}>
          <Label numberOfLines={2} style={chatStart.starterLabel}>{starter.message}</Label>
        </Pressable>
      </Animated.View>)}
    </View>
  </Pressable>;
}

const chatStart = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 12, gap: 28 },
  hello: { alignItems: 'center', gap: 10, marginBottom: 'auto', marginTop: 'auto' },
  title: { fontFamily: 'Inter-Bold', fontSize: 22, lineHeight: 28, letterSpacing: -0.45, textAlign: 'center' },
  center: { textAlign: 'center', maxWidth: 300 },
  starters: { gap: 8 },
  starter: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center' },
  starterLabel: { fontFamily: 'Inter-Medium', fontSize: 15, lineHeight: 20 },
});
