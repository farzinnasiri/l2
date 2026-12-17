import { useAction } from 'convex/react';
import { AlertCircle, ArrowLeft, Check, ChevronRight, CornerDownRight, Lightbulb, ScanText, type LucideIcon } from 'lucide-react-native';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Field, IconButton, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { motionTiming } from '@/theme/motion';
import { radius } from '@/theme/tokens';
import { captureProductionAssistanceEvent, type ProductionAssistanceClientAction } from '@/domains/coaching/production-assistance-observability';
import {
  appendProductionContinuation, composeProductionTemplateDraft, extractProductionContinuation,
  productionAssistanceAutoCheckCandidate, productionAssistanceCheckKey, productionAssistanceTextKey,
  type ProductionAssistanceIntent, type ProductionAssistanceResult, type ProductionAssistanceSurface, type ProductionSuggestion,
} from '@shared/coaching/production_assistance';
import { AssistButton, MeaningInput, webPillTransition } from './assist-parts';
import { ChipRail } from './chip-rail';
import { CoachFace } from './coach-face';
import { CoachFaceFlight } from './coach-face-flight';
import { DraftCheckResult } from './draft-check-result';
import type { ComposerHandle, ComposerTemplate } from './coach-composer';
import { coachLayout } from './coach-transcript';
import { MAX_MESSAGE_LENGTH, newClientTurnId } from './use-coach-conversation';

/** How the learner's draft came to be. `self_corrected` is a fix they wrote after reading a check. */
export type AssistanceUsed = 'template' | 'generated_answer' | 'correction' | 'self_corrected';
type Intent = ProductionAssistanceIntent;
type Help = { key: string; scope: string; draft: string; result: ProductionAssistanceResult };
type Status = { intent: Intent; key: string; scope: string; draft: string; };

