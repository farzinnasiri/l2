import { ArrowLeft, CornerDownLeft, Ellipsis, Languages, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { BackHandler, Keyboard, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { ActionMenu } from '@/components/action-menu';
import { Sheet } from '@/components/sheet';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { Button, IconButton, Label, RoundTrigger, useColors } from '@/components/ui';
import type {
  PracticeExample, PracticeExplanation, PracticeFrame, PracticeHintDepth, PracticeSayHelp, PracticeSupport,
} from '@shared/coaching/practice';
import type { ProductionAssistanceSurface } from '@shared/coaching/production_assistance';
import type { AssistanceUsed } from '../production-assistance';
import { captureProductionAssistanceEvent } from '../production-assistance-observability';
import { beginsWithWords, replacingLosesDraft, withoutWordsAlreadyBefore } from '../reply-draft';
import { sceneDraftGap } from '../scene-draft-gap';
import { structuredError } from '../structured-model';
import { StructuredError, type SessionComposerTools } from '../structured-ui';
import { PracticePhraseSheet } from './phrase-sheet';

type HintStage = PracticeHintDepth | 'word' | 'chunk';

export const PRACTICE_SUPPORT: Record<AssistanceUsed, PracticeSupport> = {
  template: 'structure', generated_answer: 'sentence', correction: 'correction', self_corrected: 'self_corrected',
};
type Gap = ReturnType<typeof sceneDraftGap>;
type Core = 'hint' | 'why' | 'ask';

export type PracticeHelpControls<Extra extends string> = {
  busy: boolean;
  alwaysTranslate: boolean;
  starting: Starting;
  show: (tool: Extra | 'hint' | 'why') => void;
  run: (owner: Extra, key: unknown, work: () => Promise<unknown>) => Promise<void>;
  insert: (text: string, support: PracticeSupport, selection?: Gap['selection']) => void;
};

export function usePracticeHelp<Extra extends string = never>({
  scope, surface, draft, disabled, tools, onSupport, hintDepth = 'clue', alwaysTranslate = false, onTranslate, translateLabel,
  say, why, menu = [], extra, reference = [], onShow, onMenu,
}: {
  scope: string;
  surface: ProductionAssistanceSurface;
  draft: string;
  disabled: boolean;
  tools: RefObject<SessionComposerTools | null>;
  onSupport: (support: PracticeSupport) => void;
  hintDepth?: PracticeHintDepth;
  alwaysTranslate?: boolean;
  onTranslate?: () => void;
  translateLabel?: string;
  say: (request: { draft?: string; meaning?: string }) => Promise<PracticeSayHelp | null | undefined>;
  why?: { explanation?: PracticeExplanation; load: () => Promise<PracticeExplanation | null | undefined | void> };
  menu?: { id: Extra; title: string }[];
  extra?: (tool: Extra, help: PracticeHelpControls<Extra>) => { title: string; body: ReactNode } | null;
  reference?: Extra[];
  onShow?: (tool: Extra, help: PracticeHelpControls<Extra>) => void;
  onMenu?: (id: Extra, help: PracticeHelpControls<Extra>) => boolean | void;
}) {
  const [tool, setTool] = useState<Core | Extra | null>(null);
  const [sheetTool, setSheetTool] = useState<Core | Extra | null>(null);
  const inSheet = (candidate: Core | Extra | null) => Platform.OS !== 'web' && candidate !== null
    && (candidate === 'why' || reference.includes(candidate as Extra));
  const [hint, setHint] = useState<{ draft: string; help: PracticeSayHelp }>();
  const [explained, setExplained] = useState<PracticeExplanation>();
  const [stage, setStage] = useState<HintStage>(hintDepth);
  const [gap, setGap] = useState<Gap>();
  const refocus = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<{ key: string; tool: Core | Extra } | null>(null);
  const explanation = why?.explanation ?? explained;

  useEffect(() => {
    pending.current = null;
    setBusy(false);
    setError(null);
    setTool(null);
    setHint(undefined);
    setExplained(undefined);
    setGap(undefined);
  }, [scope]);

  function track(action: 'open' | 'select', name: string) {
    captureProductionAssistanceEvent({ action, intent: tool === 'ask' || name === 'ask' ? 'express_meaning' : 'next_step',
      surface, draftCharacterCount: draft.length, properties: { 'practice.help': name } });
  }

  async function run<T>(owner: Core | Extra, key: unknown, work: () => Promise<T>, done?: (result: T) => void) {
    if (disabled) return;
    const requestKey = JSON.stringify([scope, key]);
    if (pending.current?.key === requestKey) return;
    const requestState = { key: requestKey, tool: owner };
    pending.current = requestState;
    setBusy(true);
    setError(null);
    try {
      const result = await work();
      if (pending.current === requestState) done?.(result);
    } catch (reason) {
      if (pending.current === requestState) setError(structuredError(reason, 'Couldn’t get help. Try again.'));
    } finally {
      if (pending.current === requestState) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function close() {
    setTool(null);
    setError(null);
  }

  function returnToDraft() {
    close();
    if (Platform.OS === 'web') tools.current?.focus();
  }

  const dismiss = useEffectEvent(returnToDraft);
  useEffect(() => {
    if (!tool || tool === 'ask') return;
    if (Platform.OS === 'web') {
      function escape(event: KeyboardEvent) {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || document.querySelector('[aria-modal="true"], [role="menu"]')) return;
        event.preventDefault();
        dismiss();
      }
      document.addEventListener('keydown', escape);
      return () => document.removeEventListener('keydown', escape);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { dismiss(); return true; });
    return () => subscription.remove();
  }, [tool]);

  function show(next: Core | Extra, refresh = false) {
    if (disabled) return;
    if (pending.current && pending.current.tool !== next) {
      pending.current = null;
      setBusy(false);
    }
    track('open', next);
    setTool(next);
    if (inSheet(next)) setSheetTool(next);
    setError(null);
    if (next === 'why' && why && !explanation) {
      void run('why', 'why', why.load, result => { if (result) setExplained(result); });
    }
    if (next === 'hint' && (refresh || !hint || hint.draft !== draft && !beginsWithWords(draft, hint.help.frame.text))) {
      setHint(undefined);
      const asked = draft;
      void run('hint', { kind: 'say', draft: draft.trim() }, () => say({ draft: asked.trim() || undefined }),
        help => { if (help) setHint({ draft: asked, help }); });
    }
    if (next !== 'hint' && next !== 'why' && next !== 'ask') onShow?.(next as Extra, controls);
  }

  function openAsk() {
    if (!tools.current || disabled) return;
    refocus.current = Platform.OS === 'web' || tools.current.isFocused();
    setGap(sceneDraftGap(draft, tools.current.selection()));
    Keyboard.dismiss();
    show('ask');
  }

  function openHint() {
    const selection = tools.current?.selection();
    if (selection && draft.slice(selection.start, selection.end).trim()) {
      openAsk();
      return;
    }
    const start = hint?.help.frame.text ?? '';
    const onlyStarted = beginsWithWords(draft, start) && beginsWithWords(start, draft);
    setStage(onlyStarted ? 'start' : hintDepth);
    show('hint', hint?.draft !== draft && !onlyStarted);
  }

  function used(support: PracticeSupport) {
    onSupport(support);
    track('select', support);
  }

  function insert(text: string, support: PracticeSupport, selection?: Gap['selection']) {
    if (disabled || !text.trim() || !tools.current?.insert(text, selection)) return;
    used(support);
    close();
  }

  function startSentence(text: string) {
    if (disabled || !tools.current?.replaceWithStart(text)) return;
    used('structure');
    if (inSheet(tool)) close();
  }

  function takeSentence(text: string) {
    if (disabled || !tools.current?.replaceWithSentence(text)) return;
    used('sentence');
    close();
  }

  function onExample() {
    onSupport('sentence');
    track('open', 'sentence');
  }

  const starting: Starting = { draft, disabled, onStart: startSentence, onPhrase: (text: string) => insert(text, 'structure') };
  const controls: PracticeHelpControls<Extra> = {
    busy, alwaysTranslate, starting, insert,
    show: next => show(next),
    run: (owner, key, work) => run(owner, key, work),
  };

  let body: ReactNode = null;
  let title = 'Reply help';
  const shown = tool ?? sheetTool;
  if (shown === 'why' && explanation) {
    title = explanation.title;
    body = <WhyPanel explanation={explanation} alwaysTranslate={alwaysTranslate} starting={starting} />;
  } else if (shown === 'hint' && hint) {
    const stale = draft !== hint.draft && !beginsWithWords(draft, hint.help.frame.text);
    body = <HintPanel help={hint.help} stage={stage} onStage={setStage} starting={starting}
      onRefresh={stale ? () => show('hint', true) : undefined} alwaysTranslate={alwaysTranslate}
      onExample={onExample} onUse={insert} onSentence={takeSentence} onAsk={openAsk} />;
  } else if (shown && shown !== 'hint' && shown !== 'why' && shown !== 'ask') {
    const own = extra?.(shown as Extra, controls);
    if (own) {
      title = own.title;
      body = own.body;
    }
  }

  const content = <>
    {body || (busy ? <Label variant="muted" accessibilityLiveRegion="polite">{shown === 'hint' ? 'Finding a hint…' : 'Getting this ready…'}</Label>
      : shown && <Button label="Try again" variant="secondary" style={styles.more} onPress={() => show(shown, true)} />)}
    {!body && shown === 'hint' && <Button label="How do I say…?" variant="ghost" style={styles.more} onPress={openAsk} />}
    <StructuredError message={error} />
  </>;
  const panel = tool && tool !== 'ask' && !inSheet(tool) && <HelpSurface step={tool + stage} busy={busy} heading={<>
      {tool !== 'hint' && Platform.OS === 'web' && <IconButton label="Back to hint" icon={ArrowLeft} onPress={() => show('hint')} />}
      <Label style={[styles.strong, styles.fill]} variant="muted" numberOfLines={1}>{title}</Label>
      {onTranslate && Platform.OS === 'web' && <IconButton label={translateLabel ?? 'Translate L2’s message'} icon={Languages} onPress={onTranslate} />}
      <ActionMenu label="More help for this reply" opensUp items={[
        { id: 'ask', title: 'How do I say…?' },
        ...(why ? [{ id: 'why', title: 'Why did L2 say that?' }] : []),
        ...menu,
      ]} onSelect={id => {
        if (id === 'ask') openAsk();
        else if (id === 'why') show('why');
        else if (onMenu?.(id as Extra, controls) !== true) show(id as Extra);
      }}>
        <RoundTrigger icon={Ellipsis} />
      </ActionMenu>
      <IconButton icon={X} label="Close help" onPress={returnToDraft} />
    </>}>
    {content}
  </HelpSurface>;

  return {
    activeTool: tool, busy, panel, open: tool !== null && !inSheet(tool), close, openHint, openAsk, controls,
    show: (next: Extra | 'hint' | 'why') => show(next),
    toggle: (next: Extra) => { if (tool === next) close(); else show(next); },
    privateSheet: <>
      {sheetTool && <Sheet open={inSheet(tool)} title={title} onClose={close} onClosed={() => setSheetTool(null)} variant="adaptive"
        heading={<View style={styles.sheetHeading}><L2Face size={36} /><Label variant="heading" style={styles.fill}>{title}</Label></View>}>
        {content}
      </Sheet>}
      {gap && <PracticePhraseSheet say={say} gap={gap} open={tool === 'ask'} onExample={onExample}
      disabled={disabled || gap.draft !== draft} onClose={close} onClosed={() => {
        setGap(undefined);
        if (refocus.current) tools.current?.focus();
      }} onUse={(phrase, support) => {
        if (draft !== gap.draft) return;
        refocus.current = true;
        insert(phrase, support, gap.selection);
      }} />}
    </>,
  };
}

export function HelpSurface({ step, busy, heading, children }: { step: string; busy?: boolean; heading: ReactNode; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const surface = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || document.activeElement !== document.body) return;
    if (surface.current instanceof HTMLElement) surface.current.focus({ preventScroll: true });
  }, [step]);
  return <View ref={surface} accessibilityRole="group" accessibilityLabel="Reply help" tabIndex={Platform.OS === 'web' ? -1 : undefined}
    style={webOutline}>
    <View style={styles.heading}>
      {Platform.OS !== 'web' && <L2Face size={36} doing={busy ? 'thinking' : undefined} />}
      {heading}
    </View>
    <ScrollView style={{ maxHeight: Math.min(height * 0.36, 300) }}
      contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" nestedScrollEnabled>{children}</ScrollView>
  </View>;
}

export type Starting = { draft: string; disabled: boolean; onStart: (text: string) => void; onPhrase: (text: string) => void };

export function SentenceStart({ frame, draft, disabled, onStart, onPhrase, onRefresh, children }: Starting & {
  frame: PracticeFrame; onRefresh?: () => void; children?: ReactNode;
}) {
  const started = beginsWithWords(draft, frame.text);
  const phrases = [...new Set(frame.hints.map(hint => withoutWordsAlreadyBefore(frame.text, hint)))].filter(Boolean);
  return <View style={styles.groups}>
    <View style={styles.copy} accessibilityLiveRegion="polite">
      <Label style={styles.strong}>{frame.text}…</Label>
      <Label variant="muted">{frame.instruction}</Label>
    </View>
    {started && phrases.length > 0 && <View style={styles.copy}>
      <Label variant="caption">Finish it yourself, or tap a phrase to add it.</Label>
      <View style={styles.actions}>
        {phrases.map(phrase => <Button key={phrase} label={phrase} disabled={disabled} variant="secondary" style={styles.small} onPress={() => onPhrase(phrase)} />)}
      </View>
    </View>}
    <View style={styles.actions}>
      {onRefresh ? <Button variant="secondary" style={styles.small} label="Update hint" disabled={disabled} onPress={onRefresh} />
        : !started && <Button disabled={disabled} variant="secondary" style={styles.small} icon={CornerDownLeft}
          label={replacingLosesDraft(draft, frame.text) ? 'Replace my draft' : 'Use this start'} onPress={() => onStart(frame.text)} />}
      {children}
    </View>
  </View>;
}

function HintPanel({ help, stage, starting, alwaysTranslate, onStage, onUse, onSentence, onExample, onAsk, onRefresh }: {
  help: PracticeSayHelp; stage: HintStage; starting: Starting; alwaysTranslate: boolean;
  onStage: (stage: HintStage) => void; onUse: (text: string, support: PracticeSupport) => void; onSentence: (text: string) => void;
  onExample: () => void; onAsk: () => void; onRefresh?: () => void;
}) {
  const [translated, setTranslated] = useState(alwaysTranslate);
  const { draft, disabled } = starting;
  const stale = Boolean(onRefresh);
  const reveal = useEffectEvent(onExample);
  useEffect(() => {
    if (stage === 'example' && !stale) reveal();
  }, [stage, stale]);
  if (stage === 'clue') return <View style={styles.copy}>
    <Label accessibilityLiveRegion="polite">{help.idea}</Label>
    <View style={styles.actions}>
      <Button label="One word" variant="ghost" style={styles.small} onPress={() => onStage('word')} />
      <Button label="Give me a start" variant="ghost" style={styles.small} onPress={() => onStage('start')} />
      <Button label="How do I say…?" variant="ghost" style={styles.small} onPress={onAsk} />
    </View>
  </View>;
  if (stage === 'start') return <SentenceStart {...starting} frame={help.frame} onRefresh={onRefresh}>
    <Button label="Full example" variant="ghost" style={styles.small} onPress={() => onStage('example')} />
  </SentenceStart>;
  const word = stage === 'word';
  const full = stage === 'example';
  const example = word ? help.word : full ? help.sentence : help.chunk;
  const alreadyWritten = !word && beginsWithWords(draft, example.text);
  return <View style={styles.groups}>
    <View style={styles.copy} accessibilityLiveRegion="polite">
      <Label style={styles.strong}>{example.text}</Label>
      {(word || translated) && <Label variant="muted">{example.translation}</Label>}
    </View>
    <View style={styles.actions}>
      {onRefresh ? <Button variant="secondary" style={styles.small} label="Update hint" disabled={disabled} onPress={onRefresh} />
        : !alreadyWritten && <Button disabled={disabled} variant="secondary" style={styles.small} icon={CornerDownLeft}
          label={!full ? 'Add to draft' : replacingLosesDraft(draft, example.text) ? 'Replace my draft' : 'Use this sentence'}
          onPress={() => full ? onSentence(example.text) : onUse(example.text, word ? 'words' : 'structure')} />}
      {!full && <Button label={word ? 'A phrase' : 'Give me a start'} variant="ghost" style={styles.small}
        onPress={() => onStage(word ? 'chunk' : 'start')} />}
      {!word && !translated && <Button label="Translate" variant="ghost" style={styles.small} onPress={() => setTranslated(true)} />}
    </View>
  </View>;
}

export function Examples({ examples, alwaysTranslate, busy, onMore }: {
  examples: PracticeExample[]; alwaysTranslate: boolean; busy?: boolean; onMore?: () => void;
}) {
  const [index, setIndex] = useState(-1);
  const [translated, setTranslated] = useState(alwaysTranslate);
  const example = examples[index];
  if (!example && examples.length === 0 && !onMore) return null;
  return <View style={styles.copy}>
    {example && <View accessibilityLiveRegion="polite">
      <Label>{example.text}</Label>
      {translated && <Label variant="muted">{example.translation}</Label>}
    </View>}
    <View style={styles.actions}>
      {(!example || examples.length > 1 || onMore) && <Button label={busy ? 'Finding an example…' : example ? 'Another example' : 'See an example'} variant="ghost" style={styles.small}
        disabled={busy} onPress={() => {
          if (index + 1 < examples.length) setIndex(index + 1);
          else if (onMore) { onMore(); setIndex(examples.length); }
          else setIndex(0);
        }} />}
      {example && !translated && <Button label="Translate" variant="ghost" style={styles.small} onPress={() => setTranslated(true)} />}
    </View>
  </View>;
}

function WhyPanel({ explanation, alwaysTranslate, starting }: { explanation: PracticeExplanation; alwaysTranslate: boolean; starting: Starting }) {
  const colors = useColors();
  const { contrast, frame } = explanation;
  const [practising, setPractising] = useState(false);
  return <View style={styles.groups}>
    <Label>{explanation.explanation}</Label>
    {contrast && <View style={[styles.contrast, { backgroundColor: colors.mutedSurface }]}>
      <Label variant="muted" style={styles.struck}>{contrast.instead}</Label>
      <Label style={styles.strong}>{contrast.use}</Label>
    </View>}
    {frame && (practising ? <SentenceStart {...starting} frame={frame} />
      : <Button label="Try it in a sentence" variant="ghost" style={styles.more} onPress={() => setPractising(true)} />)}
    <Examples examples={explanation.examples} alwaysTranslate={alwaysTranslate} />
  </View>;
}

const webOutline = Platform.OS === 'web' ? { outlineWidth: 0 } as ViewStyle : undefined;

export const helpStyles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  groups: { gap: 8 },
  sheetGroups: { gap: 20 },
  sheetHeading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  example: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 4, paddingTop: 4 },
  body: { gap: 8, paddingHorizontal: 12, paddingBottom: 10 },
  copy: { gap: 4 },
  strong: { fontFamily: 'Inter-SemiBold' },
  small: { maxWidth: '100%', minHeight: 44, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 22 },
  more: { alignSelf: 'flex-start', minHeight: 44, paddingVertical: 6, paddingHorizontal: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  contrast: { borderRadius: 12, padding: 12, gap: 6 },
  struck: { textDecorationLine: 'line-through' },
});
const styles = helpStyles;
