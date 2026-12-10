import { useAction } from 'convex/react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, ChevronRight, CornerDownRight, Lightbulb, ScanText } from 'lucide-react-native';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Field, IconButton, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { motionTiming } from '@/theme/motion';
import { captureProductionAssistanceEvent, type ProductionAssistanceClientAction } from '@/domains/coaching/production-assistance-observability';
import {
  appendProductionContinuation, composeProductionTemplateDraft, extractProductionContinuation,
  productionAssistanceAutoCheckCandidate, productionAssistanceCheckKey, productionAssistanceTextKey,
  type ProductionAssistanceIntent, type ProductionAssistanceResult, type ProductionAssistanceSurface, type ProductionSuggestion,
} from '@shared/coaching/production_assistance';
import { ChipRail, GlassChip } from './chip-rail';
import { CoachDictation } from './coach-dictation';
import { CoachFace } from './coach-face';
import { CoachFaceFlight } from './coach-face-flight';
import type { ComposerHandle, ComposerTemplate } from './coach-composer';
import { coachLayout } from './coach-transcript';
import { MAX_MESSAGE_LENGTH, newClientTurnId } from './use-coach-conversation';

type Intent = ProductionAssistanceIntent;
type Help = { key: string; scope: string; draft: string; result: ProductionAssistanceResult };
type Status = { intent: Intent; key: string; scope: string; draft: string; };