export function ProductionAssistance({
  profileId, surface, context, contextKey, value, change, disabled, waiting, insert, replace, template, onTemplateChange, targetLabel, onAssistanceUsed,
  generatedDraft, onReturnToDraft, faceOverride, leadingActions, externalPanel, externalPanelOpen, onOpenTool, hideDisplayFace, composerDictating, practice,
}: {
  profileId: Id<'learningProfiles'>; surface: ProductionAssistanceSurface; context?: string; contextKey?: string;
  /** The practice layout: the session's own help row and a quiet Check. Scene always uses it. */
  practice?: boolean;
  value: string; change: (value: string) => void; disabled: boolean; waiting?: boolean; hideDisplayFace?: boolean;
  insert?: ComposerHandle['insertAfterCursor']; replace?: (text: string) => void;
  template?: ComposerTemplate | null; onTemplateChange?: (template: ComposerTemplate | null) => void;
  targetLabel?: string;
  onAssistanceUsed?: (kind: AssistanceUsed) => void;
  faceOverride?: ReactNode;
  leadingActions?: ReactNode;
  /** Help owned by the session, shown where this component shows its own. */
  externalPanel?: ReactNode;
  externalPanelOpen?: boolean;
  onOpenTool?: () => void;
  composerDictating?: boolean;
  generatedDraft?: boolean;
  onReturnToDraft?: () => void;
}) {
  const colors = useColors();
  const web = Platform.OS === 'web';
  const scene = practice ?? surface === 'scene_description';
  const play = useInteractionSound();
  const { height, width } = useWindowDimensions();
  const wide = width >= 640;
  const panelHeight = scene && !web ? Math.min(height * 0.3, 244) : Math.min(height * 0.42, 352);
  const canCheck = !scene || value.length <= 2000;
  const showingExternalPanel = !!externalPanelOpen && !!externalPanel && !waiting;
  const sceneHelpOpen = scene && showingExternalPanel;
  const ask = useAction(api.domains.coaching.production_assistance_actions_interface.request);
  const [open, setOpen] = useState<Intent | null>(null);
  const [meaning, setMeaning] = useState('');
  const [dictating, setDictating] = useState(false);
  const [cueIndex, setCueIndex] = useState(0);
  const [cueVisible, setCueVisible] = useState(false);
  const [cueEngaged, setCueEngaged] = useState(false);
  const [localSlot, setLocalSlot] = useState<ComposerTemplate | null>(null);
  const [slotDraft, setSlotDraft] = useState('');
  const [saved, setSaved] = useState<Partial<Record<Intent, Help>>>({});
  const [loading, setLoading] = useState<Partial<Record<Intent, Status>>>({});
  const [lengthNotice, setLengthNotice] = useState(false);
  const [error, setError] = useState<Status | null>(null);
  const [autoIssue, setAutoIssue] = useState<string>();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  const checkMotion = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const flights = useRef<Partial<Record<Intent, Status>>>({});
  const automaticKey = useRef('');
  const trustedDraft = useRef('');
  const scope = JSON.stringify([profileId, surface, contextKey, context, targetLabel]);
  const scopeFor = (intent: Intent) => intent === 'express_meaning' ? JSON.stringify([scope, productionAssistanceTextKey(meaning)]) : scope;
  const key = (intent: Intent) => JSON.stringify([scopeFor(intent),
    intent === 'check' ? productionAssistanceCheckKey(value) : productionAssistanceTextKey(value)]);
  const checkKey = key('check');
  const check = saved.check?.key === checkKey && (!scene || saved.check.draft === value) && saved.check.result.kind === 'check' ? saved.check.result : null;
  const autoCheck = canCheck && !generatedDraft && productionAssistanceAutoCheckCandidate(value);
  const activeLoading = open && loading[open]?.key === key(open) && loading[open]?.draft === value ? loading[open] : null;
  const busy = !!activeLoading;
  const meaningKey = productionAssistanceTextKey(meaning);
  const previousScope = useRef(scope);
  useLayoutEffect(() => {
    const contextChanged = previousScope.current !== scope;
    previousScope.current = scope;
    setLengthNotice(false);
    for (const intent of Object.keys(flights.current) as Intent[]) {
      const flight = flights.current[intent];
      const currentScope = intent === 'express_meaning' ? JSON.stringify([scope, meaningKey]) : scope;
      if (!flight || flight.scope === currentScope && flight.draft === value) continue;
      delete flights.current[intent];
      setLoading(current => ({ ...current, [intent]: undefined }));
      if (intent === 'check') automaticKey.current = '';
    }
    if (!contextChanged) return;
    automaticKey.current = '';
    trustedDraft.current = '';
    setSaved({});
    setError(null);
    setOpen(null);
    setMeaning('');
    setLocalSlot(null);
    onTemplateChange?.(null);
  }, [meaningKey, onTemplateChange, scope, value]);
  useEffect(() => {
    if (!autoIssue) return;
    setAutoIssue(undefined);
    if (!reduced && autoIssue === checkKey) pulse.set(withSequence(withTiming(1.05, { duration: 170 }), withTiming(1, { duration: 270 })));
  }, [autoIssue, checkKey, pulse, reduced]);
  useEffect(() => { if (externalPanelOpen) setOpen(null); }, [externalPanelOpen]);
  useEffect(() => { if (scene) setOpen(null); }, [scene, value]);

  const returnToDraft = useEffectEvent(() => onReturnToDraft?.());
  useEffect(() => {
    if (!scene || !web || !open) return;
    function close(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        setOpen(null);
        returnToDraft();
      }
    }
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open, scene, web]);

  function track(action: ProductionAssistanceClientAction, intent: Intent, source = 'manual') {
    captureProductionAssistanceEvent({ action, intent, surface, draftCharacterCount: value.length, properties: { 'assistance.source': source } });
  }

  async function request(intent: Intent, source: 'manual' | 'automatic' = 'manual') {
    if (disabled || waiting || (intent === 'check' && !value.trim()) || (intent === 'express_meaning' && !meaningKey)) return;
    const status = { intent, key: key(intent), scope: scopeFor(intent), draft: value };
    if (saved[intent]?.key === status.key && !(scene && intent === 'check' && saved[intent]?.draft !== value)) {
      if (source === 'manual') track('cache_hit', intent);
      return;
    }
    if (flights.current[intent]?.key === status.key) {
      track('request_deduplicated', intent, source);
      return;
    }
    flights.current[intent] = status;
    track(source === 'automatic' ? 'auto_check' : 'request', intent, source);
    setLoading(current => ({ ...current, [intent]: status }));
    setError(null);
    try {
      const result = await ask({
        learningProfileId: profileId, surface, intent, draft: value.slice(0, 2000),
        meaning: intent === 'express_meaning' ? meaning.trim() : undefined,
        conversationContext: context?.slice(0, 1200), learningTarget: targetLabel,
        requestId: newClientTurnId(),
      });
      if (flights.current[intent] !== status) return;
      track('response', intent, source);
      if (source === 'manual' && !scene) {
        play(result.kind === 'check' ? result.verdict === 'clear' ? 'notification.success' : 'notification.warning' : 'notification.info');
      }
      setSaved(current => ({ ...current, [intent]: { ...status, result } }));
      if (source === 'automatic' && result.kind === 'check' && result.verdict !== 'clear') setAutoIssue(status.key);
    } catch {
      if (flights.current[intent] !== status) return;
      track('failure', intent, source);
      if (source === 'manual') setError(status);
    } finally {
      if (flights.current[intent] === status) {
        delete flights.current[intent];
        setLoading(current => ({ ...current, [intent]: undefined }));
      }
    }
  }

  const runAutomatic = useEffectEvent(() => {
    if (flights.current.check || automaticKey.current === checkKey) return;
    automaticKey.current = checkKey;
    void request('check', 'automatic');
  });

  useEffect(() => {
    if (!autoCheck || sceneHelpOpen || disabled || waiting || template || localSlot || check || loading.check
      || trustedDraft.current === productionAssistanceCheckKey(value)) return;
    const timer = setTimeout(runAutomatic, 2400);
    return () => clearTimeout(timer);
  }, [autoCheck, checkKey, check, disabled, loading.check, localSlot, sceneHelpOpen, template, value, waiting]);

  useEffect(() => {
    setCueVisible(false);
    if (open || disabled || template || waiting || surface === 'reading_lab' || scene) return;
    const timer = setTimeout(() => { setCueIndex(index => index + 1); setCueVisible(true); }, value.trim() ? 1500 : 1900);
    return () => clearTimeout(timer);
  }, [disabled, open, scene, surface, template, value, waiting]);

  function toggle(intent: Intent) {
    const next = open === intent ? null : intent;
    if (next) onOpenTool?.();
    play(next ? (open ? 'navigation.tab' : 'overlay.expand') : 'overlay.collapse');
    track(next ? 'open' : 'close', intent);
    setLocalSlot(null);
    setError(null);
    setOpen(next);
    if (next && next !== 'express_meaning') void request(next);
  }

  function accept(next: string) {
    trustedDraft.current = productionAssistanceCheckKey(next);
    (replace ?? change)(next);
    onTemplateChange?.(null);
    setOpen(null);
    setLocalSlot(null);
    setMeaning('');
    play('interaction.confirm');
  }

  const activeHelp = open ? saved[open] : undefined;
  const help = open && activeHelp?.scope === scopeFor(open) ? activeHelp : undefined;
  const result = help?.result;
  const isStale = Boolean(open && help && (help.key !== key(open) || scene && help.draft !== value));
  const failed = Boolean(error?.intent === open && open && error.key === key(open) && error.draft === value);
  const expressing = open === 'express_meaning' && !localSlot;
  const showingWording = expressing && (activeLoading || result || failed);
  const meaningPrompt = value.trim() ? 'What do you want to say next?' : 'What do you want to say?';
  const canRequestWording = !disabled && !busy && !dictating && Boolean(meaningKey);
  const readingWording = surface === 'reading_lab' && Boolean(targetLabel);
  const checkOnly = surface === 'reading_lab' || scene;
  const showHelpActions = !template && !localSlot;
  const nextLabel = value.trim() ? 'Keep me going' : 'Help me start';
  const NextIcon = value.trim() ? CornerDownRight : Lightbulb;
  const checking = loading.check?.key === checkKey;
  const issue = !!check && check.verdict !== 'clear';
  const cues = check?.verdict === 'clear' ? ['This looks ready.', 'That works.']
    : issue ? ['I found one thing.', 'Want to fix one small thing?']
      : value.trim() ? ['Stuck?', 'Need a small nudge?'] : [targetLabel ? `Want help with ${targetLabel}?` : 'Want some help?', 'Not sure how to start?'];
  const cue = cues[cueIndex % cues.length];

  function pick(suggestion: ProductionSuggestion) {
    if (!open || isStale || disabled || waiting) return;
    const text = suggestion.insertion === 'append' ? extractProductionContinuation(help?.draft ?? value, suggestion.text) : suggestion.text;
    if (!text.trim()) return;
    const requiresInput = suggestion.completion === 'requires_input';
    const atSelection = suggestion.insertion === 'append' && insert && !template;
    const reserve = requiresInput ? 2 : 0;
    const next = atSelection ? insert(text, { reserve, focus: !requiresInput })
      : suggestion.insertion === 'append' ? appendProductionContinuation(value, text) : text;
    if (next === false) return;
    if (next.length + reserve > MAX_MESSAGE_LENGTH) {
      if (atSelection) change(value);
      setLengthNotice(true);
      return;
    }
    if (requiresInput) {
      const slot = { fixed: next, ...suggestion.slot };
      if (onTemplateChange) {
        if (!atSelection) change(next);
        onTemplateChange(slot);
        setOpen(null);
      } else {
        setLocalSlot(slot);
        setSlotDraft('');
      }
      onAssistanceUsed?.('template');
      play('interaction.confirm');
    } else if (atSelection) {
      trustedDraft.current = productionAssistanceCheckKey(next);
      setOpen(null);
      setMeaning('');
      onAssistanceUsed?.('generated_answer');
      play('interaction.confirm');
    } else {
      accept(next);
      onAssistanceUsed?.('generated_answer');
    }
    track('select', open);
  }

  const button = (intent: Intent, label: string, icon: LucideIcon, recommended = false) => {
    const warning = intent === 'check' && issue;
    return <AssistButton key={intent} label={label} shortLabel={intent === 'check' && (web || scene) ? 'Check' : label}
      textOnly={scene} icon={icon} active={open === intent && !waiting} warning={warning} recommended={recommended} busy={intent === 'check' && checking}
      disabled={disabled || !!waiting} motionStyle={intent === 'check' && checkMotion}
      accessibilityLabel={warning ? `${label}, suggestion available` : label} onPress={() => toggle(intent)} />;
  };

  const checkButton = showHelpActions && (!checkOnly || !!value.trim())
    && button('check', 'Check my words', issue ? AlertCircle : check ? Check : ScanText, issue);

  const sceneCheck = scene && canCheck && showHelpActions && !!value.trim() && (() => {
    const active = open === 'check' && !waiting && !externalPanelOpen;
    const clear = check?.verdict === 'clear';
    const Icon = issue ? AlertCircle : clear ? Check : ScanText;
    const color = active ? colors.onAccent : issue ? colors.onWarningSoft : clear ? colors.success : colors.accent;
    const label = checking ? 'Checking your reply' : issue ? 'Check my words, suggestion available' : clear ? 'Checked, looks good' : 'Check my words';
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: active, busy: checking }}
      disabled={disabled || !!waiting} onPress={() => toggle('check')}
      style={({ pressed }) => [styles.checkTarget, { opacity: pressed || disabled ? 0.6 : 1 }]}>
      <Animated.View style={[styles.sceneCheck, checkMotion, {
        backgroundColor: active ? colors.accent : issue ? colors.warningSoft : 'transparent',
      }]}>
        {checking ? <ActivityIndicator size="small" color={color} /> : <Icon size={17} color={color} />}
        {width >= 350 && <Label variant="caption" numberOfLines={1} color={color} style={styles.checkLabel}>
          {wide && issue ? '1 suggestion' : wide && clear ? 'Looks good' : 'Check'}
        </Label>}
      </Animated.View>
    </Pressable>;
  })();

  const face = <View style={[styles.faceFrame, {
    backgroundColor: colors.accentSoft + 'b3', borderColor: issue ? colors.warning + 'b3' : colors.accent + '33',
  }]}>
    <CoachFaceFlight><CoachFace size={36} expression={waiting || dictating || composerDictating ? 'thinking' : cueEngaged ? 'excited' : 'happy'} /></CoachFaceFlight>
  </View>;

  const sceneSurface = scene && [styles.sceneSurface, web && styles.sceneSurfaceInset, { backgroundColor: colors.card, borderColor: colors.border }];

  return <View>
    {open && !externalPanelOpen && !waiting && <Animated.View entering={panelEnter} exiting={web ? undefined : panelExit}
      layout={web ? undefined : coachLayout} style={[styles.panel, sceneSurface]}>
      <ScrollView style={{ maxHeight: panelHeight }} contentContainerStyle={[styles.result, wide && styles.resultWide]} keyboardShouldPersistTaps="handled"
        nestedScrollEnabled>
        {expressing && (showingWording ? <View style={styles.meaningSummary}>
          <IconButton icon={ArrowLeft} label="Change what I mean" size={14} disabled={busy} onPress={() => {
            setSaved(current => ({ ...current, express_meaning: undefined }));
            setError(null);
          }} />
          <Label variant="caption" numberOfLines={1} style={styles.optionCopy}>“{meaning}”</Label>
        </View> : <>
          <MeaningInput prompt={meaningPrompt} value={meaning} onChange={setMeaning} disabled={disabled || busy} canSubmit={canRequestWording}
            onDictating={setDictating} onSubmit={() => void request('express_meaning')} />
        </>)}
        {lengthNotice && <Label variant="caption" color={colors.danger} accessibilityLiveRegion="polite">This would exceed the message length limit.</Label>}
        {activeLoading && <Label variant="muted" accessibilityLiveRegion="polite">{expressing ? 'Finding words for that' : 'L2 is preparing help…'}</Label>}
        {failed && <Label color={colors.danger}>Couldn’t get help. Try again.</Label>}
        {expressing && failed && <Button label="Try again" variant="secondary" disabled={!canRequestWording} onPress={() => void request('express_meaning')} />}
        {localSlot ? <>
          <Label>{localSlot.fixed}</Label>
          <Field label={localSlot.prompt} value={slotDraft} editable={!disabled} onChangeText={setSlotDraft}
            maxLength={Math.min(500, MAX_MESSAGE_LENGTH - localSlot.fixed.length - 1)} />
          <Label variant="caption">{localSlot.instruction}</Label>
          {localSlot.hints.map(hint => <Label key={hint} variant="caption">{hint}</Label>)}
          <Button label="Use in draft" disabled={disabled || !/[\p{L}\p{N}]/u.test(slotDraft)}
            onPress={() => accept(composeProductionTemplateDraft(localSlot.fixed, slotDraft))} />
        </> : result?.kind === 'check' && scene ? <DraftCheckResult key={help?.key} draft={help?.draft ?? value} check={result}
          disabled={disabled || isStale} onApply={() => {
            accept(result.replacement!);
            onAssistanceUsed?.('correction');
            track('select_replacement', 'check');
          }} onFixMyself={() => {
            if (result.verdict === 'fix') onAssistanceUsed?.('self_corrected');
            onReturnToDraft?.();
            setOpen(null);
            play('overlay.collapse');
          }} />
        : result?.kind === 'check' ? <>
          <Label style={styles.emphasis}>{result.title}</Label>
          <Label variant="muted">{result.explanation}</Label>
          {!!result.replacement && !isStale && <Button label="Use suggested wording" variant="secondary" disabled={disabled} onPress={() => {
            accept(result.replacement!);
            onAssistanceUsed?.('correction');
            track('select_replacement', 'check');
          }} />}
        </> : result?.options.map(option => <Pressable key={option.label + option.text} accessibilityRole="button"
          disabled={disabled || isStale} accessibilityState={{ disabled: disabled || isStale }} onPress={() => pick(option)} style={({ pressed }) => [styles.option, {
            borderColor: colors.border, backgroundColor: pressed ? colors.accentSoft : colors.card,
          }]}>
          <View style={styles.optionCopy}>
            <Label>{option.insertion === 'append' ? extractProductionContinuation(help?.draft ?? value, option.text) : option.text}
              {option.completion === 'requires_input' ? ' …' : ''}</Label>
            <Label variant="caption">{option.translation}</Label>
            {option.completion === 'requires_input' && <Label variant="caption" color={colors.accent}>{option.slot.instruction}</Label>}
          </View>
          <CornerDownRight size={16} color={colors.accent} />
        </Pressable>)}
        {!localSlot && open === 'check' && !value.trim() && <Label variant="muted">Write something first.</Label>}
        {!busy && !localSlot && open !== 'express_meaning' && !!(isStale || !result && (open !== 'check' || value.trim())) &&
          <Button label={open === 'check' ? 'Check again' : error ? 'Try again' : 'Refresh help'} variant="secondary"
            disabled={disabled || open === 'check' && !value.trim()} onPress={() => void request(open)} />}
      </ScrollView>
    </Animated.View>}
    {showingExternalPanel && <Animated.View entering={panelEnter} exiting={web ? undefined : panelExit} layout={web ? undefined : coachLayout}
      style={[styles.panel, sceneSurface]}>
      {externalPanel}
    </Animated.View>}
    {sceneHelpOpen ? null : scene ? <View style={[styles.sceneRail, web && { paddingHorizontal: wide ? 14 : 6,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      {leadingActions}
      {sceneCheck}
    </View> : !web ? <ChipRail>
      {faceOverride}
      {(!checkOnly || readingWording) && button('express_meaning', template?.instruction ?? 'Help me say it', Lightbulb, false)}
      {leadingActions}
      {!checkOnly && showHelpActions && button('next_step', nextLabel, NextIcon, !value.trim())}
      {checkButton}
    </ChipRail> : <View style={[styles.rail, wide && styles.railWide, template && styles.railTemplate, { borderColor: colors.border + '8c' }]}>
      {faceOverride ?? (checkOnly ? (hideDisplayFace ? null : <View style={styles.face}>{face}</View>)
        : <Pressable accessibilityRole="button" accessibilityLabel={template ? `Help me say it. ${template.instruction}` : 'Help me say it'}
          accessibilityState={{ expanded: open === 'express_meaning' && !waiting, disabled: disabled || !!waiting }} disabled={disabled || waiting}
          onHoverIn={() => setCueEngaged(true)} onHoverOut={() => setCueEngaged(false)}
          onFocus={() => setCueEngaged(true)} onBlur={() => setCueEngaged(false)}
          onPress={() => toggle('express_meaning')} style={[styles.face, !wide && styles.faceCompact, web && !reduced && webPillTransition,
            web && cueEngaged && !disabled && !waiting && { backgroundColor: colors.accentSoft + '59' }]}>
          {face}
          {(template || cueVisible || open === 'express_meaning') && <Animated.View entering={panelEnter} exiting={panelExit}
            style={[styles.cuePill, web && !reduced && webPillTransition, {
              borderColor: template || cueEngaged ? colors.accent + '33' : 'transparent',
              backgroundColor: colors.accentSoft + (template || cueEngaged ? 'b3' : '73'),
            }]}>
            <Label color={template ? colors.accent : colors.text} numberOfLines={2} style={[styles.cue, wide && styles.cueWide]}>{template?.instruction ?? cue}</Label>
            <ChevronRight size={14} color={colors.accent} style={expressing && styles.expandedChevron} />
          </Animated.View>}
        </Pressable>)}
      {!!(leadingActions || !template && showHelpActions && (!checkOnly || readingWording || !!value.trim())) && <View style={[styles.actions, wide && styles.actionsWide]}>
          {leadingActions}
        {showHelpActions && readingWording && !!value.trim() && button('express_meaning', 'Help me say it', Lightbulb, !value.trim())}
        {showHelpActions && !checkOnly && button('next_step', nextLabel, NextIcon, !value.trim())}
        {checkButton}
      </View>}
    </View>}
  </View>;
}

const timing = motionTiming('ui');
const panelEnter = FadeIn.duration(timing.duration).easing(timing.easing);
const panelExit = FadeOut.duration(motionTiming('fast').duration);
const styles = StyleSheet.create({
  sceneRail: { flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingVertical: 2 },
  checkTarget: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  sceneCheck: { flexDirection: 'row', gap: 5, paddingHorizontal: 9, alignItems: 'center', height: 34, borderRadius: 18 },
  checkLabel: { fontFamily: 'Inter-SemiBold', fontSize: 13 },
  rail: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: 6, rowGap: 8, minHeight: 64, paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1 },
  railWide: { columnGap: 12, paddingHorizontal: 16 },
  railTemplate: { minHeight: 56, paddingVertical: 8 },
  face: { minHeight: 44, alignItems: 'center', flexDirection: 'row', flexGrow: 1, flexShrink: 1, minWidth: 44, gap: 8, borderRadius: 24 },
  faceCompact: { flexBasis: '100%' },
  faceFrame: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px #00000014' },
  cuePill: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 24, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  cue: { flexShrink: 1, minWidth: 0, fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  cueWide: { fontSize: 14, lineHeight: 20 },
  actions: { marginLeft: 'auto', flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  actionsWide: { gap: 6 },
  panel: { flexShrink: 1 },
  sceneSurface: { borderWidth: 1, borderRadius: radius.xl, overflow: 'hidden', marginBottom: 8 },
  sceneSurfaceInset: { marginTop: 8, marginHorizontal: 8 },
  expandedChevron: { transform: [{ rotate: '90deg' }] },
  result: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, gap: 8 },
  resultWide: { paddingHorizontal: 16 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 10 },
  optionCopy: { flex: 1, minWidth: 0 },
  emphasis: { fontFamily: 'Inter-SemiBold' },
  meaningSummary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
