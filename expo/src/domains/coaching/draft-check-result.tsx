import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Label, useColors } from '@/components/ui';
import type { DraftCheckAssistance } from '@shared/coaching/production_assistance';
import { type as typography } from '@/theme/tokens';
import { sentenceChanges, type SentencePart } from './sentence-changes';

/**
 * A check that says which kind of problem it is, shows where it is, and lets the learner repair it before seeing the
 * answer. A nicer wording for a correct sentence is shown straight away, since there's nothing to repair.
 */
export function DraftCheckResult({ draft, check, disabled, onApply, onFixMyself }: {
  draft: string;
  check: DraftCheckAssistance;
  disabled: boolean;
  onApply: () => void;
  onFixMyself: () => void;
}) {
  const colors = useColors();
  const wrong = check.verdict === 'fix';
  const [shown, setShown] = useState(!wrong);
  const changes = check.replacement ? sentenceChanges(draft, check.replacement) : null;
  const tone = wrong ? colors.onWarningSoft : check.verdict === 'clear' ? colors.success : colors.accent;
  return <View style={styles.result}>
    <View style={styles.copy}>
      <Label variant="caption" color={tone} style={styles.verdict}>{check.label}</Label>
      <Label style={styles.title}>{check.title}</Label>
      <Label variant="muted">{check.explanation}</Label>
    </View>
    {changes && <View style={[styles.sentences, { backgroundColor: colors.mutedSurface }]}>
      <Sentence label="Your sentence" parts={changes.before} mark={colors.warning} />
      {shown && <Sentence label={wrong ? 'Corrected' : 'Another way'} parts={changes.after} mark={colors.accent} strong />}
    </View>}
    {changes && <View style={styles.actions}>
      {shown ? <Button label={wrong ? 'Use the correction' : 'Use this'} variant="secondary" disabled={disabled} style={styles.action} onPress={onApply} />
        : <Button label="Show the correction" variant="secondary" disabled={disabled} style={styles.action} onPress={() => setShown(true)} />}
      <Button label={wrong ? 'I’ll fix it myself' : 'Keep mine'} variant="ghost" style={styles.action} onPress={onFixMyself} />
    </View>}
  </View>;
}

function Sentence({ label, parts, mark, strong }: { label: string; parts: SentencePart[]; mark: string; strong?: boolean }) {
  const colors = useColors();
  return <View>
    <Label variant="caption">{label}</Label>
    <Text selectable style={[typography.body, { color: colors.text }]}>
      {parts.map((part, index) => <Text key={index}>{index > 0 && ' '}
        <Text style={part.changed && [styles.changed, strong ? { color: mark } : { textDecorationLine: 'underline', textDecorationColor: mark }]}>{part.text}</Text>
      </Text>)}
    </Text>
  </View>;
}

const styles = StyleSheet.create({
  result: { gap: 12 },
  copy: { gap: 2 },
  verdict: { fontFamily: 'Inter-SemiBold' },
  title: { fontFamily: 'Inter-SemiBold' },
  sentences: { gap: 10, padding: 12, borderRadius: 12 },
  changed: { fontFamily: 'Inter-SemiBold' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { minHeight: 40, paddingVertical: 8, borderRadius: 20 },
});
