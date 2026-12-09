import { ArrowDown } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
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

const REVEAL_STEP = 450;
const phoneArrive = FadeInDown.withInitialValues({ opacity: 0, transform: [{ translateY: 10 }] }).duration(240).easing(timing.easing);

/**
 * On a phone, rows that arrive together come in one at a time, each a beat after the last, with L2's typing
 * dots in between. Nothing is laid out before it shows, so the thread never opens a gap and then fills it.
 * Rows already there when the thread opens, and older rows loaded above, show at once.
 */
function useRevealedRows(keys: string[], enabled: boolean) {
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(keys);
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(keys));
  const [arrived, setArrived] = useState<ReadonlySet<string>>(() => new Set());
  const queue = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(0);
  const signature = keys.join('|');
  useLayoutEffect(() => {
    const known = seen.current!;
    const lastKnown = keys.reduce((found, key, index) => known.has(key) ? index : found, -1);
    const fresh = keys.filter(key => !known.has(key));
    fresh.forEach(key => known.add(key));
    // A whole thread arriving (a different conversation, the first load) or older rows above show at once.
    const immediate = !enabled || fresh.length > 4 ? fresh : fresh.filter(key => keys.indexOf(key) < lastKnown);
    const queued = fresh.filter(key => !immediate.includes(key));
    if (immediate.length) setShown(current => new Set([...current, ...immediate]));
    queue.current.push(...queued);
    const pump = () => {
      timer.current = null;
      const next = queue.current.shift();
      if (!next) return;
      last.current = Date.now();
      setShown(current => new Set(current).add(next));
      setArrived(current => new Set(current).add(next));
      if (queue.current.length) timer.current = setTimeout(pump, REVEAL_STEP);
    };
    if (queue.current.length && !timer.current) {
      const wait = last.current + REVEAL_STEP - Date.now();
      if (wait <= 0) pump();
      else timer.current = setTimeout(pump, wait);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, enabled]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { shown, arrived, waiting: keys.some(key => !shown.has(key)) };
}

export function CoachTurns({ messages, pending, error, hideAvatar, waitingLabel, onTranslate, ...selection }: {
  messages: CoachMessage[]; pending: PendingTurn | null; error?: ReactNode; hideAvatar?: boolean; waitingLabel?: string; onTranslate?: () => void;
} & Omit<CoachSelectionOptions, 'selectionContext'>) {
  if (!web) return <PhoneTurns messages={messages} pending={pending} error={error} waitingLabel={waitingLabel} onTranslate={onTranslate} {...selection} />;
  return <DesktopTurns messages={messages} pending={pending} error={error} hideAvatar={hideAvatar} waitingLabel={waitingLabel} onTranslate={onTranslate} {...selection} />;
}

function turnKeys(messages: CoachMessage[]) {
  const activeKeys = new Set<string>();
  return messages.map(message => {
    const turnKey = message.clientTurnId && `${message.role}:${message.clientTurnId}`;
    const key = turnKey && !activeKeys.has(turnKey) ? turnKey : message._id;
    activeKeys.add(key);
    return key;
  });
}

function PhoneTurns({ messages, pending, error, waitingLabel, onTranslate, ...selection }: {
  messages: CoachMessage[]; pending: PendingTurn | null; error?: ReactNode; waitingLabel?: string; onTranslate?: () => void;
} & Omit<CoachSelectionOptions, 'selectionContext'>) {
  const reduced = useReducedMotion();
  const keys = turnKeys(messages);
  type Row = { key: string; role: 'user' | 'assistant'; bubble: ReactNode; pending?: boolean };
  const [wasPending, setWasPending] = useState<ReadonlySet<string>>(() => new Set());
  const rows: Row[] = messages.map((message, index) => {
    const previous = messages[index - 1];
    const selectionContext = {
      speaker: message.role === 'user' ? 'Learner' : 'L2',
      previous: previous ? `${previous.role === 'user' ? 'Learner' : 'L2'}: ${previous.content}` : undefined,
    } as const;
    // The last bubble of an L2 turn carries Listen and Translate for everything L2 said in that turn.
    let turnText: string | undefined;
    if (message.role === 'assistant' && messages[index + 1]?.role !== 'assistant') {
      let start = index;
      while (start > 0 && messages[start - 1].role === 'assistant' && !messages[start - 1].ui) start -= 1;
      turnText = messages.slice(start, index + 1).filter(item => !item.ui).map(item => item.content.trim()).join('\n');
    }
    return {
      key: keys[index], role: message.role === 'user' ? 'user' : 'assistant',
      bubble: <MessageBubble message={message} hideAvatar onTranslate={onTranslate} turnText={turnText} {...selection} selectionContext={selectionContext} />,
    };
  });
  const pendingUserKey = pending && pendingKey('user', pending);
  const pendingReplyKey = pending && pendingKey('assistant', pending);
  if (pending && pendingUserKey && !keys.includes(pendingUserKey)) rows.push({
    key: pendingUserKey, role: 'user', bubble: <TurnBubble mine content={pending.content} images={pending.previews} hideAvatar {...selection} />,
  });
  if (pending && pendingReplyKey && !keys.includes(pendingReplyKey)) rows.push({
    key: pendingReplyKey, role: 'assistant', pending: true,
    bubble: <PendingReply pending={pending} hideAvatar waitingLabel={waitingLabel} error={error} />,
  });
  useLayoutEffect(() => {
    if (pendingReplyKey) setWasPending(current => current.has(pendingReplyKey) ? current : new Set(current).add(pendingReplyKey));
  }, [pendingReplyKey]);
  const { shown, arrived, waiting } = useRevealedRows(rows.map(row => row.key), !reduced);
  const visible = rows.filter(row => shown.has(row.key));
  const typing = waiting && visible.at(-1)?.key !== pendingReplyKey;
  // While L2's reply is still on its way, the dots hold its place under its key, so the reply lands where they were.
  const hiddenPending = rows.find(row => row.pending && !shown.has(row.key));
  const typingKey = hiddenPending?.key ?? 'typing';
  if (!visible.length && !typing) return null;
  const latestReplyKey = visible.findLast(row => row.role === 'assistant')?.key;
  // One list, so the dots standing in for L2's reply and the reply itself are the same row.
  const items = [...visible, ...(typing ? [{ key: typingKey, role: 'assistant' as const, pending: true,
    bubble: hiddenPending?.bubble ?? <TurnBubble hideAvatar thinking waitingLabel={waitingLabel} /> }] : [])];
  return <View style={styles.phoneTurns}>
    {items.map((row, index) => <Animated.View key={row.key} collapsable={false}
      entering={row.pending ? appear : arrived.has(row.key) ? (reduced ? appear : phoneArrive) : undefined}
      accessibilityLiveRegion={row.key === latestReplyKey ? 'polite' : undefined}
      style={{ marginTop: index === 0 ? 0 : items[index - 1].role === row.role ? 3 : 14 }}>
      {row.role === 'assistant'
        ? <CoachReplyEntrance key={row.pending ? 'waiting' : 'reply'} enter={!row.pending && wasPending.has(row.key)}>{row.bubble}</CoachReplyEntrance>
        : row.bubble}
    </Animated.View>)}
  </View>;
}

function DesktopTurns({ messages, pending, error, hideAvatar, waitingLabel, onTranslate, ...selection }: {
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

  const settledHeight = useRef(0);
  const resize = (_width?: unknown, height?: unknown) => {
    if (!visible || !following.current) return;
    if (web && !jumpingToEnd.current) {
      list.current?.scrollToEnd({ animated: false });
      return;
    }
    // On a phone, a new bubble glides into view; a whole thread loading lands at its end without a long scroll.
    const grew = typeof height === 'number' ? height - settledHeight.current : 0;
    if (typeof height === 'number') settledHeight.current = height;
    const glide = !web && !reduced && settledHeight.current > 0 && grew > 0 && grew < 400 && lastScroll.current.contentHeight > 0;
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      if (following.current) list.current?.scrollToEnd({ animated: glide });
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
    scrollProps: { onScroll, onScrollBeginDrag: () => { jumpingToEnd.current = false; }, onContentSizeChange: resize, onLayout: () => resize(), scrollEventThrottle: 32 } as const,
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
  phoneTurns: { flexShrink: 0 },
  measuredReply: { overflow: 'hidden' },
  latestAnchor: { position: 'absolute', bottom: 6, left: 0, right: 0, alignItems: 'center' },
  latest: { height: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, boxShadow: '0 3px 12px #10182718' },
});
