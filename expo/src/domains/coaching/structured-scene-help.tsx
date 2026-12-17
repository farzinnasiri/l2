import { useAction } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ArrowLeft, ChevronRight, CornerDownLeft, Ellipsis, Languages, Plus, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { ActionMenu } from '@/components/action-menu';
import { Button, IconButton, Label, RoundTrigger, SearchField, useColors } from '@/components/ui';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { useL2 } from '@/shell/l2-provider';
import {
  MAX_SCENE_STRUCTURE_EXAMPLES, MAX_SCENE_WORDS,
  type SceneExample, type SceneExplanation, type SceneSayHelp, type SceneStructure, type SceneWord,
} from '@shared/scene-description/model';
import type { SceneSupport } from '@shared/scene-description/teaching';
import { captureProductionAssistanceEvent } from './production-assistance-observability';
import { beginsWithWords, replacingLosesDraft, withoutWordsAlreadyBefore } from './reply-draft';
import { sceneDraftGap } from './scene-draft-gap';
import { ScenePhraseSheet } from './scene-phrase-sheet';
import { structuredError } from './structured-model';
import { StructuredError, type SessionComposerTools } from './structured-ui';
import { useTermSaver } from './use-term-saver';

type SceneSession = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;
type Tool = 'words' | 'structure' | 'hint' | 'why' | 'ask';
type HelpRequest = Parameters<ReturnType<typeof useAction<typeof api.domains.scene_description.actions_interface.help>>>[0]['request'];
type HintDepth = 'clue' | 'start' | 'example';
type HintStage = HintDepth | 'word' | 'chunk';
type Frame = SceneStructure['frame'];
type Gap = ReturnType<typeof sceneDraftGap>;

