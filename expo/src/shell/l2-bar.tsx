import { useEffect } from 'react';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';
import { haptic } from '@/platform/haptics';
import { useCoachDock } from '@/shell/coach-dock';
import { closeComposer, openComposer } from '@/shell/quick-composer';

const MESSAGE_L2 = { id: -1, label: 'Message L2', expression: 'happy' as const, open: false, disabled: false,
  press: () => { haptic('light'); openComposer({}); } };

/**
 * The L2 bar above the tab bar. On a screen with its own L2 (a Library list, say) it carries that screen's
 * coach; everywhere else it opens the quick composer.
 */
export function L2Bar({ inline }: { inline: boolean }) {
  const dock = useCoachDock();
  useEffect(() => () => closeComposer(), []);
  const coach = dock.coach ? { ...dock.coach, press: () => { haptic('light'); dock.coach?.press(); } } : MESSAGE_L2;
  return <CoachDockBar dock={{ coach, actions: dock.actions }} bare inline={inline} />;
}
