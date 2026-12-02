import { enter, exit } from '@/theme/motion';
import { usePathname } from 'expo-router';
import { useMutation } from 'convex/react';
import { Check, X } from 'lucide-react-native';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useBottomChrome } from '@/shell/bottom-chrome';

type Receipt = { title: string; detail?: string; learningProfileId?: Id<'learningProfiles'>; entryId?: Id<'exposureEntries'> };
const Feedback = createContext<(receipt: Receipt) => void>(() => {});

export function useExposureFeedback() { return useContext(Feedback); }

export function ExposureFeedbackProvider({ children }: { children: ReactNode }) {
  const colors = useColors();
  const play = useInteractionSound();
  const remove = useMutation(api.domains.learning_plan.exposure_interface.remove);
  const [notice, setNotice] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const pendingUndo = useRef(false);
  const path = usePathname();
  const chrome = useBottomChrome(path === '/home' || path === '/library' || path === '/feed');

  useEffect(() => {
    if (!notice || busy) return;
    const timeout = setTimeout(() => setNotice(null), notice.entryId ? 8000 : 3200);
    return () => clearTimeout(timeout);
  }, [notice, busy]);

  async function undo(receipt: Receipt) {
    if (pendingUndo.current || !receipt.learningProfileId || !receipt.entryId) return;
    pendingUndo.current = true;
    setBusy(true);
    try {
      await remove({ learningProfileId: receipt.learningProfileId, entryId: receipt.entryId });
      play('interaction.confirm');
      setNotice(current => current === receipt ? { title: 'Time removed' } : current);
    } catch {
      play('notification.error');
      setNotice(current => current === receipt ? { ...receipt, detail: 'Couldn’t remove that time. Try again.' } : current);
    } finally { pendingUndo.current = false; setBusy(false); }
  }

  return <Feedback.Provider value={setNotice}>
    {children}
    {notice && <View pointerEvents="box-none" style={[styles.layer, { bottom: chrome + 12 }]}>
      <Animated.View entering={enter.rise} exiting={exit.fade} style={[styles.toast, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Check size={18} color={colors.success} />
        <View style={styles.copy} accessibilityLiveRegion="polite">
          <Label>{notice.title}</Label>
          {!!notice.detail && <Label variant="caption">{notice.detail}</Label>}
        </View>
        {notice.entryId && <Button label="Undo" variant="ghost" onPress={() => void undo(notice)} disabled={busy} />}
        <IconButton icon={X} label="Dismiss time confirmation" size={16} onPress={() => setNotice(null)} disabled={busy} />
      </Animated.View>
    </View>}
  </Feedback.Provider>;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 200 },
  toast: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, borderRadius: 16, borderWidth: 1, gap: 8,
    width: '100%', maxWidth: 500, boxShadow: '0 8px 24px #11182728' },
  copy: { flex: 1, minWidth: 0, paddingVertical: 8 },
});
