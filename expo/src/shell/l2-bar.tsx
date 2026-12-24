import { usePathname } from 'expo-router';
import { Mic, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { ActionMenu } from '@/components/action-menu';
import { Label, useColors } from '@/components/ui';
import { bringIntoTalkItems, type BringIntoTalk } from '@/domains/coaching/coach-attachments';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';
import { PHONE_COMPOSER_HEIGHT } from '@/domains/coaching/phone-composer';
import { haptic } from '@/platform/haptics';
import { useCoachDock } from '@/shell/coach-dock';
import { useL2 } from '@/shell/l2-provider';
import { openComposer } from '@/shell/quick-composer';
import { enter, exit } from '@/theme/motion';
import { homeComposerHints } from '@shared/coaching/composer_hints';

const MESSAGE_L2 = { id: -1, label: 'Message L2', expression: 'happy' as const, doing: undefined, open: false, disabled: false,
  press: () => { haptic('light'); openComposer({}); } };

const BRING_IN = bringIntoTalkItems({ images: true, focus: true, full: false });
const HINT_EVERY_MS = 6_000;

export function L2Bar({ inline }: { inline: boolean }) {
  const p = useColors();
  const dock = useCoachDock();
  const today = usePathname() === '/home';
  const coach = dock.coach ? { ...dock.coach, press: () => { haptic('light'); dock.coach?.press(); } } : MESSAGE_L2;
  const plus = !dock.coach && !inline && <ActionMenu label="Add photos or a Conversation Focus" items={BRING_IN}
    onSelect={id => openComposer({ bringIn: id as BringIntoTalk })}>
    <View style={styles.button}><Plus size={22} strokeWidth={2.2} color={p.text} /></View>
  </ActionMenu>;
  const mic = !inline && <Pressable accessibilityRole="button" accessibilityLabel="Speak a message to L2" hitSlop={4}
    onPress={() => { haptic('light'); openComposer({ dictate: true }); }}
    style={({ pressed }) => [styles.button, { opacity: pressed ? .6 : 1 }]}>
    <Mic size={21} strokeWidth={2.1} color={p.text} />
  </Pressable>;
  return <CoachDockBar dock={{ coach }} bare inline={inline} face={!today || !!dock.coach} leading={plus} trailing={mic}
    label={dock.coach ? undefined : <RotatingHint />} />;
}

function RotatingHint() {
  const p = useColors();
  const { profile } = useL2();
  const hints = homeComposerHints(profile?.learningLanguage ?? 'it');
  const [index, setIndex] = useState(() => Math.floor(Math.random() * hints.length));
  useEffect(() => {
    const timer = setInterval(() => setIndex(value => value + 1), HINT_EVERY_MS);
    return () => clearInterval(timer);
  }, []);
  return <View style={styles.hint} accessible={false} importantForAccessibility="no-hide-descendants">
    <Animated.View key={index} entering={enter.fade} exiting={exit.fade} style={StyleSheet.absoluteFill}>
      <Label numberOfLines={1} color={p.muted} style={styles.hintText}>{hints[index % hints.length]}</Label>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  button: { width: PHONE_COMPOSER_HEIGHT, height: PHONE_COMPOSER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  hint: { flex: 1, minWidth: 0, height: 20, marginLeft: 4 },
  hintText: { fontSize: 15, lineHeight: 20 },
});
