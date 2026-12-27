import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { L2Expression } from '@shared/sensory/model';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import type { L2FaceProps } from '@/platform/sensory/l2-face/face-motion';
import { enter } from '@/theme/motion';
import type { LanguageDressing } from '../language-dressing';
import { PreparationFace } from '../preparation-face';
import { useStageColors } from './stage';

const SMALLEST_FACE = 36;

export function SpeakingL2({ says, translation, language, expression, doing, size = 104, dressed }: {
  says?: string; translation?: string; language?: string; expression: L2Expression; doing?: L2FaceProps['doing']; size?: number; dressed?: LanguageDressing;
}) {
  const c = useStageColors();
  const [space, setSpace] = useState<number>();
  const [bubble, setBubble] = useState(0);
  const room = space === undefined ? size : space - styles.space.paddingBottom - (says ? bubble + styles.space.gap : 0);
  const fitted = Math.floor(Math.min(size, dressed ? room / 1.15 : room));
  return <View style={styles.space} onLayout={event => setSpace(event.nativeEvent.layout.height)}>
    {says ? <Animated.View key={says} entering={enter.rise} onLayout={event => setBubble(event.nativeEvent.layout.height)} style={[styles.bubble, { backgroundColor: c.card }]}>
      <Text accessibilityLanguage={language} accessibilityLiveRegion="polite" style={[styles.words, says.length > 60 && styles.longWords, { color: c.cardInk }]}>{says}</Text>
      {!!translation && <Text style={[styles.translation, { color: c.cardQuiet }]}>{translation}</Text>}
      <View style={[styles.tail, { borderTopColor: c.card }]} />
    </Animated.View> : null}
    {fitted < SMALLEST_FACE ? null : dressed ? <PreparationFace expression={expression} size={fitted} colors={dressed.face} accessory={dressed.accessory} />
      : <L2Face expression={expression} doing={doing} size={fitted} />}
  </View>;
}

const styles = StyleSheet.create({
  space: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', gap: 20, paddingBottom: 16, overflow: 'hidden' },
  bubble: { maxWidth: '100%', borderRadius: 26, paddingHorizontal: 22, paddingVertical: 16 },
  words: { fontFamily: 'Inter-Bold', fontSize: 24, lineHeight: 30, letterSpacing: -0.5, textAlign: 'center' },
  longWords: { fontSize: 20, lineHeight: 26 },
  translation: { marginTop: 4, fontFamily: 'Inter-Regular', fontSize: 15, lineHeight: 20, textAlign: 'center' },
  tail: { position: 'absolute', bottom: -13, alignSelf: 'center', left: '50%', marginLeft: -12, width: 0, height: 0,
    borderLeftWidth: 12, borderRightWidth: 12, borderTopWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
});
