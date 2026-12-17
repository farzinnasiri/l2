import { useAction } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ArrowLeft, ChevronRight, CornerDownLeft, Plus } from 'lucide-react-native';
import { useState, type RefObject } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, SearchField, useColors } from '@/components/ui';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { useL2 } from '@/shell/l2-provider';
import type { PracticeHintDepth } from '@shared/coaching/practice';
import { MAX_SCENE_STRUCTURE_EXAMPLES, MAX_SCENE_WORDS, type SceneStructure, type SceneWord } from '@shared/scene-description/model';
import type { SceneSupport } from '@shared/scene-description/teaching';
import { Examples, SentenceStart, helpStyles, usePracticeHelp, type Starting } from './practice/help';
import { StructuredError, type SessionComposerTools } from './structured-ui';
import { useTermSaver } from './use-term-saver';

type SceneSession = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;
type SceneTool = 'words' | 'structure' | `pattern-${number}`;

/** Describe a scene's help: the shared practice help, plus the picture's words and sentence patterns. */
export function useSceneHelp({ scene, replyId, draft, disabled, tools, onSupport, hintDepth = 'clue', alwaysTranslate = false, onTranslate }: {
  scene: SceneSession | null | undefined;
  replyId?: Id<'chatMessages'>;
  draft: string;
  disabled: boolean;
  tools: RefObject<SessionComposerTools | null>;
  onSupport: (support: SceneSupport) => void;
  hintDepth?: PracticeHintDepth;
  alwaysTranslate?: boolean;
  onTranslate?: () => void;
}) {
  const ask = useAction(api.domains.scene_description.actions_interface.help);
  const [structureIndex, setStructureIndex] = useState(0);
  const sceneId = scene?._id;
  const lesson = scene?.lesson;
  const explanation = scene?.explanations?.find(item => item.messageId === replyId)?.explanation;
  const canExplain = Boolean(scene?.teaching?.justTaught && replyId);

  const help = usePracticeHelp<SceneTool>({
    scope: JSON.stringify([sceneId, replyId]), surface: 'scene_description',
    draft, disabled: disabled || !sceneId, tools, onSupport, hintDepth, alwaysTranslate, onTranslate,
    translateLabel: 'Translate L2’s question',
    say: async request => sceneId ? await ask({ sceneDescriptionSessionId: sceneId, request: { kind: 'say', ...request } }) : null,
    why: canExplain && replyId && sceneId ? {
      explanation,
      load: async () => { await ask({ sceneDescriptionSessionId: sceneId, request: { kind: 'why', messageId: replyId } }); },
    } : undefined,
    menu: [
      { id: 'words', title: 'Find a word for my reply' },
      ...(lesson?.structures.map((item, index) => ({ id: `pattern-${index}` as const, title: item.name }))
        ?? [{ id: 'pattern-0' as const, title: 'Try a sentence pattern' }]),
    ],
    onMenu: (id, controls) => {
      if (!id.startsWith('pattern-')) return;
      setStructureIndex(Number(id.slice('pattern-'.length)));
      controls.show('structure');
      return true;
    },
    onShow: (_tool, controls) => {
      if (!lesson && sceneId) void controls.run(_tool, { kind: 'lesson' }, () => ask({ sceneDescriptionSessionId: sceneId, request: { kind: 'lesson' } }));
    },
    extra: (tool, controls) => {
      if (!lesson || !scene) return null;
      if (tool === 'words') return {
        title: 'Words for your reply',
        body: <WordsPanel words={lesson.words} scene={scene} busy={controls.busy} disabled={disabled} onUse={word => controls.insert(word, 'words')}
          onMore={lesson.words.length < MAX_SCENE_WORDS ? () => void controls.run('words', { kind: 'words' },
            () => ask({ sceneDescriptionSessionId: scene._id, request: { kind: 'words' } })) : undefined} />,
      };
      const structure = lesson.structures[structureIndex];
      return {
        title: structure?.name ?? 'A way to say it',
        body: structure && <StructurePanel key={structure.name} structure={structure} starting={controls.starting}
          alwaysTranslate={controls.alwaysTranslate} busy={controls.busy}
          onExample={() => void controls.run('structure', { kind: 'example', structureName: structure.name },
            () => ask({ sceneDescriptionSessionId: scene._id, request: { kind: 'example', structureName: structure.name } }))} />,
      };
    },
  });

  return {
    activeTool: help.activeTool, canExplain, panel: help.panel, open: help.open, close: help.close,
    openHint: help.openHint, openAsk: help.openAsk, privateSheet: help.privateSheet,
    openStructure: (index = 0) => { setStructureIndex(index); help.show('structure'); },
    openWords: () => help.show('words'),
    openWhy: () => help.show('why'),
  };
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


const styles = StyleSheet.create({
  ...helpStyles,
  pressed: { opacity: .6 },
  word: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  empty: { paddingVertical: 12 },
});
