import { useMutation } from 'convex/react';
import { usePathname, useRouter } from 'expo-router';
import { Maximize2, Minimize2, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { useBottomChrome } from '@/shell/bottom-chrome';
import { uiLayout } from '@/theme/layout';
import { motionTiming } from '@/theme/motion';
import { coachSurfaceScopeKey } from '@/domains/coaching/surface';
import { CoachComposer, type ComposerHandle } from './coach-composer';
import { CoachTurns, LatestCoachTurn, coachLayout, useCoachTranscript } from './coach-transcript';
import { useContentInset } from '@/shell/sidebar-state';
import { desktopCompanionAnchor } from './companion-anchor';
import { dismissCoachSurface, useCoachSurface, type SurfaceRequest } from './surface-handoff';
import { useCoachConversation, type TurnInput } from './use-coach-conversation';
import { rememberSurfaceSession, resumableSurfaceSession, surfaceSessionResumeKey } from './surface-session-resume';

const surfaceLabels = {
  home: 'Today’s learning', reading_list: 'Readings', reading: 'This Reading',
  reading_lab_list: 'Reading Lab', reading_lab: 'This Reading', practice: 'Practice',
  term_library: 'Your Library', term: 'This Term', life: 'Borgo delle Tessere',
} as const;

export function SurfaceCoachHost() {
  const active = useCoachSurface();
  const { learningProfileId } = useL2();
  const path = usePathname();
  const { width, height } = useWindowDimensions();
  const inset = useContentInset();
  const lastLocation = useRef({ path, learningProfileId });
  useLayoutEffect(() => {
    const previous = lastLocation.current;
    lastLocation.current = { path, learningProfileId };
    if (previous.path !== path || previous.learningProfileId !== learningProfileId) dismissCoachSurface(true);
  }, [path, learningProfileId]);

  if (!active || active.profileId !== learningProfileId || !learningProfileId || path === '/home' || path === '/chat') return null;
  const docked = path === '/feed' || path === '/library';
  const kind = active.request.surface.kind;
  if (path === '/life' && kind !== 'life') return null;
  const anchored = width >= 640 && ((path === '/library' && kind === 'term_library') ||
    (path.startsWith('/term/') && kind === 'term') || (path === '/practice' && kind === 'practice') || (path === '/life' && kind === 'life'));
  return <ContextualCoachPanel key={`${learningProfileId}:${coachSurfaceScopeKey(active.request.surface)}`}
    learningProfileId={learningProfileId} open={active.open} request={active.request}
    docked={docked} anchor={anchored ? contentAnchor(desktopCompanionAnchor(width - inset, height, docked), inset) : undefined}
    onClose={() => dismissCoachSurface()} />;
}

function contentAnchor<T extends { left: number }>(anchor: T, inset: number): T {
  return { ...anchor, left: anchor.left + inset };
}

export function ContextualCoachPanel({ learningProfileId, open, onClose, request, docked = false, selectedPassage,
  anchor, trigger, onBusyChange, entryKey = request,
}: {
  learningProfileId: Id<'learningProfiles'>; open: boolean; onClose: () => void; request: SurfaceRequest;
  docked?: boolean; selectedPassage?: ReactNode;
  anchor?: { edge: 'left' | 'right' | 'top'; left: number; top: number; size: number };
  trigger?: { current: ComponentRef<typeof View> | null };
  entryKey?: object | null;
  onBusyChange?: (busy: boolean) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { profile } = useL2();
  const play = useInteractionSound();
  const { width, height } = useWindowDimensions();
  const [size, setSize] = useState({ width, height });
  const compact = width < 640;
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const resumeKey = surfaceSessionResumeKey(learningProfileId, request.surface);
  const [sessionId, setSessionId] = useState(() => resumableSurfaceSession(resumeKey));
  const selectSession = (id: Id<'coachSessions'>) => {
    rememberSurfaceSession(resumeKey, id);
    setSessionId(id);
  };
  const [draft, setDraft] = useState('');
  const [quickAction, setQuickAction] = useState<TurnInput['quickAction']>();
  const [dictating, setDictating] = useState(false);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(false);
  const promotion = useRef(false);
  const seenRequest = useRef<object | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);
  const composer = useRef<ComposerHandle>(null);
  const continueGeneral = useMutation(api.domains.coaching.interface.continueSurfaceGeneral);
  const conversation = useCoachConversation({ learningProfileId, coachSessionId: sessionId, selectSession, surface: request.surface });
  const { pending, busy, messages, session } = conversation;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const { follow, away, unread, scrollProps } = useCoachTranscript(scroller, messages, open, sessionId);
  const sendDisabled = busy || !!pending || opening || (!!sessionId && (!session || session.origin !== 'surface'));
  const label = request.contextLabel ?? surfaceLabels[request.surface.kind];
  const canPromote = messages.some(message => message.role === 'assistant') && !!sessionId;

  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  useEffect(() => {
    if (sessionId && session === null) setSessionId(null);
  }, [session, sessionId]);

  useEffect(() => {
    if (!open || seenRequest.current === entryKey) return;
    if (request.sendOnOpen && request.message && sendDisabled) return;
    if (request.sendOnOpen && request.message) {
      if (conversation.submit({ content: request.message, quickAction: request.quickAction })) {
        seenRequest.current = entryKey;
        setDraft('');
        setQuickAction(undefined);
        play('interaction.confirm');
        follow();
      }
    } else {
      seenRequest.current = entryKey;
      if (request.message !== undefined) setDraft(request.message);
      setQuickAction(request.quickAction);
    }
  }, [conversation, entryKey, follow, open, play, request, sendDisabled]);

  const closePanel = useEffectEvent(onClose);
  const restoreFocus = useEffectEvent(() => {
    if (trigger?.current) trigger.current.focus();
    else if (returnFocus.current?.isConnected) returnFocus.current.focus();
  });
  useEffect(() => {
    if (!open) { setDictating(false); return; }
    if (Platform.OS !== 'web') {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => { closePanel(); return true; });
      return () => listener.remove();
    }
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => panel.current?.focus());
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      closePanel();
    }
    window.addEventListener('keydown', escape);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', escape);
      requestAnimationFrame(() => restoreFocus());
    };
  }, [open]);

  function send(content: string, action?: TurnInput['quickAction']) {
    if (sendDisabled || dictating) return false;
    if (!conversation.submit({ content, quickAction: action })) return false;
    play('interaction.confirm');
    follow();
    return true;
  }

  async function promote() {
    if (!sessionId || busy || pending || promotion.current) return;
    promotion.current = true;
    setOpening(true);
    setOpenError(false);
    try {
      const next = await continueGeneral({ coachSessionId: sessionId });
      onClose();
      router.push({ pathname: '/chat', params: { coachSessionId: next.id, fromHome: '1' } });
    } catch { setOpenError(true); }
    finally { promotion.current = false; setOpening(false); }
  }

  const chrome = useBottomChrome(docked);
  const insets = useSafeAreaInsets();
  const clearance = chrome + 12;
  const widthAvailable = Math.min(width, size.width);
  const panelWidth = Math.max(0, Math.min(widthAvailable - 32, compact ? 480 : expanded ? 510 : 360));
  const panelTop = !compact && anchor?.edge === 'top' ? anchor.top + anchor.size + 12 : 16;
  const panelHeight = Math.max(0, Math.min(expanded ? (compact ? height : 560) : 400, Math.min(height, size.height) - clearance - panelTop));
  const leftForEdge = !anchor ? widthAvailable - panelWidth - 16
    : anchor.edge === 'left' ? anchor.left + anchor.size + 12
      : anchor.edge === 'right' ? anchor.left - panelWidth - 12
        : anchor.left + anchor.size / 2 - panelWidth / 2;
  const left = Math.max(16, Math.min(widthAvailable - panelWidth - 16, leftForEdge));
  const top = Math.max(16, Math.min(size.height - panelHeight - clearance,
    anchor ? anchor.top + (anchor.edge === 'top' ? anchor.size + 12 : 0) : size.height));
  const entering = reduced ? fadeIn : compact || !anchor || anchor.edge === 'top' ? fromBottom
    : anchor.edge === 'left' ? fromLeft : fromRight;
  const showPrompts = !messages.length && !pending && !draft.trim() && !dictating && (!sessionId || !!session);

  return <KeyboardAvoidingView pointerEvents="box-none" style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    onLayout={({ nativeEvent }) => {
      const { width, height } = nativeEvent.layout;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    }}>
    <View pointerEvents="box-none" style={compact ? [styles.mobile, { paddingBottom: clearance, paddingTop: insets.top + 12 }] : [styles.anchor, { left, top }]}>
      {open && <Animated.View entering={Platform.OS === 'web' ? entering : undefined}
        exiting={Platform.OS === 'web' ? fadeOut : undefined} layout={coachLayout}
        style={{ width: panelWidth, height: panelHeight, flexShrink: 1 }}>
        <View ref={panel} tabIndex={-1} accessibilityRole="dialog" accessibilityLabel={`L2 coach for ${label}`}
          style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.header, { borderColor: colors.border }]}>
            <Label numberOfLines={1} style={styles.label}>{label}</Label>
            <IconButton label={expanded ? 'Shrink L2 coach' : 'Expand L2 coach'} icon={expanded ? Minimize2 : Maximize2} size={16}
              selected={expanded} onPress={() => setExpanded(current => !current)} />
            <IconButton label="Close L2 coach" icon={X} size={17} onPress={onClose} />
          </View>
          {selectedPassage}
          <View style={styles.history}>
            <ScrollView ref={scroller} {...scrollProps} keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.transcript}>
              {showPrompts && <View style={styles.actions}>
                {request.prompts?.map(prompt => <Button key={prompt.label} label={prompt.label} variant="secondary"
                  disabled={sendDisabled} onPress={() => { send(prompt.message, prompt.quickAction); }} />)}
              </View>}
              <CoachTurns messages={messages} pending={pending} hideAvatar error={pending?.failure ? <>
                <Label variant="caption" color={colors.danger}>
                  {pending.failure === 'allowance' || pending.failure === 'session_allowance'
                    ? 'Your time with L2 is used up for now.' : 'Couldn’t send your message.'}
                </Label>
                <View style={styles.actions}>
                  <Button label="Retry" variant="secondary"
                    disabled={busy || pending.failure === 'session_allowance' || pending.failure === 'conflict' && session?.turnCount === pending.expectedTurnCount}
                    onPress={() => {
                      if (conversation.submit(pending, pending)) { play('interaction.confirm'); follow(); }
                    }} />
                  <Button label="Edit message" variant="ghost" disabled={busy} onPress={() => {
                    composer.current?.replace(draft.trim() ? `${pending.content}\n${draft}` : pending.content);
                    setQuickAction(pending.quickAction);
                    conversation.discardFailedTurn();
                  }} />
                </View>
              </> : undefined} />
            </ScrollView>
            {away && <LatestCoachTurn unread={unread} onPress={() => follow(true)} />}
          </View>
          <View style={styles.composer}>
            {openError && <Label variant="caption" color={colors.danger}>Couldn’t open the full conversation.</Label>}
            {canPromote && <Button label={opening ? 'Opening…' : 'Continue in General Conversation'} variant="ghost" disabled={sendDisabled}
              onPress={() => void promote()} />}
            <CoachComposer ref={composer} value={draft} onChange={setDraft} disabled={sendDisabled} compactSurface stacked={compact}
              onDictatingChange={setDictating} language={profile?.learningLanguage} placeholder={request.placeholder}
              onSend={() => {
                if (!send(draft, quickAction)) return;
                setDraft('');
                setQuickAction(undefined);
              }} />
          </View>
        </View>
      </Animated.View>}
    </View>
  </KeyboardAvoidingView>;
}

const timing = motionTiming('ui');
const fadeIn = FadeIn.duration(timing.duration).easing(timing.easing);
const fadeOut = FadeOut.duration(motionTiming('fast').duration);
const fromBottom = FadeInDown.withInitialValues({ transform: [{ translateY: 10 }] })
  .duration(timing.duration).easing(timing.easing).reduceMotion(timing.reduceMotion);
const fromLeft = FadeInLeft.withInitialValues({ transform: [{ translateX: -14 }] })
  .duration(timing.duration).easing(timing.easing).reduceMotion(timing.reduceMotion);
const fromRight = FadeInRight.withInitialValues({ transform: [{ translateX: 14 }] })
  .duration(timing.duration).easing(timing.easing).reduceMotion(timing.reduceMotion);

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 55 },
  mobile: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: uiLayout.mobileGutter },
  anchor: { position: 'absolute' },
  panel: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: uiLayout.sheetRadius, boxShadow: '0 14px 42px #10182726' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { flex: 1, fontSize: 14, fontFamily: 'Inter-SemiBold' },
  history: { flex: 1, minHeight: 0 },
  transcript: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16, gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  composer: { paddingHorizontal: 12, paddingBottom: 12, paddingTop: 4 },
});