export function useSceneHelp({ scene, replyId, draft, disabled, tools, onSupport, hintDepth = 'clue', alwaysTranslate = false, onTranslate }: {
  scene: SceneSession | null | undefined;
  replyId?: Id<'chatMessages'>;
  draft: string;
  disabled: boolean;
  tools: RefObject<SessionComposerTools | null>;
  onSupport: (support: SceneSupport) => void;
  hintDepth?: HintDepth;
  alwaysTranslate?: boolean;
  onTranslate?: () => void;
}) {
  const ask = useAction(api.domains.scene_description.actions_interface.help);
  const [tool, setTool] = useState<Tool | null>(null);
  const [structureIndex, setStructureIndex] = useState(0);
  const [hint, setHint] = useState<{ draft: string; help: SceneSayHelp }>();
  const [stage, setStage] = useState<HintStage>(hintDepth);
  const [gap, setGap] = useState<Gap>();
  const refocus = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<{ key: string; tool: Tool } | null>(null);
  const sceneId = scene?._id;
  const lesson = scene?.lesson;
  const explanation = scene?.explanations?.find(item => item.messageId === replyId)?.explanation;
  const canExplain = Boolean(scene?.teaching?.justTaught && replyId);

  useEffect(() => {
    pending.current = null;
    setBusy(false);
    setError(null);
    setTool(null);
    setHint(undefined);
    setGap(undefined);
  }, [replyId, sceneId]);

  function track(action: 'open' | 'select', name: string) {
    captureProductionAssistanceEvent({ action, intent: tool === 'ask' || name === 'ask' ? 'express_meaning' : 'next_step',
      surface: 'scene_description', draftCharacterCount: draft.length, properties: { 'scene.help': name } });
  }

  async function request(body: HelpRequest, owner: Tool) {
    if (!sceneId || disabled) return;
    const key = JSON.stringify([sceneId, replyId, body]);
    if (pending.current?.key === key) return;
    const requestState = { key, tool: owner };
    pending.current = requestState;
    setBusy(true);
    setError(null);
    try {
      const help = await ask({ sceneDescriptionSessionId: sceneId, request: body });
      if (pending.current === requestState && help) setHint({ draft, help });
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

  function show(next: Tool, refresh = false) {
    if (disabled) return;
    if (pending.current && pending.current.tool !== next) {
      pending.current = null;
      setBusy(false);
    }
    track('open', next);
    setTool(next);
    setError(null);
    if ((next === 'words' || next === 'structure') && !lesson) void request({ kind: 'lesson' }, next);
    if (next === 'why' && !explanation && replyId) void request({ kind: 'why', messageId: replyId }, next);
    if (next === 'hint' && (refresh || !hint || hint.draft !== draft && !beginsWithWords(draft, hint.help.frame.text))) {
      setHint(undefined);
      void request({ kind: 'say', draft: draft.trim() || undefined }, next);
    }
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

  function openStructure(index = 0) {
    setStructureIndex(index);
    show('structure');
  }

  function used(support: SceneSupport) {
    onSupport(support);
    track('select', support);
  }

  function insert(text: string, support: SceneSupport, selection?: Gap['selection']) {
    if (disabled || !text.trim() || !tools.current?.insert(text, selection)) return;
    used(support);
    close();
  }

  function startSentence(text: string) {
    if (disabled || !tools.current?.replaceWithStart(text)) return;
    used('structure');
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

  let body: ReactNode = null;
  let title = 'Reply help';
  const starting = { draft, disabled, onStart: startSentence, onPhrase: (text: string) => insert(text, 'structure') };
  if (tool === 'words' && lesson) {
    title = 'Words for your reply';
    body = <WordsPanel words={lesson.words} scene={scene} busy={busy} disabled={disabled} onUse={word => insert(word, 'words')}
      onMore={lesson.words.length < MAX_SCENE_WORDS ? () => void request({ kind: 'words' }, 'words') : undefined} />;
  } else if (tool === 'structure' && lesson) {
    const structure = lesson.structures[structureIndex];
    title = structure?.name ?? 'A way to say it';
    body = structure && <StructurePanel key={structure.name} structure={structure} starting={starting}
      alwaysTranslate={alwaysTranslate} busy={busy}
      onExample={() => void request({ kind: 'example', structureName: structure.name }, 'structure')} />;
  } else if (tool === 'why' && explanation) {
    title = explanation.title;
    body = <WhyPanel explanation={explanation} alwaysTranslate={alwaysTranslate} starting={starting} />;
  } else if (tool === 'hint' && hint) {
    const stale = draft !== hint.draft && !beginsWithWords(draft, hint.help.frame.text);
    body = <HintPanel help={hint.help} stage={stage} onStage={setStage} starting={starting}
      onRefresh={stale ? () => show('hint', true) : undefined} alwaysTranslate={alwaysTranslate}
      onExample={onExample} onUse={insert} onSentence={takeSentence} onAsk={openAsk} />;
  }

  const panel = tool && tool !== 'ask' && <HelpSurface step={tool + stage} heading={<>
      {tool !== 'hint' && <IconButton label="Back to hint" icon={ArrowLeft} onPress={() => show('hint')} />}
      <Label style={[styles.strong, styles.fill]} variant="muted">{title}</Label>
      {onTranslate && <IconButton label="Translate L2’s question" icon={Languages} onPress={onTranslate} />}
      <ActionMenu label="More help for this reply" opensUp items={[
        { id: 'ask', title: 'How do I say…?' },
        ...(canExplain ? [{ id: 'why', title: 'Why did L2 say that?' }] : []),
        { id: 'words', title: 'Find a word for my reply' },
        ...(lesson?.structures.map((item, index) => ({ id: 'pattern-' + index, title: item.name }))
          ?? [{ id: 'pattern-0', title: 'Try a sentence pattern' }]),
      ]} onSelect={id => {
        if (id === 'ask') openAsk();
        if (id.startsWith('pattern-')) openStructure(Number(id.slice('pattern-'.length)));
        if (id === 'words' || id === 'why') show(id);
      }}>
        <RoundTrigger icon={Ellipsis} />
      </ActionMenu>
      <IconButton icon={X} label="Close help" onPress={returnToDraft} />
    </>}>
    {body || (busy ? <Label variant="muted" accessibilityLiveRegion="polite">{tool === 'hint' ? 'Finding a hint…' : 'Getting this ready…'}</Label>
      : <Button label="Try again" variant="secondary" style={styles.more} onPress={() => show(tool)} />)}
    {!body && tool === 'hint' && <Button label="How do I say…?" variant="ghost" style={styles.more} onPress={openAsk} />}
    <StructuredError message={error} />
  </HelpSurface>;

  return {
    activeTool: tool, canExplain, panel, open: tool !== null, close, openHint, openAsk, openStructure,
    openWords: () => show('words'),
    openWhy: () => show('why'),
    privateSheet: gap && sceneId && <ScenePhraseSheet sceneId={sceneId} gap={gap} open={tool === 'ask'} onExample={onExample}
      disabled={disabled || gap.draft !== draft} onClose={close} onClosed={() => {
        setGap(undefined);
        if (refocus.current) tools.current?.focus();
      }} onUse={(phrase, support) => {
        if (draft !== gap.draft) return;
        refocus.current = true;
        insert(phrase, support, gap.selection);
      }} />,
  };
}

function HelpSurface({ step, heading, children }: { step: string; heading: ReactNode; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const surface = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || document.activeElement !== document.body) return;
    if (surface.current instanceof HTMLElement) surface.current.focus({ preventScroll: true });
  }, [step]);
  return <View ref={surface} accessibilityRole="group" accessibilityLabel="Reply help" tabIndex={Platform.OS === 'web' ? -1 : undefined}
    style={webOutline}>
    <View style={styles.heading}>{heading}</View>
    <ScrollView style={{ maxHeight: Platform.OS === 'web' ? Math.min(height * 0.36, 300) : Math.min(height * 0.25, 200) }}
      contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" nestedScrollEnabled>{children}</ScrollView>
  </View>;
}

type Starting = { draft: string; disabled: boolean; onStart: (text: string) => void; onPhrase: (text: string) => void };

function SentenceStart({ frame, draft, disabled, onStart, onPhrase, onRefresh, children }: Starting & {
  frame: Frame; onRefresh?: () => void; children?: ReactNode;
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
  help: SceneSayHelp; stage: HintStage; starting: Starting; alwaysTranslate: boolean;
  onStage: (stage: HintStage) => void; onUse: (text: string, support: SceneSupport) => void; onSentence: (text: string) => void;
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

function searchKey(value: string) {
  return value.trim().normalize('NFD').replace(/\p{M}+/gu, '').toLocaleLowerCase();
}

function WordsPanel({ words, scene, busy, disabled, onUse, onMore }: {
  words: SceneWord[]; scene: SceneSession; busy: boolean; disabled: boolean; onUse: (text: string) => void; onMore?: () => void;
}) {
  const colors = useColors();
  const [selected, setSelected] = useState<SceneWord>();
  const [query, setQuery] = useState('');
  const [count, setCount] = useState(4);
  const search = searchKey(query);
  const matches = words.filter(word => [word.text, word.meaning].some(part => searchKey(part).includes(search)));
  if (selected) return <View style={styles.groups}>
    <View style={styles.copy}>
      <Label style={styles.strong}>{selected.text}</Label>
      <Label variant="muted">{selected.meaning}</Label>
    </View>
    <WordActions word={selected} scene={scene} disabled={disabled} onUse={() => onUse(selected.text)} />
    <Button label="All words" icon={ArrowLeft} variant="ghost" style={styles.more} onPress={() => setSelected(undefined)} />
  </View>;
  return <View>
    <SearchField value={query} onChangeText={setQuery} placeholder="Find a word or meaning" />
    {matches.slice(0, count).map(word => <Pressable key={word.text} accessibilityRole="button"
      accessibilityLabel={word.text + ', ' + word.meaning} onPress={() => setSelected(word)}
      style={({ pressed }) => [styles.word, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <Label style={[styles.strong, styles.fill]}>{word.text}</Label>
      <Label style={styles.fill} variant="muted">{word.meaning}</Label>
      <ChevronRight color={colors.muted} size={16} />
    </Pressable>)}
    {!matches.length && <Label variant="muted" style={styles.empty}>No matching words in this picture’s list.</Label>}
    {count < matches.length ? <Button label="Show more" variant="ghost" style={styles.more} onPress={() => setCount(count + 4)} />
      : onMore && <Button label={busy ? 'Finding more…' : 'Find more words'} icon={Plus} variant="ghost" disabled={busy} style={styles.more}
        onPress={() => { setCount(MAX_SCENE_WORDS); onMore(); }} />}
  </View>;
}

function WordActions({ word, scene, disabled, onUse }: { word: SceneWord; scene: SceneSession; disabled: boolean; onUse: () => void }) {
  const { profile } = useL2();
  const saver = useTermSaver(scene.learningProfileId, { term: word.text, contextPhrase: scene.plan?.sceneSummary });
  return <View style={styles.actions}>
    <Button label="Add to draft" disabled={disabled} icon={CornerDownLeft} variant="secondary" style={styles.small} onPress={onUse} />
    {profile && <PronunciationButton compact showLabel text={word.text} language={profile.learningLanguage} label="Listen" />}
    <Button label={saver.saved ? 'Saved' : saver.busy ? 'Saving…' : 'Save'} variant="ghost" disabled={saver.busy} style={styles.small} onPress={saver.toggle} />
    <StructuredError message={saver.error} />
  </View>;
}

function StructurePanel({ structure, starting, alwaysTranslate, busy, onExample }: {
  structure: SceneStructure; starting: Starting; alwaysTranslate: boolean;
  busy: boolean; onExample: () => void;
}) {
  const [why, setWhy] = useState(false);
  return <View style={styles.groups}>
    <SentenceStart {...starting} frame={structure.frame}>
      <Button label={why ? 'Hide explanation' : 'Why?'} variant="ghost" style={styles.small} onPress={() => setWhy(!why)} />
    </SentenceStart>
    {why && <View style={styles.copy}>
      <Label style={styles.strong}>{structure.pattern}</Label>
      <Label variant="muted">{structure.explanation}</Label>
      {!!structure.forms.length && <Label variant="muted">{structure.forms.join(' · ')}</Label>}
    </View>}
    <Examples examples={structure.examples} alwaysTranslate={alwaysTranslate} busy={busy}
      onMore={structure.examples.length < MAX_SCENE_STRUCTURE_EXAMPLES ? onExample : undefined} />
  </View>;
}

function Examples({ examples, alwaysTranslate, busy, onMore }: {
  examples: SceneExample[]; alwaysTranslate: boolean; busy?: boolean; onMore?: () => void;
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

function WhyPanel({ explanation, alwaysTranslate, starting }: { explanation: SceneExplanation; alwaysTranslate: boolean; starting: Starting }) {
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

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  groups: { gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 4, paddingTop: 4 },
  body: { gap: 8, paddingHorizontal: 12, paddingBottom: 10 },
  copy: { gap: 4 },
  strong: { fontFamily: 'Inter-SemiBold' },
  pressed: { opacity: .6 },
  word: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  empty: { paddingVertical: 12 },
  small: { maxWidth: '100%', minHeight: 44, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 22 },
  more: { alignSelf: 'flex-start', minHeight: 44, paddingVertical: 6, paddingHorizontal: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  contrast: { borderRadius: 12, padding: 12, gap: 6 },
  struck: { textDecorationLine: 'line-through' },
});
