import { useAction } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Blocks, CircleHelp, CornerDownLeft, Languages, Lightbulb, Plus } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, FilterChip, Label, useColors } from '@/components/ui';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import {
  MAX_SCENE_STRUCTURE_EXAMPLES, MAX_SCENE_WORDS,
  type SceneExample, type SceneExplanation, type SceneSayHelp, type SceneStructure, type SceneWord, type SceneWordKind,
} from '@shared/scene-description/model';
import type { SceneSupport } from '@shared/scene-description/teaching';
import { AssistButton, MeaningInput } from './assist-parts';
import { useStructuredOperation } from './structured-session-state';
import { StructuredError, type SessionComposerTools } from './structured-ui';
import { useTermSaver } from './use-term-saver';

type SceneSession = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;
type Tool = 'words' | 'structure' | 'say' | 'why';
type HelpRequest = Parameters<ReturnType<typeof useAction<typeof api.domains.scene_description.actions_interface.help>>>[0]['request'];

const WORD_GROUPS: { kind: SceneWordKind; label: string }[] = [
  { kind: 'action', label: 'Actions' },
  { kind: 'thing', label: 'Things and people' },
  { kind: 'detail', label: 'Where and how' },
  { kind: 'connector', label: 'Joining ideas' },
];

/**
 * Private help above the scene's composer. Opening it never sends a message or uses a turn, and Words and Structure
 * come with the scene, so they open at once.
 */
export function useSceneHelp({ scene, replyId, draft, disabled, tools, onSupport }: {
  scene: SceneSession | null | undefined;
  /** L2's latest reply, which "Why?" explains. */
  replyId?: Id<'chatMessages'>;
  draft: string;
  disabled: boolean;
  tools: RefObject<SessionComposerTools | null>;
  onSupport: (support: SceneSupport) => void;
}) {
  const ask = useAction(api.domains.scene_description.actions_interface.help);
  const operation = useStructuredOperation();
  const play = useInteractionSound();
  const [tool, setTool] = useState<Tool | null>(null);
  const [structureIndex, setStructureIndex] = useState(0);
  const [say, setSay] = useState<{ replyId?: string; help: SceneSayHelp }>();
  const sceneId = scene?._id;
  const lesson = scene?.lesson;
  const explanation = scene?.explanations?.find(item => item.messageId === replyId)?.explanation;
  const canExplain = Boolean(scene?.teaching?.justTaught && replyId);

  // A new reply changes what help is about, so panels about the old one close.
  const shownReply = useRef(replyId);
  useEffect(() => {
    if (shownReply.current === replyId) return;
    shownReply.current = replyId;
    setTool(null);
    setSay(undefined);
  }, [replyId]);

  function request(body: HelpRequest, fallback = 'Couldn’t get help. Try again.') {
    if (!sceneId) return;
    void operation.run(async () => {
      const help = await ask({ sceneDescriptionSessionId: sceneId, request: body });
      if (help && shownReply.current === replyId) setSay({ replyId, help });
    }, fallback);
  }

  function prepare(next: Tool) {
    if ((next === 'words' || next === 'structure') && !lesson) request({ kind: 'lesson' });
    if (next === 'why' && !explanation && replyId) request({ kind: 'why', messageId: replyId });
  }

  function toggle(next: Tool) {
    const opening = tool !== next;
    play(opening ? tool ? 'navigation.tab' : 'overlay.expand' : 'overlay.collapse');
    operation.clearError();
    setTool(opening ? next : null);
    if (opening) prepare(next);
  }

  function insert(text: string, support: SceneSupport, close: boolean) {
    if (!tools.current?.insert(text)) return;
    onSupport(support);
    play('interaction.confirm');
    if (close) setTool(null);
  }

  function startFrame(frame: SceneStructure['frame']) {
    if (!tools.current?.useFrame(frame)) return;
    onSupport('structure');
    play('interaction.confirm');
    setTool(null);
  }

  const button = (id: Tool, label: string, icon: typeof Blocks, options: { shortLabel?: string; recommended?: boolean } = {}) =>
    <AssistButton key={id} textOnly label={label} icon={icon} active={tool === id} disabled={disabled}
      busy={operation.busy && tool === id} onPress={() => toggle(id)} {...options} />;

  let panel: ReactNode = null;
  if (tool === 'words') panel = lesson
    ? <WordsPanel words={lesson.words} scene={scene} busy={operation.busy} onUse={word => insert(word, 'words', false)}
        onMore={lesson.words.length < MAX_SCENE_WORDS ? () => request({ kind: 'words' }) : undefined} />
    : <Preparing busy={operation.busy} label="Finding words for this scene…" onRetry={() => prepare('words')} />;
  else if (tool === 'structure') panel = lesson
    ? <StructurePanel structures={lesson.structures} selected={Math.min(structureIndex, lesson.structures.length - 1)} onSelect={setStructureIndex}
        busy={operation.busy} onUse={startFrame} onExample={name => request({ kind: 'example', structureName: name })} />
    : <Preparing busy={operation.busy} label="Finding structures for this scene…" onRetry={() => prepare('structure')} />;
  else if (tool === 'why') panel = explanation
    ? <WhyPanel explanation={explanation} onUse={startFrame} />
    : <Preparing busy={operation.busy} label="Looking at that more closely…" onRetry={() => prepare('why')} />;
  else if (tool === 'say') panel = <SayPanel help={say?.replyId === replyId ? say?.help : undefined} busy={operation.busy} hasDraft={Boolean(draft.trim())}
    onAsk={meaning => request({ kind: 'say', meaning, draft: draft.trim() || undefined })} onReset={() => setSay(undefined)}
    onSentenceShown={() => onSupport('sentence')}
    onWord={text => insert(text, 'words', false)} onChunk={text => insert(text, 'structure', true)} onFrame={startFrame}
    onSentence={text => insert(text, 'sentence', true)} />;

  return {
    actions: <>
      {canExplain && !draft.trim() && button('why', 'Why?', CircleHelp, { recommended: true })}
      {button('words', 'Words', Languages)}
      {button('structure', 'Structure', Blocks)}
      {button('say', 'Help me say it', Lightbulb, { shortLabel: 'Say it' })}
    </>,
    panel: panel && <>{panel}<StructuredError message={operation.error} /></>,
    open: tool !== null,
    close: () => setTool(null),
    openStructure: (index: number) => {
      setStructureIndex(index);
      if (tool !== 'structure') toggle('structure');
    },
  };
}

