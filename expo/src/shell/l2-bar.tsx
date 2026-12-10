import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { ActionMenu } from '@/components/action-menu';
import { useColors } from '@/components/ui';
import { bringIntoTalkItems, type BringIntoTalk } from '@/domains/coaching/coach-attachments';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';
import { PHONE_COMPOSER_HEIGHT } from '@/domains/coaching/phone-composer';
import { haptic } from '@/platform/haptics';
import { useCoachDock } from '@/shell/coach-dock';
import { openComposer } from '@/shell/quick-composer';

const MESSAGE_L2 = { id: -1, label: 'Message L2', expression: 'happy' as const, open: false, disabled: false,
  press: () => { haptic('light'); openComposer({}); } };

const BRING_IN = bringIntoTalkItems({ images: true, focus: true, full: false });

/**
 * The L2 bar above the tab bar. On a screen with its own L2 (a Library list, say) it carries that screen's
 * coach; everywhere else it opens the quick composer, and its + opens the composer with a photo or a focus.
 */
export function L2Bar({ inline }: { inline: boolean }) {
  const p = useColors();
  const dock = useCoachDock();
  const coach = dock.coach ? { ...dock.coach, press: () => { haptic('light'); dock.coach?.press(); } } : MESSAGE_L2;
  const plus = !dock.coach && !inline && <ActionMenu label="Add photos or a Conversation Focus" items={BRING_IN}
    onSelect={id => openComposer({ bringIn: id as BringIntoTalk })}>
    <View style={styles.plus}><Plus size={22} strokeWidth={2.2} color={p.text} /></View>
  </ActionMenu>;
  return <CoachDockBar dock={{ coach }} bare inline={inline} leading={plus} />;
}

const styles = StyleSheet.create({
  plus: { width: PHONE_COMPOSER_HEIGHT, height: PHONE_COMPOSER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
