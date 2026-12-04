import { useQuery } from 'convex/react';
import { ArrowRight } from 'lucide-react-native';
import { useRef, type ComponentRef, type RefObject } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Label, useColors } from '@/components/ui';
import { HomeHeaderOverlay } from '@/domains/coaching/home-header-overlay';
import { goToTab } from '@/shell/navigation';
import { radius, space } from '@/theme/tokens';
import { useLockIn } from './lock-in-card';
import { TodaySummary } from './plan-tab';
import { TodayActivities } from './today-activities';
import { useLearningDate } from './use-learning-clock';

/**
 * Home's Today pill opened in place: the day's count over its landscape and
 * today's activities, without leaving Home. The full Plan is one step away.
 */
export function TodayIsland({ open, learningProfileId, trigger, onClose }: {
  open: boolean;
  learningProfileId: Id<'learningProfiles'>;
  trigger: RefObject<ComponentRef<typeof View> | null>;
  onClose: () => void;
}) {
  const colors = useColors();
  const date = useLearningDate();
  const overview = useQuery(api.domains.learning_plan.interface.getOverview, open ? { learningProfileId, ...date } : 'skip');
  const lockIn = useLockIn(learningProfileId);
  const after = useRef<(() => void) | null>(null);
  const then = (action: () => void) => { after.current = action; onClose(); };
  return <HomeHeaderOverlay kind="today" trigger={trigger} open={open} title="Today" onClose={onClose}
    onClosed={() => { const action = after.current; after.current = null; action?.(); }}>
    {overview && lockIn !== undefined ? <View style={styles.body}>
      <TodaySummary overview={overview} lockIn={lockIn?.status === 'active' ? lockIn : null} />
      <TodayActivities learningProfileId={learningProfileId} overview={overview} onNavigate={then} />
      <Pressable accessibilityRole="link" onPress={() => then(() => goToTab('/plan'))}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.plan, {
          borderColor: colors.border, backgroundColor: pressed || hovered ? colors.mutedSurface : 'transparent',
        }]}>
        <Label style={styles.planLabel}>Open Plan</Label>
        <ArrowRight size={16} color={colors.muted} />
      </Pressable>
    </View> : <Label variant="muted">Loading today…</Label>}
  </HomeHeaderOverlay>;
}

const styles = StyleSheet.create({
  body: { gap: space.md },
  plan: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm,
    paddingHorizontal: space.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, cursor: 'pointer' } as ViewStyle,
  planLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
});
