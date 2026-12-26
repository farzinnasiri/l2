import { useRouter } from 'expo-router';
import { ChevronRight, RotateCcw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Id } from '@backend/_generated/dataModel';
import { Label, PressableScale, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { MODE_IDENTITY, modeColors } from '@/theme/modes';
import { enter } from '@/theme/motion';
import { radius, space } from '@/theme/tokens';
import { useCarryOn } from './use-carry-on';

const STATES = {
  reading_lab: { preparing: 'L2 is writing it…', ready: 'Ready to read', underway: 'Keep reading' },
  guided_learning: { preparing: 'L2 is getting it ready…', ready: 'Ready to start', underway: 'Carry on' },
  roleplay: { preparing: 'L2 is setting the scene…', ready: 'Ready to start', underway: 'Carry on' },
  scene_description: { preparing: 'L2 is drawing it…', ready: 'Ready to describe', underway: 'Carry on' },
} as const;

export function CarryOn({ learningProfileId, limit }: { learningProfileId: Id<'learningProfiles'>; limit: number }) {
  const router = useRouter();
  const colors = useColors();
  const items = useCarryOn(learningProfileId)?.slice(0, limit);
  if (!items?.length) return null;
  return <Animated.View entering={enter.fade} style={styles.items}>
    {items.map(({ coachSessionId, kind, title, state }) => {
      const identity = MODE_IDENTITY[kind];
      const mode = modeColors(identity, colors.dark);
      const failed = state === 'failed';
      const status = failed ? 'Didn’t work. Tap to try again' : STATES[kind][state];
      return <PressableScale key={coachSessionId} accessibilityRole="button" accessibilityLabel={`${identity.label}. ${title}. ${status}`}
        onPress={() => { haptic('light'); router.push({ pathname: '/chat', params: { coachSessionId, fromHome: '1' } }); }}
        contentStyle={[styles.row, { backgroundColor: mode.surface, borderColor: mode.border }]}>
        <View style={styles.token}>{state === 'preparing' ? <L2Face size={40} doing="thinking" />
          : <identity.Icon size={24} strokeWidth={1.9} color={mode.ink} />}</View>
        <View style={styles.copy}>
          <Label numberOfLines={1} style={styles.title}>{title}</Label>
          <Label numberOfLines={1} variant="caption" color={failed ? colors.danger : mode.ink} style={styles.state}
            accessibilityLiveRegion="polite">{status}</Label>
        </View>
        {failed ? <RotateCcw size={17} color={colors.danger} /> : <ChevronRight size={18} color={mode.ink} />}
      </PressableScale>;
    })}
  </Animated.View>;
}

const styles = StyleSheet.create({
  items: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.sm, paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl },
  token: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 21 },
  state: { fontFamily: 'Inter-SemiBold' },
});
