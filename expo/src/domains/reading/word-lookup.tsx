import { useAction, useMutation } from 'convex/react';
import { Bookmark, BookmarkCheck, MessageCircle } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { LanguageCode } from '@shared/learning-profile/languages';
import type { ContextAwareMeaning } from '@shared/reading/model';
import { readingMarkdownToPlainText } from '@shared/reading/markdown';
import { Sheet } from '@/components/sheet';
import { Button, Label, useColors } from '@/components/ui';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { readableSelection } from '@/platform/browser/text-selection';
import { haptic } from '@/platform/haptics';
import { nextSelection } from './lookup-selection';
import { readingWords } from './reader-model';

export type LookupSource = { context: string; readingLabSessionId?: Id<'readingLabPieces'> };

const appear = FadeIn.duration(180);

export function WordLookup({ text, word, wordIndex, open, learningProfileId, language, source, onDiscuss, onClose, onClosed }: {
  text: string; word?: string; wordIndex?: number; open: boolean; learningProfileId: Id<'learningProfiles'>; language: LanguageCode;
  source: (selected: string) => LookupSource; onDiscuss?: (selected: string) => void; onClose: () => void; onClosed: () => void;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const play = useInteractionSound();
  const lookup = useAction(api.platform.ai.interface.getTermMeaning);
  const quickGloss = useAction(api.domains.reading.gloss_actions_interface.getQuickGloss);
  const addTerm = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const saveLabTerm = useMutation(api.domains.reading.gloss_interface.saveTerm);
  const plain = readingMarkdownToPlainText(text);
  const words = readingWords(plain);
  const [range, setRange] = useState(() => {
    const touched = wordIndex ?? words.findIndex(({ start, end }) => plain.slice(start, end) === word);
    return touched < 0 ? null : { first: touched, last: touched };
  });
  const [meanings, setMeanings] = useState<Record<string, ContextAwareMeaning>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, 'saving' | 'saved'>>({});
  const [saveError, setSaveError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const asked = useRef(new Set<string>());
  const sourceOf = useRef(source);
  useLayoutEffect(() => { sourceOf.current = source; });
  const selected = range ? readableSelection(plain.slice(words[range.first].start, words[range.last].end)) : '';
  const meaning = selected ? meanings[selected] : undefined;

  useEffect(() => {
    if (!selected || asked.current.has(selected)) return;
    const wanted = selected;
    const timer = setTimeout(() => {
      asked.current.add(wanted);
      setFailed(null);
      const { context, readingLabSessionId } = sourceOf.current(wanted);
      const request = readingLabSessionId
        ? quickGloss({ readingLabSessionId, selectedText: wanted, contextSentence: context })
        : lookup({ term: wanted, contextSentence: context });
      request.then(result => setMeanings(current => ({ ...current, [wanted]: result })))
        .catch(() => { asked.current.delete(wanted); setFailed(wanted); });
    }, asked.current.size ? 220 : 0);
    return () => clearTimeout(timer);
  }, [attempt, lookup, quickGloss, selected]);

  function tap(index: number) {
    haptic('selection');
    setSaveError('');
    setRange(current => nextSelection(current, index));
  }

  async function save() {
    if (!meaning || saved[selected]) return;
    const term = selected;
    setSaved(current => ({ ...current, [term]: 'saving' }));
    setSaveError('');
    try {
      const { context, readingLabSessionId } = sourceOf.current(term);
      const entry = { translation: meaning.translation, grammaticalContext: meaning.grammaticalContext, examples: meaning.examples };
      if (readingLabSessionId) await saveLabTerm({ readingLabSessionId, selectedText: term, contextSentence: context, term: meaning.term, meaning: entry });
      else await addTerm({ learningProfileId, term: meaning.term, meaning: entry });
      haptic('success');
      play('interaction.confirm');
      setSaved(current => ({ ...current, [term]: 'saved' }));
    } catch {
      setSaved(current => { const next = { ...current }; delete next[term]; return next; });
      setSaveError('Couldn’t save this. Try again.');
    }
  }

  const saving = saved[selected] === 'saving';
  const done = saved[selected] === 'saved';
  return <Sheet open={open} title="Look up" variant="adaptive" onClose={onClose} onClosed={onClosed} sound={false}>
    {!!selected && <Animated.View key={selected} entering={reduced ? undefined : appear}
      style={[styles.panel, { backgroundColor: colors.mutedSurface }]} accessibilityLiveRegion="polite">
      <View style={styles.panelHead}>
        <Label variant="heading" style={styles.term} numberOfLines={2}>{meaning?.term ?? selected}</Label>
        <PronunciationButton key={selected} text={meaning?.term ?? selected} language={language} label={`Listen to ${selected}`} compact quiet />
        <Pressable accessibilityRole="button" accessibilityLabel={done ? 'Saved to your Library' : 'Save to your Library'}
          accessibilityState={{ disabled: !meaning || saving || done, busy: saving }} disabled={!meaning || saving || done}
          onPress={() => void save()} hitSlop={6} style={({ pressed }) => [styles.save, { opacity: !meaning ? 0.4 : pressed ? 0.6 : 1 }]}>
          {saving ? <ActivityIndicator size="small" color={colors.accent} />
            : done ? <BookmarkCheck size={20} color={colors.accent} /> : <Bookmark size={20} color={colors.accent} />}
        </Pressable>
      </View>
      {meaning ? <>
        <Label variant="title" style={styles.translation}>{meaning.translation}</Label>
        {!!meaning.grammaticalContext && <Label variant="muted">{meaning.grammaticalContext}</Label>}
        {!!meaning.examples[0] && <Label variant="caption" style={styles.example}>
          “{meaning.examples[0].text}”
        </Label>}
        {!!meaning.examples[0]?.translation && <Label variant="caption">{meaning.examples[0].translation}</Label>}
      </> : failed === selected
        ? <Pressable accessibilityRole="button" onPress={() => { setFailed(null); setAttempt(count => count + 1); }}>
          <Label color={colors.danger}>Couldn’t look this up. Tap to try again.</Label>
        </Pressable>
        : <View style={styles.loading}><ActivityIndicator size="small" color={colors.muted} /><Label variant="muted">Looking it up…</Label></View>}
      {!!saveError && <Label color={colors.danger}>{saveError}</Label>}
    </Animated.View>}
    <Text style={[styles.text, { color: colors.text }]}>
      {words.map(({ start, end }, index) => {
        const chosen = !!range && index >= range.first && index <= range.last;
        return <Text key={start}>
          {plain.slice(index === 0 ? 0 : words[index - 1].end, start)}
          <Text accessibilityRole="button" accessibilityState={{ selected: chosen }} onPress={() => tap(index)}
            suppressHighlighting style={chosen ? { backgroundColor: colors.accentSoft, color: colors.accent } : undefined}>
            {plain.slice(start, end)}
          </Text>
        </Text>;
      })}
      {plain.slice(words.at(-1)?.end ?? 0)}
    </Text>
    <Label variant="caption">{range ? 'Tap another word to take in the whole phrase.' : 'Tap a word to see what it means here.'}</Label>
    {onDiscuss && !!selected && <Button label="Ask L2 about this" icon={MessageCircle} variant="secondary" onPress={() => onDiscuss(selected)} />}
  </Sheet>;
}

const styles = StyleSheet.create({
  text: { fontFamily: 'Inter-Regular', fontSize: 19, lineHeight: 30 },
  panel: { borderRadius: 18, padding: 14, gap: 6, minHeight: 176 },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  term: { flex: 1 },
  save: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  translation: { fontSize: 22, lineHeight: 28 },
  example: { fontStyle: 'italic' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
});
