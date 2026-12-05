import { useMutation } from 'convex/react';
import { useIsFocused } from 'expo-router';
import { ArrowRight, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Label, useColors } from '@/components/ui';
import { motionTiming } from '@/theme/motion';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import type { LanguageCode } from '@shared/learning-profile/languages';
import type { ProactiveInvitation } from '@backend/domains/coaching/presence/model';
import { selectProactiveInvitation, shouldPlanProactiveHomeInvitation, proactiveHomeInvitationDelay } from '@backend/domains/coaching/presence/proactive_invitations';
import { useProactiveHomeInvitation } from '@/domains/coaching/use-proactive-home-invitation';
import { createWideEvent } from '@shared/observability/wide-events';

type Plan = { invitation: ProactiveInvitation; showAt: number };
const nativePlans = new Map<string, Plan | null>();

export function useCoachHomeInvitation({ profileId, language, level, name, enabled }: {
  profileId: Id<'learningProfiles'>; language: LanguageCode; level: number; name?: string; enabled: boolean;
}) {
  const [nativeInvitation, setNativeInvitation] = useState<ProactiveInvitation | null>(null);
  const webInvitation = useProactiveHomeInvitation({
    enabled: enabled && Platform.OS === 'web',
    learningProfileId: profileId,
    language,
    proficiencyLevel: level,
    learnerName: name,
  });

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!enabled) {
      setNativeInvitation(null);
      return;
    }
    if (!nativePlans.has(profileId)) {
      nativePlans.set(profileId, shouldPlanProactiveHomeInvitation() ? {
        invitation: selectProactiveInvitation({ language, proficiencyLevel: level, localHour: new Date().getHours(), name }),
        showAt: Date.now() + proactiveHomeInvitationDelay(),
      } : null);
    }
    const plan = nativePlans.get(profileId);
    if (!plan) return;
    const showIfReady = () => {
      if (AppState.currentState === 'active' && Date.now() >= plan.showAt && nativePlans.get(profileId) === plan) {
        nativePlans.set(profileId, null);
        setNativeInvitation(plan.invitation);
      }
    };
    const timer = setTimeout(showIfReady, Math.max(0, plan.showAt - Date.now()));
    const subscription = AppState.addEventListener('change', showIfReady);
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [enabled, language, level, name, profileId]);

  return enabled ? webInvitation ?? nativeInvitation : null;
}

export function invitationEvent(profileId: string, invitation: ProactiveInvitation, action: string) {
  return createWideEvent('proactive_l2_invitation')
    .setUser(profileId)
    .set('surface.kind', 'chat')
    .set('proactive_invitation.template_id', invitation.templateId)
    .set('proactive_invitation.action', action);
}

export function CoachHomeBubble({ children, faceSize, onDismiss, closeLabel, busy = false }: {
  children: ReactNode; faceSize: number; onDismiss: () => void; closeLabel: string; busy?: boolean;
}) {
  const colors = useColors();
  const timing = motionTiming('ui');
  const reducedMotion = useReducedMotion();
  const entering = reducedMotion
    ? FadeIn.duration(timing.duration).easing(timing.easing)
    : FadeInDown.duration(timing.duration).easing(timing.easing).delay(40).withInitialValues({ transform: [{ translateY: 8 }] });
  return <View style={[styles.bubbleSpace, { width: 280 + faceSize / 2, marginLeft: -faceSize / 2 }]}>
    <Animated.View entering={entering} style={[styles.bubble, { borderColor: colors.border, backgroundColor: colors.card,
      paddingLeft: faceSize / 2 + 22, minHeight: faceSize * .62 }]}>
      {children}
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.dismiss, hovered && { backgroundColor: colors.mutedSurface }]} hitSlop={7}
        disabled={busy} onPress={onDismiss}><X size={14} color={colors.muted} /></Pressable>
    </Animated.View>
  </View>;
}

export function ProactiveInvitationCard({ invitation, profileId, faceSize, onDismiss, onOpen, onBusyChange }: {
  invitation: ProactiveInvitation; profileId: Id<'learningProfiles'>; faceSize: number;
  onDismiss: () => void; onOpen: (id: Id<'coachSessions'>) => void; onBusyChange: (busy: boolean) => void;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const create = useMutation(api.domains.coaching.interface.createProactiveGeneral);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const tracked = useRef(false);
  const playedCue = useRef(false);
  const focused = useIsFocused();
  const active = useRef(false);

  useEffect(() => {
    active.current = focused;
    return () => { active.current = false; };
  }, [focused]);

  useEffect(() => {
    if (!tracked.current) {
      tracked.current = true;
      invitationEvent(profileId, invitation, 'shown').success().emit();
    }
    if (playedCue.current) return;
    const timer = setTimeout(() => {
      playedCue.current = true;
      play('notification.companion');
    }, reducedMotion ? 0 : motionTiming('surface').duration);
    return () => clearTimeout(timer);
  }, [invitation, play, profileId, reducedMotion]);

  async function begin() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    onBusyChange(true);
    setError(false);
    try {
      const session = await create({ learningProfileId: profileId, templateId: invitation.templateId });
      invitationEvent(profileId, invitation, 'accepted').success().emit();
      if (active.current) onOpen(session.id);
    } catch (cause) {
      invitationEvent(profileId, invitation, 'accept_failed')
        .failure(cause instanceof Error ? cause : 'Proactive conversation could not start').emit();
      if (active.current) {
        setError(true);
        play('notification.error');
      }
    } finally {
      lock.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }

  return <CoachHomeBubble faceSize={faceSize} onDismiss={onDismiss} closeLabel="Dismiss L2 invitation" busy={busy}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${invitation.text} Reply`} accessibilityState={{ busy }}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.reply, hovered && { backgroundColor: colors.mutedSurface }]} disabled={busy} onPress={() => void begin()}>
      <Label style={styles.copy}>{invitation.text}</Label>
      <View style={styles.action}>
        <Label color={colors.accent} style={styles.replyLabel}>Reply</Label>
        {busy ? <ActivityIndicator size="small" color={colors.accent} /> : <ArrowRight size={13} color={colors.accent} />}
      </View>
    </Pressable>
    {error && <View accessibilityLiveRegion="polite" style={styles.error}>
      <Label variant="caption" color={colors.danger}>Could not start that conversation. Try again.</Label>
    </View>}
  </CoachHomeBubble>;
}

const styles = StyleSheet.create({
  bubbleSpace: { flexShrink: 1, minWidth: 0, zIndex: 1 },
  bubble: { borderTopRightRadius: 18, borderBottomRightRadius: 18,
    borderWidth: 1, borderLeftWidth: 0, justifyContent: 'center', overflow: 'hidden', boxShadow: '0 10px 24px #11182712' },
  reply: { minHeight: 44, justifyContent: 'center', gap: 7, paddingTop: 13, paddingBottom: 12, paddingRight: 38 },
  copy: { fontFamily: 'Inter-SemiBold', fontSize: 13, lineHeight: 18, textAlign: 'left' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  replyLabel: { fontFamily: 'Inter-Bold', fontSize: 11, lineHeight: 16 },
  dismiss: { position: 'absolute', right: 9, top: 9, width: 30, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  error: { paddingRight: 14, paddingBottom: 8 },
});
