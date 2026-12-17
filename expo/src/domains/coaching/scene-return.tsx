import { useQuery } from 'convex/react';
import { ChevronRight, Image } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Label, PressableScale, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';

export function SceneReturn({ learningProfileId, onOpen }: {
  learningProfileId: Id<'learningProfiles'>;
  onOpen: (id: Id<'coachSessions'>) => void;
}) {
  const scene = useQuery(api.domains.scene_description.practice_interface.returnToScene, { learningProfileId });
  const colors = useColors();
  if (!scene) return null;
  const pending = scene.status !== 'ready' && scene.status !== 'failed';
  const label = pending ? 'Creating your picture…' : scene.status === 'ready' ? 'Your scene is ready' : 'Couldn’t create your scene';
  return <PressableScale accessibilityRole="button" accessibilityLabel={`${label}. ${scene.title}`}
    onPress={() => { haptic('light'); onOpen(scene.coachSessionId); }}
    contentStyle={[styles.row, { backgroundColor: colors.accentSoft }]}>
    {pending ? <ActivityIndicator size="small" color={colors.accent} /> : <Image size={20} color={colors.accent} />}
    <View style={styles.copy}>
      <Label style={styles.label} accessibilityLiveRegion="polite">{label}</Label>
      <Label numberOfLines={1} variant="caption">{scene.title}</Label>
    </View>
    <ChevronRight size={18} color={colors.accent} />
  </PressableScale>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 12, borderRadius: 16 },
  label: { fontFamily: 'Inter-SemiBold' },
  copy: { flex: 1, gap: 2 },
});
