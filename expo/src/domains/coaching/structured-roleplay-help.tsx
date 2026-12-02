import { useAction, useQuery } from 'convex/react';
import { CheckCheck, ChevronRight, Compass, RotateCcw } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { runWithOneTransientRetry } from '@l2/domains/coaching/client/transient-action-retry';
import { useL2 } from '@/shell/l2-provider';
import { MessageMarkdown } from './message-markdown';
import { CoachFace } from './coach-face';
import { CoachComposer } from './coach-composer';
import { newClientTurnId } from './use-coach-conversation';
import { useStructuredOperation } from './structured-session-state';
import { StructuredError, StructuredMessage, styles } from './structured-ui';

type Situation = { requestId: string; body?: string };
const reviewTools = [
  { type: 'review_summary', icon: CheckCheck, label: 'Explain my review', prompt: 'Explain my review in plain language and tell me what mattered most.' },
  { type: 'retry_plan', icon: RotateCcw, label: 'Plan a retry', prompt: 'Help me plan the retry weak moment without writing my answer for me.' },
] as const;

type ReviewTool = typeof reviewTools[number];
type CoachRequest = { toolType?: ReviewTool['type']; content: string; clientMessageId: string; currentDraft?: string };

export function useRoleplayHelp({ id, draft, prompt, turnCount, disabled, canRead, reviewing }: {
  id: Id<'roleplaySessions'>;
  draft: string;
  prompt?: string;
  turnCount: number;
  disabled: boolean;
  canRead: boolean;
  reviewing: boolean;
}) {
  const readSituation = useAction(api.domains.roleplay.actions_interface.readSituation);
  const askCoach = useAction(api.domains.roleplay.actions_interface.sendCoachMessage);
  const messages = useQuery(api.domains.roleplay.interface.listCoachMessages, { roleplaySessionId: id });
  const read = useStructuredOperation();
  const ask = useStructuredOperation();
  const [panel, setPanel] = useState<'coach' | 'situation' | ReviewTool['type'] | null>(null);
  const [input, setInput] = useState('');
  const [coachRequest, setCoachRequest] = useState<CoachRequest>();
  const [situations, setSituations] = useState<Record<string, Situation>>({});
  const [shownSituation, setShownSituation] = useState<{ context: string; key: string }>();
  const [explanations, setExplanations] = useState<string[]>([]);
  const { profile } = useL2();
  const play = useInteractionSound();
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const wide = width >= 640;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const currentDraft = draft.trim() || undefined;
  const situationContext = JSON.stringify([id, turnCount, prompt]);
  const situationKey = JSON.stringify([situationContext, currentDraft]);
  const visibleSituationKey = shownSituation?.context === situationContext ? shownSituation.key : situationKey;
  const situation = situations[visibleSituationKey];
  const situationPending = read.busy && shownSituation?.context === situationContext;
  const situationError = shownSituation?.context === situationContext ? read.error : null;
  const coachMessages = messages?.filter(message => panel === 'coach'
    ? !message.toolType : message.toolType === panel && message.role === 'coach');

  function requestSituation() {
    if (disabled || !canRead || read.busy) return;
    setShownSituation({ context: situationContext, key: situationKey });
    if (situations[situationKey]?.body) return;
    void read.run(async () => {
      const request = situations[situationKey] ?? { requestId: newClientTurnId() };
      setSituations(current => ({ ...current, [situationKey]: request }));
      const body = await readSituation({ roleplaySessionId: id, clientRequestId: request.requestId, currentDraft });
      setSituations(current => ({ ...current, [situationKey]: { ...request, body } }));
    }, 'L2 could not read this turn just now. Try again in a moment.');
  }

  function sendQuestion(content: string, clearInput: boolean) {
    if (disabled || ask.busy || !content) return;
    void ask.run(async () => {
      const request = coachRequest?.content === content && coachRequest.currentDraft === currentDraft
        ? coachRequest : { content, clientMessageId: newClientTurnId(), currentDraft };
      setCoachRequest(request);
      await runWithOneTransientRetry(() => askCoach({ roleplaySessionId: id, ...request }));
      if (clearInput) setInput(current => current.trim() === content ? '' : current);
      setCoachRequest(undefined);
    }, 'Couldn’t get help. Your question is still here.');
  }

  function explainReply(text: string) {
    setPanel('review_summary');
    play('overlay.expand');
    setExplanations(current => [...current, `Teach me what I should take away from this response as my L2 teacher:\n\n"${text}"`]);
  }

  function sendReviewRequest(content: string, toolType: ReviewTool['type']) {
    const request = coachRequest?.toolType === toolType && coachRequest.content === content ? coachRequest
      : { content, clientMessageId: newClientTurnId(), toolType };
    setCoachRequest(request);
    void ask.run(async () => {
      await runWithOneTransientRetry(() => askCoach({ roleplaySessionId: id, ...request }));
      setCoachRequest(undefined);
    }, 'Couldn’t get help with your review. Try again.');
  }

  const sendExplanation = useEffectEvent((content: string) => sendReviewRequest(content, 'review_summary'));
  useEffect(() => {
    if (disabled || ask.busy || !explanations.length) return;
    sendExplanation(explanations[0]);
    setExplanations(current => current.slice(1));
  }, [ask.busy, disabled, explanations]);

  function toggle(next: typeof panel) {
    const selected = next === panel ? null : next;
    setPanel(selected);
    play(selected ? 'overlay.expand' : 'overlay.collapse');
    if (selected === 'situation') requestSituation();
  }

  function openReviewTool(tool: ReviewTool) {
    toggle(tool.type);
    if (panel !== tool.type && !messages?.some(message => message.toolType === tool.type && message.role === 'coach')) {
      sendReviewRequest(tool.prompt, tool.type);
    }
  }

  return {
    busy: read.busy || ask.busy,
    panelOpen: panel !== null,
    closePanel: () => setPanel(null),
    explainReply,
    controls: reviewing ? <View accessibilityRole="group" accessibilityLabel="Roleplay review support"
      style={[helpStyles.reviewRail, wide && helpStyles.reviewRailWide, { borderBottomColor: colors.border + '8c' }]}>
      <Pressable accessibilityRole="button" aria-expanded={panel === 'review_summary'}
        disabled={!messages || ask.busy || disabled} style={helpStyles.reviewEntry} onPress={() => openReviewTool(reviewTools[0])}>
        <View style={[helpStyles.reviewFace, { borderColor: colors.accent + '40' }]}><CoachFace size={36} expression="happy" /></View>
        <View style={[helpStyles.reviewCue, { borderColor: colors.accent + '40' }]}>
          <Label style={helpStyles.reviewLabel}>Ask L2 about your review</Label>
          <ChevronRight size={13} color={colors.accent} />
        </View>
      </Pressable>
      <View style={helpStyles.reviewTools}>{reviewTools.map(tool => {
        const { type, icon: Icon, label } = tool;
        const selected = panel === type;
        const ink = selected ? colors.accent : colors.muted;
        return <Pressable key={type} accessibilityRole="button" aria-expanded={selected} aria-busy={selected && ask.busy}
          disabled={!messages || ask.busy || disabled} style={[helpStyles.reviewTool, { borderColor: selected ? colors.accent + '66' : colors.border }]}
          onPress={() => openReviewTool(tool)}>
          <Icon size={14} color={ink} /><Label color={ink} style={[helpStyles.reviewLabel, !wide && helpStyles.reviewLabelCompact]}>{label}</Label>
        </Pressable>;
      })}</View>
    </View> : <Button icon={Compass} variant="ghost" label="Read the situation" selected={panel === 'situation'}
      onPress={() => toggle('situation')} disabled={!canRead && panel !== 'situation'} />,
    face: <Pressable accessibilityRole="button" accessibilityLabel="Ask L2 outside the scene"
      aria-expanded={panel === 'coach'} onPress={() => toggle('coach')}>
      <CoachFace size={44} expression={panel === 'coach' ? 'happy' : 'neutral'} />
    </Pressable>,
    panel: panel && (panel === 'coach' || panel === 'review_summary' || (reviewing ? panel === 'retry_plan' : panel === 'situation')) && <View style={[helpStyles.panel, { backgroundColor: colors.background, borderColor: colors.border, maxHeight: Math.max(156, Math.min(height * 0.36, 300)) }]}>
      <ScrollView ref={scroller} nestedScrollEnabled keyboardShouldPersistTaps="handled" style={helpStyles.scroll}
        contentContainerStyle={styles.section} onContentSizeChange={() => { if (panel !== 'situation') scroller.current?.scrollToEnd({ animated: false }); }}>
        {panel !== 'situation' ? <>
          {panel === 'review_summary' && !reviewing && <Label variant="heading">Explain this reply</Label>}
          {panel === 'coach' && !reviewing && !coachMessages?.length && <>
            <Label variant="heading">Ask L2 from outside the scene</Label>
            <Label variant="muted">Ask what something means or how to approach this turn. The characters cannot hear this conversation.</Label>
          </>}
          {coachMessages?.map(message => <StructuredMessage key={message._id} mine={message.role === 'user'} speaker="L2" content={message.content} />)}
          {panel === 'review_summary' && explanations.length > 0 && !ask.busy && <Label variant="muted">Your explanation request is waiting.</Label>}
          {ask.busy && <Label variant="muted" accessibilityLiveRegion="polite">L2 is replying…</Label>}
          <StructuredError message={ask.error} />
          {panel === 'coach' && !!ask.error && coachRequest && !coachRequest.toolType && <Button label="Try again"
            variant="secondary" disabled={disabled || ask.busy} onPress={() => sendQuestion(coachRequest.content, false)} />}
          {reviewTools.filter(tool => tool.type === panel && ask.error && coachRequest?.toolType === tool.type).map(tool =>
            <Button key={tool.type} label="Try again" variant="secondary" disabled={disabled || ask.busy} onPress={() => { if (coachRequest) sendReviewRequest(coachRequest.content, tool.type); }} />)}
        </> : <>
          {situationPending ? <Label variant="muted" accessibilityLiveRegion="polite">L2 is reading this turn…</Label>
            : situation?.body ? <MessageMarkdown text={situation.body} /> : <>
              <StructuredError message={situationError} />
              {!situationError && <Label variant="muted">L2 will read the scene and point out what matters now.</Label>}
              <Button label={situationError ? 'Try again' : 'Read the situation'} variant="secondary" disabled={disabled || !canRead || read.busy} onPress={requestSituation} />
            </>}
        </>}
      </ScrollView>
      {panel === 'coach' && <CoachComposer value={input} onChange={setInput} onSend={() => sendQuestion(input.trim(), true)}
        language={profile?.learningLanguage} disabled={disabled || ask.busy || input.trim().length > 2000}
        placeholder="Ask L2 privately…" accessibilityLabel="Private message to L2" />}
    </View>,
  };
}

const helpStyles = StyleSheet.create({
  panel: { gap: 6, padding: 8, borderWidth: 1, borderRadius: 16 },
  scroll: { flexShrink: 1 },
  reviewRail: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
  reviewRailWide: { minHeight: 69, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16 },
  reviewEntry: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewFace: { alignItems: 'center', justifyContent: 'center', width: 46, height: 46, borderRadius: 23, borderWidth: 1 },
  reviewCue: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, borderRadius: 20, borderWidth: 1, paddingHorizontal: 12 },
  reviewTools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignSelf: 'flex-end', gap: 4 },
  reviewTool: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: 5, paddingHorizontal: 9, borderWidth: 1, borderRadius: 18 },
  reviewLabel: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  reviewLabelCompact: { fontSize: 11 },
});