function Preparing({ busy, label, onRetry }: { busy: boolean; label: string; onRetry: () => void }) {
  return busy ? <Label variant="muted" accessibilityLiveRegion="polite">{label}</Label>
    : <Button label="Try again" variant="secondary" onPress={onRetry} />;
}

function WordsPanel({ words, scene, busy, onUse, onMore }: {
  words: SceneWord[]; scene: SceneSession; busy: boolean; onUse: (text: string) => void; onMore?: () => void;
}) {
  const [selected, setSelected] = useState<string>();
  return <View style={styles.groups}>
    {WORD_GROUPS.map(group => {
      const items = words.filter(word => word.kind === group.kind);
      return items.length ? <View key={group.kind}>
        <Label variant="caption">{group.label}</Label>
        {items.map(word => <WordRow key={word.text} word={word} scene={scene} open={selected === word.text}
          onToggle={() => setSelected(selected === word.text ? undefined : word.text)} onUse={() => onUse(word.text)} />)}
      </View> : null;
    })}
    {onMore && <Button label={busy ? 'Finding more…' : 'More words'} icon={Plus} variant="ghost" disabled={busy} style={styles.more} onPress={onMore} />}
  </View>;
}

function WordRow({ word, scene, open, onToggle, onUse }: {
  word: SceneWord; scene: SceneSession; open: boolean; onToggle: () => void; onUse: () => void;
}) {
  const colors = useColors();
  return <View style={[styles.word, { borderBottomColor: colors.border + '80' }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${word.text}, ${word.meaning}`} accessibilityState={{ expanded: open }} onPress={onToggle}
      style={({ pressed }) => [styles.wordCopy, pressed && styles.pressed]}>
      <Label style={[styles.strong, styles.term]}>{word.text}</Label>
      <Label variant="muted" style={styles.meaning}>{word.meaning}</Label>
    </Pressable>
    {open && <WordActions word={word} scene={scene} onUse={onUse} />}
  </View>;
}

function WordActions({ word, scene, onUse }: { word: SceneWord; scene: SceneSession; onUse: () => void }) {
  const { profile } = useL2();
  const saver = useTermSaver(scene.learningProfileId, { term: word.text, contextPhrase: scene.plan?.sceneSummary });
  return <View style={styles.wordActions}>
    <Button label="Add to reply" icon={CornerDownLeft} variant="secondary" style={styles.small} onPress={onUse} />
    {profile && <PronunciationButton compact showLabel text={word.text} language={profile.learningLanguage} label="Listen" />}
    <Button label={saver.saved ? 'Saved' : saver.busy ? 'Saving…' : 'Save'} variant="ghost" disabled={saver.busy} style={styles.small} onPress={saver.toggle} />
    <StructuredError message={saver.error} />
  </View>;
}

function StructurePanel({ structures, selected, onSelect, busy, onUse, onExample }: {
  structures: SceneStructure[]; selected: number; onSelect: (index: number) => void; busy: boolean;
  onUse: (frame: SceneStructure['frame']) => void; onExample: (name: string) => void;
}) {
  const structure = structures[selected];
  if (!structure) return null;
  return <View style={styles.groups}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.tabs}>
      {structures.map((item, index) => <FilterChip key={item.name} label={item.name} selected={index === selected} onPress={() => onSelect(index)} />)}
    </ScrollView>
    <View style={styles.copy}>
      <Label variant="heading">{structure.pattern}</Label>
      <Label variant="muted">{structure.explanation}</Label>
    </View>
    {structure.forms.length > 0 && <Forms forms={structure.forms} />}
    <Examples examples={structure.examples} />
    <View style={styles.actions}>
      <Button label={`${structure.frame.text} …`} icon={CornerDownLeft} variant="secondary" style={styles.small} onPress={() => onUse(structure.frame)} />
      {structure.examples.length < MAX_SCENE_STRUCTURE_EXAMPLES &&
        <Button label={busy ? 'Writing one…' : 'Another example'} variant="ghost" disabled={busy} style={styles.small} onPress={() => onExample(structure.name)} />}
    </View>
  </View>;
}

function Forms({ forms }: { forms: string[] }) {
  const colors = useColors();
  return <View style={styles.forms}>{forms.map(form => <View key={form} style={[styles.form, { backgroundColor: colors.accentSoft }]}>
    <Label variant="muted" color={colors.text}>{form}</Label>
  </View>)}</View>;
}

function Examples({ examples }: { examples: SceneExample[] }) {
  return <View style={styles.examples}>{examples.map(example => <View key={example.text}>
    <Label>{example.text}</Label>
    <Label variant="caption">{example.translation}</Label>
  </View>)}</View>;
}

function WhyPanel({ explanation, onUse }: { explanation: SceneExplanation; onUse: (frame: SceneStructure['frame']) => void }) {
  const colors = useColors();
  const { contrast, frame } = explanation;
  return <View style={styles.groups}>
    <View style={styles.copy}>
      <Label variant="heading">{explanation.title}</Label>
      <Label variant="muted">{explanation.explanation}</Label>
    </View>
    {contrast && <View style={[styles.contrast, { backgroundColor: colors.mutedSurface }]}>
      <View><Label variant="caption">Instead of</Label><Label color={colors.muted} style={styles.struck}>{contrast.instead}</Label></View>
      <View><Label variant="caption">Say</Label><Label style={styles.strong}>{contrast.use}</Label></View>
    </View>}
    <Examples examples={explanation.examples} />
    {frame && <View style={styles.actions}>
      <Button label={`Try it: ${frame.text} …`} icon={CornerDownLeft} variant="secondary" style={styles.small} onPress={() => onUse(frame)} />
    </View>}
  </View>;
}

/** One thought, from the smallest clue to the whole sentence. The learner decides how far to go. */
function SayPanel({ help, busy, hasDraft, onAsk, onReset, onSentenceShown, onWord, onChunk, onFrame, onSentence }: {
  help?: SceneSayHelp; busy: boolean; hasDraft: boolean;
  onAsk: (meaning?: string) => void; onReset: () => void;
  /** Reading the whole sentence is help, even when the learner then types it themselves. */
  onSentenceShown: () => void;
  onWord: (text: string) => void; onChunk: (text: string) => void;
  onFrame: (frame: SceneStructure['frame']) => void; onSentence: (text: string) => void;
}) {
  const [meaning, setMeaning] = useState('');
  const [shown, setShown] = useState(1);
  useEffect(() => setShown(1), [help]);
  if (!help) return <View style={styles.groups}>
    <MeaningInput prompt={hasDraft ? 'What do you want to say next?' : 'What do you want to say?'} value={meaning} onChange={setMeaning}
      disabled={busy} canSubmit={!busy && Boolean(meaning.trim())} onSubmit={() => onAsk(meaning.trim())} />
    {busy ? <Label variant="muted" accessibilityLiveRegion="polite">Finding a way to say it…</Label>
      : <Button label="Give me an idea" icon={Lightbulb} variant="ghost" style={styles.more} onPress={() => onAsk()} />}
  </View>;
  const steps = [
    { label: 'A word', text: help.word.text, translation: help.word.translation, use: () => onWord(help.word.text) },
    { label: 'The key part', text: help.chunk.text, translation: help.chunk.translation, use: () => onChunk(help.chunk.text) },
    { label: 'A start to finish', text: `${help.frame.text} …`, translation: help.frame.instruction, use: () => onFrame(help.frame) },
    { label: 'The whole sentence', text: help.sentence.text, translation: help.sentence.translation, use: () => onSentence(help.sentence.text) },
  ];
  function show(count: number) {
    setShown(count);
    if (count === steps.length) onSentenceShown();
  }
  return <View style={styles.groups}>
    <Label variant="muted">“{help.idea}”</Label>
    <View>{steps.slice(0, shown).map(step => <SayStep key={step.label} {...step} />)}</View>
    <View style={styles.actions}>
      {shown < steps.length && <Button label="A bit more" variant="secondary" style={styles.small} onPress={() => show(shown + 1)} />}
      {shown < steps.length - 1 && <Button label="Show the sentence" variant="ghost" style={styles.small} onPress={() => show(steps.length)} />}
      <Button label="Something else" variant="ghost" style={styles.small} onPress={() => { setMeaning(''); onReset(); }} />
    </View>
  </View>;
}

function SayStep({ label, text, translation, use }: { label: string; text: string; translation: string; use: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Use ${text}`} onPress={use}
    style={({ pressed }) => [styles.step, { borderBottomColor: colors.border + '80' }, pressed && styles.pressed]}>
    <View style={styles.fill}>
      <Label variant="caption">{label}</Label>
      <Label style={styles.strong}>{text}</Label>
      <Label variant="caption">{translation}</Label>
    </View>
    <CornerDownLeft size={16} color={colors.accent} />
  </Pressable>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  groups: { gap: 12 },
  copy: { gap: 4 },
  strong: { fontFamily: 'Inter-SemiBold' },
  pressed: { opacity: .6 },
  word: { borderBottomWidth: StyleSheet.hairlineWidth },
  wordCopy: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  term: { flexShrink: 0, maxWidth: '60%' },
  meaning: { flexShrink: 1, textAlign: 'right' },
  wordActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, paddingBottom: 10 },
  small: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 18 },
  more: { alignSelf: 'flex-start', minHeight: 40, paddingVertical: 8, paddingHorizontal: 12 },
  tabs: { gap: 8 },
  forms: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  form: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  examples: { gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  contrast: { borderRadius: 12, padding: 12, gap: 8 },
  struck: { textDecorationLine: 'line-through' },
  step: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
