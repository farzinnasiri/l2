import { useMutation, useQuery } from 'convex/react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageCircle, Route, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { IconButton, Label, useColors } from '@/components/ui';
import { EverydayJourneyStart } from '@/domains/vocabulary/everyday-journey-start';
import { FEATURES } from '@l2/constants/features';
import { useServerBoundary } from './use-learning-clock';

const invitationApi = api.domains.learning_plan.journey_invitations_interface;

export function JourneyInvitation({ learningProfileId, onCatchUp }: { learningProfileId: Id<'learningProfiles'>; onCatchUp?: () => void }) {
  return <ProfileInvitation key={learningProfileId} learningProfileId={learningProfileId} onCatchUp={onCatchUp} />;
}

function ProfileInvitation({ learningProfileId, onCatchUp }: { learningProfileId: Id<'learningProfiles'>; onCatchUp?: () => void }) {
  const router = useRouter();
  const p = useColors();
  const interact = useMutation(invitationApi.interact);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey(key => key + 1), []);
  const data = useQuery(invitationApi.get, FEATURES.CATCH_UP_JOURNEY_ENABLED || FEATURES.EVERYDAY_1000_ENABLED
    ? { learningProfileId, refreshKey } : 'skip');
  const kind = data?.recommendation;
  useServerBoundary(data?.nextRefreshAt, refresh);
  const [everydayOpen, setEverydayOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const lean = useSharedValue(0);
  const wave = useAnimatedStyle(() => ({ transform: [{ rotate: `${lean.get()}deg` }] }));
  useEffect(() => {
    if (!kind || reduceMotion) return;
    lean.set(withRepeat(withSequence(
      withDelay(120, withTiming(-8, { duration: 350 })),
      withTiming(5, { duration: 350 }),
      withTiming(0, { duration: 560 }),
      withTiming(0, { duration: 5620 }),
    ), 3));
    return () => cancelAnimation(lean);
  }, [kind, lean, reduceMotion]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const presented = useRef<typeof kind>(null);

  useEffect(() => { if (data && !kind) presented.current = null; }, [data, kind]);
  useFocusEffect(useCallback(() => {
    if (!kind || presented.current === kind) return;
    presented.current = kind;
    void interact({ learningProfileId, kind, action: 'shown' }).catch(() => { presented.current = null; });
  }, [interact, kind, learningProfileId]));

  const Icon = kind === 'catch_up' ? MessageCircle : Route;
  async function act(action: 'opened' | 'dismissed') {
    if (!kind || busy) return;
    const invitation = kind;
    setBusy(true);
    setFailed(false);
    try {
      await interact({ learningProfileId, kind: invitation, action });
      if (action === 'opened') {
        if (invitation === 'catch_up') {
          if (onCatchUp) onCatchUp();
          else router.push({ pathname: '/catch-up', params: { catchUpProfile: learningProfileId } });
        }
        else setEverydayOpen(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return <>
    {kind && <View style={styles.container}>
      <View style={styles.line}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void act('opened')}
          onFocus={() => { cancelAnimation(lean); lean.set(0); }}
          onHoverIn={() => { cancelAnimation(lean); lean.set(0); }}
          style={({ pressed }) => [styles.link, { backgroundColor: pressed ? p.accentSurface : undefined }]}>
          <Animated.View style={[styles.icon, { backgroundColor: p.accentSoft }, wave]}><Icon size={18} color={p.accent} /></Animated.View>
          <Label color={p.accent} style={styles.linkLabel}>{kind === 'catch_up' ? 'Start a Catch-up Journey' : 'Try Everyday 1000'}</Label>
          <ArrowRight size={16} color={p.accent} />
        </Pressable>
        <IconButton icon={X} size={14} label="Dismiss Journey invitation for seven days" disabled={busy} onPress={() => void act('dismissed')} />
      </View>
      {failed && <Label variant="caption" color={p.danger} accessibilityLiveRegion="polite">Couldn’t update this invitation. Try again.</Label>}
    </View>}
    <EverydayJourneyStart learningProfileId={learningProfileId} open={everydayOpen} onClose={() => setEverydayOpen(false)} />
  </>;
}

const styles = StyleSheet.create({
  container: { alignSelf: 'center', maxWidth: '100%' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  link: { flexDirection: 'row', minHeight: 44, gap: 8, alignItems: 'center', paddingHorizontal: 6, borderRadius: 12 },
  icon: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  linkLabel: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 18 },
});
