import { useAction, useMutation } from 'convex/react';
import { Bookmark, BookmarkCheck } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { LanguageCode } from '@shared/learning-profile/languages';
import type { ContextAwareMeaning } from '@shared/reading/model';
import { readingMarkdownToPlainText } from '@shared/reading/markdown';
import { Sheet } from '@/components/sheet';
import { Label, useColors } from '@/components/ui';
import { readingWords } from '@/domains/reading/reader-model';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { readableSelection } from '@/platform/browser/text-selection';
import { haptic } from '@/platform/haptics';
import { nextSelection } from './lookup-selection';

/** Where a selection's meaning comes from: the chat itself, or the Reading Lab piece the words were quoted from. */
export type LookupSource = { context: string; readingLabSessionId?: Id<'readingLabPieces'> };

const appear = FadeIn.duration(180);

/**
 * Look up from a bubble in one sheet: the message with every word tappable, and the meaning of what you tapped right
 * under it, fetched as soon as you tap, with Listen and Save beside it. Tap a second word to look up the phrase
 * between them.
 */
export function WordLookup({ text, open, learningProfileId, language, source, onClose, onClosed }: {
  text: string; open: boolean; learningProfileId: Id<'learningProfiles'>; language: LanguageCode;
  source: (selected: string) => LookupSource; onClose: () => void; onClosed: () => void;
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
  const [range, setRange] = useState<{ first: number; last: number } | null>(null);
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
    }, 220);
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
    <Label variant="muted">{range ? 'Tap another word to look up the phrase between them.' : 'Tap a word to see what it means here.'}</Label>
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
          “{meaning.examples[0].text}”{meaning.examples[0].translation ? `  ${meaning.examples[0].translation}` : ''}
        </Label>}
      </> : failed === selected
        ? <Pressable accessibilityRole="button" onPress={() => { setFailed(null); setAttempt(count => count + 1); }}>
          <Label color={colors.danger}>Couldn’t look this up. Tap to try again.</Label>
        </Pressable>
        : <View style={styles.loading}><ActivityIndicator size="small" color={colors.muted} /><Label variant="muted">Looking it up…</Label></View>}
      {!!saveError && <Label color={colors.danger}>{saveError}</Label>}
    </Animated.View>}
  </Sheet>;
}

const styles = StyleSheet.create({
  text: { fontFamily: 'Inter-Regular', fontSize: 19, lineHeight: 30 },
  panel: { borderRadius: 18, padding: 14, gap: 6 },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  term: { flex: 1 },
  save: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  translation: { fontSize: 22, lineHeight: 28 },
  example: { fontStyle: 'italic' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
});
