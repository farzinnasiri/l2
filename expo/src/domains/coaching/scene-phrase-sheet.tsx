import { useAction } from 'convex/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { SceneSayHelp } from '@shared/scene-description/model';
import { Sheet } from '@/components/sheet';
import { Button, Label, useColors } from '@/components/ui';
import { MeaningInput } from './assist-parts';
import { phraseForGap, type sceneDraftGap } from './scene-draft-gap';
import { useStructuredOperation } from './structured-session-state';
import { StructuredError } from './structured-ui';

export function ScenePhraseSheet({ open, sceneId, gap, disabled, onUse, onExample, onClose, onClosed }: {
  open: boolean;
  sceneId: Id<'sceneDescriptionSessions'>;
  gap: ReturnType<typeof sceneDraftGap>;
  disabled: boolean;
  onUse: (phrase: string, support: 'words' | 'structure') => void;
  onExample: () => void;
  onClose: () => void;
  onClosed: () => void;
}) {
  const colors = useColors();
  const ask = useAction(api.domains.scene_description.actions_interface.help);
  const operation = useStructuredOperation();
  const [meaning, setMeaning] = useState(gap.selected.slice(0, 500));
  const [answer, setAnswer] = useState<SceneSayHelp>();
  const [example, setExample] = useState(false);
  const phrase = answer && phraseForGap(gap, answer.chunk.text);
  const selected = Boolean(gap.selected);
  const tooLong = gap.selected.length > 498;
  const requested = useRef(false);

  function submit() {
    if (!meaning.trim() || disabled || tooLong) return;
    Keyboard.dismiss();
    void operation.run(async () => {
      const result = await ask({ sceneDescriptionSessionId: sceneId,
        request: { kind: 'say', meaning: meaning.trim(), draft: gap.draft.trim() ? gap.context : undefined } });
      if (!result || !phraseForGap(gap, result.chunk.text)) throw new Error('Empty phrase');
      setAnswer(result);
    }, 'I couldn’t find the phrase. Try a shorter description.');
  }

  const askForSelection = useEffectEvent(submit);
  useEffect(() => {
    if (selected && !requested.current) {
      requested.current = true;
      askForSelection();
    }
  }, [selected]);

  return <Sheet title="How do I say…?" open={open} onClose={onClose} onClosed={onClosed}
    variant="adaptive" maxWidth={480} closeLabel="Back to my reply"
    footer={<View style={styles.row}>
      <Button label="Cancel" variant="secondary" onPress={onClose} style={styles.cancel} />
      {phrase && <Button label={selected ? 'Replace selection' : 'Add to draft'} disabled={disabled}
        onPress={() => onUse(phrase, phrase === answer?.word.text ? 'words' : 'structure')} style={styles.apply} />}
    </View>}>
    {!!gap.draft.trim() && <View style={[styles.draft, { backgroundColor: colors.mutedSurface }]}>
      <Label variant="caption">Your unsent draft</Label>
      <Label>{gap.before}<Label color={colors.accent} style={styles.strong}>{gap.selected || '│'}</Label>{gap.after}</Label>
    </View>}
    {tooLong ? <Label variant="muted">Select a shorter phrase to get help with just that part.</Label> : answer && phrase ? <>
      <View style={styles.answer} accessibilityLiveRegion="polite">
        <Label variant="muted">{meaning.trim()}</Label>
        <Label variant="heading">{phrase}</Label>
        {answer.chunk.translation.toLocaleLowerCase() !== meaning.trim().toLocaleLowerCase() &&
          <Label variant="muted">{answer.chunk.translation}</Label>}
      </View>
      {example && <View style={styles.answer}>
        <Label>{answer.sentence.text}</Label>
        <Label variant="muted">{answer.sentence.translation}</Label>
      </View>}
      <View style={styles.row}>
        {!example && <Button label="See it in a sentence" variant="ghost" style={styles.link}
          onPress={() => { setExample(true); onExample(); }} />}
        <Button label="Edit question" variant="ghost" style={styles.link} onPress={() => { setExample(false); setAnswer(undefined); }} />
      </View>
    </> : <>
      <Label variant="muted" accessibilityLiveRegion="polite">{operation.busy ? 'Finding the phrase…' : 'Ask L2 in your own words. This stays out of the conversation.'}</Label>
      <MeaningInput prompt="A word or phrase" submitLabel="Ask" maxLength={500}
        value={meaning} onChange={setMeaning} disabled={disabled || operation.busy}
        canSubmit={!disabled && !operation.busy && Boolean(meaning.trim())} onSubmit={submit} />
      <StructuredError message={operation.error} />
    </>}
  </Sheet>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  draft: { padding: 12, borderRadius: 14, gap: 4 },
  strong: { fontFamily: 'Inter-SemiBold' },
  answer: { gap: 4 },
  link: { paddingHorizontal: 6 },
  cancel: { flexGrow: 1 },
  apply: { flexGrow: 3 },
});
