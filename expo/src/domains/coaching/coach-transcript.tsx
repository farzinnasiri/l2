import { ArrowDown } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeInUp, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useQuery } from 'convex/react';
import { api } from '@backend/_generated/api';
import { Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { motionTiming } from '@/theme/motion';
import { MessageBubble, TurnBubble, type CoachSelectionOptions } from './coach-message';
import type { CoachMessage, PendingTurn } from './use-coach-conversation';

const timing = motionTiming('ui');
export const coachLayout = LinearTransition.duration(timing.duration).easing(timing.easing).reduceMotion(timing.reduceMotion);
const appear = FadeIn.duration(timing.duration).easing(timing.easing);
const arrive = FadeInUp.withInitialValues({ transform: [{ translateY: 8 }] }).duration(timing.duration).easing(timing.easing);

const pendingKey = (role: string, turn: PendingTurn) => `${role}:${turn.clientTurnId}`;
const replyStagger = 280;
const web = Platform.OS === 'web';

function MeasuredReply({ children }: { children: ReactNode }) {
  const height = useSharedValue(-1);
  const reduced = useReducedMotion();
  const frame = useAnimatedStyle(() => ({ height: height.get() < 0 ? undefined : height.get() }));
  return <Animated.View style={[styles.measuredReply, frame]}>
    <View onLayout={({ nativeEvent: { layout } }) => {
      const next = Math.ceil(layout.height);
      if (height.get() < 0 || reduced) height.set(next);
      else height.set(withTiming(next, timing));
    }}>{children}</View>
  </Animated.View>;
}

export function CoachTurns({ messages, pending, error, hideAvatar, waitingLabel, onTranslate, ...selection }: {
  messages: CoachMessage[]; pending: PendingTurn | null; error?: ReactNode; hideAvatar?: boolean; waitingLabel?: string; onTranslate?: () => void;
} & Omit<CoachSelectionOptions, 'selectionContext'>) {
  const reduced = useReducedMotion();
  const [pendingReply, setPendingReply] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (pending) setPendingReply(pendingKey('assistant', pending));
  }, [pending]);
  const activeKeys = new Set<string>();
  const keys = messages.map(message => {
    const turnKey = message.clientTurnId && `${message.role}:${message.clientTurnId}`;
    const key = turnKey && !activeKeys.has(turnKey) ? turnKey : message._id;
    activeKeys.add(key);
    return key;
  });
  const pendingUserKey = pending && pendingKey('user', pending);
  const pendingReplyKey = pending && pendingKey('assistant', pending);
  const latestReplyKey = messages.at(-1)?.role === 'assistant' ? keys.at(-1) : undefined;
  const firstReply = keys.indexOf(pendingReply ?? '');
  const nextLearner = firstReply < 0 ? -1 : messages.findIndex((message, index) => index > firstReply && message.role === 'user');
  const rows = messages.map((message, index) => {
    const key = keys[index];
    const previous = messages[index - 1];
    const selectionContext = {
      speaker: message.role === 'user' ? 'Learner' : 'L2',
      previous: previous ? `${previous.role === 'user' ? 'Learner' : 'L2'}: ${previous.content}` : undefined,
    } as const;
    return {
      key,
      bubble: message.role === 'user'
        ? <TurnBubble mine content={message.content} hideAvatar={hideAvatar} {...selection} selectionContext={selectionContext}
          images={message.images?.map(image => ({ ...image, name: image.fileName, uri: image.url }))} />
        : <CoachReplyEntrance enter={key === pendingReply}>
          <MessageBubble message={message} hideAvatar={hideAvatar} onTranslate={onTranslate} {...selection} selectionContext={selectionContext} />
        </CoachReplyEntrance>,
      entering: firstReply >= 0 && index > firstReply && (nextLearner < 0 || index < nextLearner)
        ? (reduced ? appear : web ? arrive : arrive.delay((index - firstReply) * replyStagger)) : undefined as typeof appear | typeof arrive | undefined,
    };
  });
  if (pending && pendingUserKey && !activeKeys.has(pendingUserKey)) rows.push({
    key: pendingUserKey,
    bubble: <TurnBubble mine content={pending.content} images={pending.previews} hideAvatar={hideAvatar} {...selection} />,
    entering: reduced ? appear : arrive,
  });
  if (pending && pendingReplyKey && !activeKeys.has(pendingReplyKey)) rows.push({
    key: pendingReplyKey,
    bubble: <PendingReply pending={pending} hideAvatar={hideAvatar} waitingLabel={waitingLabel} error={error} />,
    entering: reduced ? appear : arrive,
  });

  if (!rows.length) return null;
  return <View style={styles.turns}>
    {web && <style href="l2-coach-turn-entrance" precedence="default">{webEntranceCss}</style>}
    {rows.map(({ key, bubble, entering }) => {
      const live = key === pendingReplyKey || key === latestReplyKey ? 'polite' : undefined;
      if (web) {
        return <View key={key} accessibilityLiveRegion={live}
          {...(entering ? { dataSet: { coachTurnEntrance: 'arrive' } } : {})}>{bubble}</View>;
      }
      return <Animated.View key={key} entering={entering} collapsable={false} accessibilityLiveRegion={live}>
        {key === pendingReply || key === pendingReplyKey ? <MeasuredReply>{bubble}</MeasuredReply> : bubble}
      </Animated.View>;
    })}
  </View>;
}