export function ProductionAssistance({
  profileId, surface, context, contextKey, value, change, disabled, waiting, insert, replace, template, onTemplateChange, targetLabel, onAssistanceUsed,
  faceOverride, leadingActions, externalPanelOpen, onOpenTool, hideDisplayFace, composerDictating,
}: {
  profileId: Id<'learningProfiles'>; surface: ProductionAssistanceSurface; context?: string; contextKey?: string;
  value: string; change: (value: string) => void; disabled: boolean; waiting?: boolean; hideDisplayFace?: boolean;
  insert?: ComposerHandle['insertAfterCursor']; replace?: (text: string) => void;
  template?: ComposerTemplate | null; onTemplateChange?: (template: ComposerTemplate | null) => void;
  targetLabel?: string;
  onAssistanceUsed?: (kind: 'template' | 'generated_answer' | 'correction') => void;
  faceOverride?: ReactNode;
  leadingActions?: ReactNode;
  externalPanelOpen?: boolean;
  onOpenTool?: () => void;
  composerDictating?: boolean;
}) {
  const colors = useColors();
  const web = Platform.OS === 'web';
  const play = useInteractionSound();
  const { height, width } = useWindowDimensions();
  const wide = width >= 640;
  const ask = useAction(api.domains.coaching.production_assistance_actions_interface.request);
  const [open, setOpen] = useState<Intent | null>(null);
  const [meaning, setMeaning] = useState('');
  const [dictating, setDictating] = useState(false);
  const [cueIndex, setCueIndex] = useState(0);
  const [cueVisible, setCueVisible] = useState(false);
  const [cueEngaged, setCueEngaged] = useState(false);
  const [micError, setMicError] = useState('');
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
  const check = saved.check?.key === checkKey && saved.check.result.kind === 'check' ? saved.check.result : null;
  const autoCheck = productionAssistanceAutoCheckCandidate(value, surface === 'scene_description' ? 2 : 3);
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

  function track(action: ProductionAssistanceClientAction, intent: Intent, source = 'manual') {
    captureProductionAssistanceEvent({ action, intent, surface, draftCharacterCount: value.length, properties: { 'assistance.source': source } });
  }

  async function request(intent: Intent, source: 'manual' | 'automatic' = 'manual') {
    if (disabled || waiting || (intent === 'check' && !value.trim()) || (intent === 'express_meaning' && !meaningKey)) return;
    const status = { intent, key: key(intent), scope: scopeFor(intent), draft: value };
    if (saved[intent]?.key === status.key) {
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
      if (source === 'manual') {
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
    if (!autoCheck || disabled || waiting || template || localSlot || check || loading.check
      || trustedDraft.current === productionAssistanceCheckKey(value)) return;
    const timer = setTimeout(runAutomatic, 2400);
    return () => clearTimeout(timer);
  }, [autoCheck, checkKey, check, disabled, loading.check, localSlot, template, value, waiting]);

  useEffect(() => {
    setCueVisible(false);
    if (open || disabled || template || waiting || surface === 'reading_lab' || surface === 'scene_description') return;
    const timer = setTimeout(() => { setCueIndex(index => index + 1); setCueVisible(true); }, value.trim() ? 1500 : 1900);
    return () => clearTimeout(timer);
  }, [disabled, open, surface, template, value, waiting]);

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
  const isStale = Boolean(open && help && help.key !== key(open));
  const failed = Boolean(error?.intent === open && open && error.key === key(open) && error.draft === value);
  const expressing = open === 'express_meaning' && !localSlot;
  const showingWording = expressing && (activeLoading || result || failed);
  const meaningPrompt = value.trim() ? 'What do you want to say next?' : 'What do you want to say?';
  const canRequestWording = !disabled && !busy && !dictating && Boolean(meaningKey);
  const readingWording = surface === 'reading_lab' && Boolean(targetLabel);
  const checkOnly = surface === 'reading_lab' || surface === 'scene_description';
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

  const button = (intent: Intent, label: string, Icon: typeof Lightbulb, recommended = false) => {
    const active = open === intent && !waiting;
    const unavailable = disabled || !!waiting;
    const hasIssue = intent === 'check' && issue;
    if (!web && !faceOverride) return <GlassChip key={intent} label={label} icon={Icon} active={active} warning={!!hasIssue}
      busy={intent === 'check' && checking} disabled={unavailable} expanded={active} onPress={() => toggle(intent)}
      accessibilityLabel={hasIssue ? `${label}, suggestion available` : label} />;
    return <Pressable accessibilityRole="button" accessibilityLabel={intent === 'check' && issue ? `${label}, suggestion available` : label}
      accessibilityState={{ expanded: active, disabled: unavailable }}
      disabled={unavailable} onPress={() => toggle(intent)} style={({ pressed }) => [styles.target, { opacity: unavailable ? 0.48 : pressed ? 0.78 : 1 }]}>
      {({ hovered }: { pressed: boolean; hovered?: boolean }) => {
        const highlight = !!hovered && !unavailable;
        const foreground = active ? colors.onAccent : hasIssue ? colors.onWarningSoft : recommended ? colors.accent : highlight ? colors.text : colors.muted;
        return <Animated.View style={[styles.action, wide && styles.actionWide, intent === 'check' && checkMotion,
          web && !reduced && webPillTransition, {
            backgroundColor: active ? colors.accent : hasIssue ? colors.warningSoft : recommended ? colors.accentSoft : highlight ? colors.mutedSurface : colors.background + 'bf',
            borderColor: active ? colors.accent : hasIssue ? colors.warning + 'b3' : recommended ? colors.accent + (highlight ? '66' : '4d')
              : highlight ? colors.accent + '40' : colors.border + 'bf',
          }]}>
          {intent === 'check' && checking ? <ActivityIndicator size="small" color={foreground} /> : <Icon size={14} color={foreground} />}
          <Label variant="caption" color={foreground} style={[styles.actionLabel, wide && styles.actionLabelWide]}>{label}</Label>
        </Animated.View>;
      }}
    </Pressable>;
  };

  const face = <View style={[styles.faceFrame, {
    backgroundColor: colors.accentSoft + 'b3', borderColor: issue ? colors.warning + 'b3' : colors.accent + '33',
  }]}>
    <CoachFaceFlight><CoachFace size={36} expression={waiting || dictating || composerDictating ? 'thinking' : cueEngaged ? 'excited' : 'happy'} /></CoachFaceFlight>
  </View>;

  return <View>
    {open && !waiting && <Animated.View entering={panelEnter} exiting={web ? undefined : panelExit}
      layout={web ? undefined : coachLayout} style={styles.panel}>
      <ScrollView style={{ maxHeight: Math.min(height * 0.42, 352) }} contentContainerStyle={[styles.result, wide && styles.resultWide]} keyboardShouldPersistTaps="handled"
        nestedScrollEnabled>
        {expressing && (showingWording ? <View style={styles.meaningSummary}>
          <IconButton icon={ArrowLeft} label="Change what I mean" size={14} disabled={busy} onPress={() => {
            setSaved(current => ({ ...current, express_meaning: undefined }));
            setError(null);
          }} />
          <Label variant="caption" numberOfLines={1} style={styles.optionCopy}>“{meaning}”</Label>
        </View> : <>
          <View style={[styles.meaningRow, { backgroundColor: colors.background, borderColor: colors.border + 'bf' }]}>
            <TextInput accessibilityLabel={meaningPrompt} placeholder={dictating ? 'Listening…' : meaningPrompt}
              placeholderTextColor={colors.muted + '99'} multiline numberOfLines={1} value={meaning} editable={!disabled && !dictating} onChangeText={setMeaning} maxLength={2000}
              submitBehavior={Platform.OS === 'web' ? 'newline' : 'submit'}
              onSubmitEditing={() => { if (canRequestWording) void request('express_meaning'); }}
              onKeyPress={event => {
                const key = event.nativeEvent as typeof event.nativeEvent & { shiftKey?: boolean; isComposing?: boolean; keyCode?: number };
                if (Platform.OS !== 'web' || key.key !== 'Enter' || key.shiftKey || key.isComposing || key.keyCode === 229) return;
                event.preventDefault();
                if (canRequestWording) void request('express_meaning');
              }}
              style={[styles.meaningInput, { color: colors.text }, Platform.OS === 'web' && webMeaningInput]} />
            <CoachDictation compact label="Explain by voice" disabled={disabled || busy} onBusy={setDictating} onError={setMicError}
              onText={text => setMeaning(current => [current.trimEnd(), text].filter(Boolean).join(' ').slice(0, 2000))} />
            <Pressable accessibilityRole="button" accessibilityLabel="Help me say this" disabled={!canRequestWording}
              onPress={() => void request('express_meaning')}
              style={({ pressed }) => [styles.requestWording, { backgroundColor: colors.accent, opacity: !canRequestWording ? .35 : pressed ? .78 : 1 }]}>
              <ArrowRight size={16} color={colors.onAccent} />
            </Pressable>
          </View>
          {micError ? <Label variant="caption" color={colors.danger}>{micError}</Label> : null}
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
        </> : result?.kind === 'check' ? <>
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
    {!web && !faceOverride ? <ChipRail>
      {/* On a phone the help is a slim row of chips above the composer; the face is already in the header. */}
      {(!checkOnly || readingWording) && button('express_meaning', template?.instruction ?? 'Help me say it', Lightbulb, false)}
      {leadingActions}
      {!template && showHelpActions && (!checkOnly || !!value.trim()) && <>
        {!checkOnly && button('next_step', nextLabel, NextIcon, !value.trim())}
        {button('check', 'Check my words', issue ? AlertCircle : check ? Check : ScanText, issue)}
      </>}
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
        {!template && showHelpActions && (!checkOnly || !!value.trim()) && <>
        {readingWording && button('express_meaning', 'Help me say it', Lightbulb, !value.trim())}
        {!checkOnly && button('next_step', nextLabel, NextIcon, !value.trim())}
        {!!(!checkOnly || value.trim()) && button('check', 'Check my words', issue ? AlertCircle : check ? Check : ScanText, issue)}
        </>}
      </View>}
    </View>}
  </View>;
}

const timing = motionTiming('ui');
const webMeaningInput = { outlineWidth: 0, resize: 'none' } as TextStyle;
const webPillTransition = { transition: 'background-color 160ms ease-out, border-color 160ms ease-out' } as ViewStyle;
const panelEnter = FadeIn.duration(timing.duration).easing(timing.easing);
const panelExit = FadeOut.duration(motionTiming('fast').duration);
const styles = StyleSheet.create({
  rail: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: 10, rowGap: 8, minHeight: 64, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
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
  target: { justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, borderRadius: 20, borderWidth: 1, paddingHorizontal: 10 },
  actionLabel: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  actionLabelWide: { fontSize: 12 },
  actionWide: { height: 40, paddingHorizontal: 12 },
  panel: { flexShrink: 1 },
  expandedChevron: { transform: [{ rotate: '90deg' }] },
  result: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, gap: 8 },
  resultWide: { paddingHorizontal: 16 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 10 },
  optionCopy: { flex: 1, minWidth: 0 },
  emphasis: { fontFamily: 'Inter-SemiBold' },
  meaningRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, padding: 6, borderRadius: 16, borderWidth: 1, boxShadow: '0 1px 2px #0000001a' },
  meaningInput: { flex: 1, minWidth: 0, minHeight: 40, maxHeight: 96, paddingHorizontal: 10, paddingVertical: 8,
    fontFamily: 'Inter-Regular', fontSize: 14, lineHeight: 20, textAlignVertical: 'top' },
  requestWording: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  meaningSummary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