function PendingReply({ pending, hideAvatar, waitingLabel, error }: {
  pending: PendingTurn; hideAvatar?: boolean; waitingLabel?: string; error?: ReactNode;
}) {
  const { learningProfileId } = useL2();
  const failed = !!pending.failure;
  const work = useQuery(api.domains.coaching.runs_interface.getCurrentWork,
    !failed && learningProfileId ? { learningProfileId } : 'skip');
  const line = work && work.activity !== 'replying' && work.clientTurnId === pending.clientTurnId ? `${work.line}…` : undefined;
  return <TurnBubble hideAvatar={hideAvatar} thinking={!failed} failed={failed} waitingLabel={line ?? waitingLabel}>
    {failed ? error : line ? <Animated.View key={line} entering={appear}><Label variant="muted">{line}</Label></Animated.View> : null}
  </TurnBubble>;
}

function CoachReplyEntrance({ enter, children }: { enter: boolean; children: ReactNode }) {
  if (web) return <View {...(enter ? { dataSet: { coachTurnEntrance: 'fade' } } : {})}>{children}</View>;
  return <Animated.View entering={enter ? appear : undefined}>{children}</Animated.View>;
}

const webEntranceCss = `
  @keyframes l2-coach-turn-arrive {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: none; }
  }
  @keyframes l2-coach-turn-fade { from { opacity: 0; } to { opacity: 1; } }
  [data-coach-turn-entrance] { animation: l2-coach-turn-fade 220ms cubic-bezier(.22, 1, .36, 1); }
  @media (prefers-reduced-motion: no-preference) {
    [data-coach-turn-entrance="arrive"] { animation-name: l2-coach-turn-arrive; }
  }
`;

export function useCoachTranscript(list: RefObject<ComponentRef<typeof ScrollView> | null>,
  messages: CoachMessage[], visible: boolean, scope: string | null) {
  const following = useRef(true);
  const scrollFrame = useRef<number | null>(null);
  const lastScroll = useRef({ offset: 0, contentHeight: 0, viewportHeight: 0 });
  const jumpingToEnd = useRef(false);
  const [away, setAway] = useState(false);
  const [unread, setUnread] = useState(0);
  const previous = useRef<{ scope: typeof scope; latest: string | undefined; assistants: Set<string> } | null>(null);
  const reduced = useReducedMotion();

  const follow = (animated = false) => {
    following.current = true;
    setAway(false);
    setUnread(0);
    jumpingToEnd.current = animated && !reduced;
    list.current?.scrollToEnd({ animated: jumpingToEnd.current });
  };

  const resetFollow = useEffectEvent(() => follow());
  useLayoutEffect(() => {
    const assistants = new Set(messages.filter(message => message.role === 'assistant').map(message => message._id));
    const latest = messages.at(-1)?._id;
    const before = previous.current;
    previous.current = { scope, latest, assistants };
    if (!before || before.scope !== scope) {
      resetFollow();
      return;
    }
    if (visible && following.current && web && latest !== before.latest && !jumpingToEnd.current) {
      list.current?.scrollToEnd({ animated: false });
    } else if (!following.current && visible) {
      const added = [...assistants].filter(key => !before.assistants.has(key)).length;
      if (added) setUnread(count => count + added);
    }
  }, [list, messages, scope, visible]);

  useEffect(() => () => {
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = null;
  }, [visible]);

  const resize = () => {
    if (!visible || !following.current) return;
    if (web && !jumpingToEnd.current) {
      list.current?.scrollToEnd({ animated: false });
      return;
    }
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      if (following.current) list.current?.scrollToEnd({ animated: false });
    });
  };

  const onScroll = useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentSize, contentOffset, layoutMeasurement } = nativeEvent;
    const atEnd = contentSize.height - contentOffset.y - layoutMeasurement.height < 32;
    const previous = lastScroll.current;
    const movement = contentOffset.y - previous.offset;
    const resized = contentSize.height !== previous.contentHeight || layoutMeasurement.height !== previous.viewportHeight;
    lastScroll.current = { offset: contentOffset.y, contentHeight: contentSize.height, viewportHeight: layoutMeasurement.height };
    if (!atEnd && jumpingToEnd.current && movement >= 0) return;
    jumpingToEnd.current = false;
    if (!atEnd && following.current && (resized || movement >= -1)) return;
    following.current = atEnd;
    setAway(!atEnd);
    if (atEnd) setUnread(0);
  }, []);

  return {
    follow, away: visible && away, unread,
    scrollProps: { onScroll, onScrollBeginDrag: () => { jumpingToEnd.current = false; }, onContentSizeChange: resize, onLayout: resize, scrollEventThrottle: 32 } as const,
  };
}

export function LatestCoachTurn({ unread, onPress }: { unread: number; onPress: () => void }) {
  const colors = useColors();
  return <View pointerEvents="box-none" style={styles.latestAnchor}>
    <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Latest reply, ${unread} unread` : 'Latest reply'}
      onPress={onPress} style={({ pressed }) => [styles.latest, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 }]}>
      <ArrowDown size={16} color={colors.text} />
      {unread > 0 && <Label variant="caption" color={colors.accent}>{unread}</Label>}
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  turns: { gap: 12, flexShrink: 0 },
  measuredReply: { overflow: 'hidden' },
  latestAnchor: { position: 'absolute', bottom: 6, left: 0, right: 0, alignItems: 'center' },
  latest: { height: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, boxShadow: '0 3px 12px #10182718' },
});
