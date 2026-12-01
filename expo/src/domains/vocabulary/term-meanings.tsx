import { useRef, useState, type ComponentRef } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus, Sparkles, X } from "lucide-react-native";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { FEATURES } from "@l2/constants/features";
import type { LanguageCode } from "@l2/domains/learning-profile/languages";
import type { Meaning } from "@l2/domains/vocabulary/model";
import { Button, Card, Field, IconButton, Label, useColors } from "@/components/ui";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { PronunciationButton } from "./pronunciation-button";
import { TermIconAction } from "./term-actions";

const MAX_EXAMPLES = 3;
const emptyMeaning: Meaning = { translation: "", grammaticalContext: "", examples: [] };

export function TermMeanings({ meanings, onChange, language, disabled, compact, onSubmitEditing }: {
  meanings: Meaning[];
  onChange: (meanings: Meaning[]) => void;
  language: LanguageCode | undefined;
  disabled: boolean;
  compact: boolean;
  onSubmitEditing?: () => void;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const [expanded, setExpanded] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Meaning>(emptyMeaning);

  function toggleMeaning(index: number) {
    const next = expanded === index ? null : index;
    setExpanded(next);
    play(next === null ? "overlay.collapse" : "overlay.expand");
  }

  function changeMeaning(index: number, next: Meaning) {
    onChange(meanings.map((meaning, i) => i === index ? next : meaning));
  }

  function commitMeaning() {
    if (disabled || !draft.translation.trim()) return;
    onChange([...meanings, draft]);
    setDraft(emptyMeaning);
    setAdding(false);
  }

  return <View style={compact ? styles.group : styles.detailGroup}>
    {meanings.map((meaning, index) => {
      const isExpanded = expanded === index;
      const meaningLabel = meaning.translation ? `“${meaning.translation}”` : String(index + 1);
      const firstExample = meaning.examples[0]?.text;
      const updateExample = (exampleIndex: number, field: "text" | "translation", value: string) => changeMeaning(index, {
        ...meaning,
        examples: meaning.examples.map((example, i) => i === exampleIndex ? { ...example, [field]: value } : example),
      });
      return <Card key={index} style={[styles.meaning, isExpanded && { borderColor: p.accent }]}>
        <View style={[styles.row, styles.meaningHeader]}>
          <View style={styles.grow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${isExpanded ? "Collapse" : "Edit"} meaning ${meaningLabel}`}
              accessibilityState={{ expanded: isExpanded }} disabled={disabled} onPress={() => toggleMeaning(index)}
              style={styles.meaningSummary}>
              <Label style={compact ? styles.strong : styles.detailTranslation}>{meaning.translation || `Meaning ${index + 1}`}</Label>
              {!!meaning.grammaticalContext && <Label variant="caption" style={[styles.chip, { backgroundColor: p.mutedSurface }]}>
                {meaning.grammaticalContext}
              </Label>}
              {index === 0 && <Label color={p.accent} style={[styles.chip, { backgroundColor: p.accent + '1a' }]}>Primary</Label>}
            </Pressable>
            {!!firstExample && <View style={styles.examplePreview}>
              {FEATURES.TTS_ENABLED && language && <PronunciationButton key={firstExample} text={firstExample}
                label={`Hear “${firstExample}”`} language={language} circle inline={!compact} speedControls disabled={disabled} />}
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit example for ${meaningLabel}`}
                disabled={disabled} onPress={() => toggleMeaning(index)} style={styles.exampleQuote}>
                <Label variant="caption" style={styles.previewQuote} numberOfLines={1} accessibilityLanguage={language}>&quot;{firstExample}&quot;</Label>
              </Pressable>
            </View>}
          </View>
          <View style={styles.controls}>
            <TermIconAction icon={isExpanded ? ChevronUp : ChevronDown}
              label={`${isExpanded ? "Collapse" : "Edit"} meaning ${index + 1}`} expanded={isExpanded}
              disabled={disabled} onPress={() => toggleMeaning(index)} />
            <TermIconAction icon={X} label={`Remove meaning ${meaningLabel}`} color={p.danger} disabled={disabled}
              onPress={() => {
                onChange(meanings.filter((_, i) => i !== index));
                setExpanded(current => current === index ? null : current !== null && current > index ? current - 1 : current);
              }} />
          </View>
        </View>
        {isExpanded && <View style={[styles.group, styles.divider, { borderColor: p.border }]}>
          <Field label="Translation" placeholder="English translation" value={meaning.translation} editable={!disabled}
            onChangeText={translation => changeMeaning(index, { ...meaning, translation })} onSubmitEditing={onSubmitEditing} style={styles.field} />
          <Field label="Grammatical Context" placeholder="e.g., Verb (Past Participle)" value={meaning.grammaticalContext ?? ""}
            editable={!disabled} onChangeText={grammaticalContext => changeMeaning(index, { ...meaning, grammaticalContext })}
            onSubmitEditing={onSubmitEditing} style={styles.field} />
          <View style={[styles.row, styles.split]}>
            <Label variant="caption">Examples</Label>
            {meaning.examples.length < MAX_EXAMPLES && <Pressable accessibilityRole="button" disabled={disabled}
              style={styles.addExample} onPress={() => changeMeaning(index, {
                ...meaning, examples: [...meaning.examples, { text: "", translation: "" }],
              })}>
              <Plus size={14} color={p.text} /><Label style={styles.strong}>Add example</Label>
            </Pressable>}
          </View>
          {meaning.examples.map((example, exampleIndex) => <View key={exampleIndex}
            style={[styles.group, styles.example, { borderColor: p.border }]}>
            <View style={styles.row}>
              <View style={styles.grow}>
                <Field label={`Example ${exampleIndex + 1}`} value={example.text} editable={!disabled} placeholder="Example sentence"
                  accessibilityLanguage={language} {...Platform.OS === "web" && { lang: language }}
                  onChangeText={text => updateExample(exampleIndex, "text", text)} onSubmitEditing={onSubmitEditing} style={styles.field} />
              </View>
              <TermIconAction icon={X} label={`Remove example ${exampleIndex + 1}`} color={p.danger} disabled={disabled}
                onPress={() => changeMeaning(index, { ...meaning, examples: meaning.examples.filter((_, i) => i !== exampleIndex) })} />
            </View>
            <Field label={`Example ${exampleIndex + 1} translation`} placeholder="English translation" value={example.translation}
              editable={!disabled} onChangeText={translation => updateExample(exampleIndex, "translation", translation)} onSubmitEditing={onSubmitEditing} style={styles.field} />
          </View>)}
        </View>}
      </Card>;
    })}
    {adding ? <View style={[styles.manualDraft, { backgroundColor: `${p.accent}0d`, borderColor: `${p.accent}80` }]}>
      <Field label="Translation *" accessibilityLabel="Translation (required)" placeholder="English translation" value={draft.translation}
        autoFocus editable={!disabled} onChangeText={translation => setDraft(value => ({ ...value, translation }))}
        onSubmitEditing={commitMeaning} style={styles.field} />
      <Field label="Grammatical Context" placeholder="e.g., Noun (Masculine)" value={draft.grammaticalContext ?? ""}
        editable={!disabled} onChangeText={grammaticalContext => setDraft(value => ({ ...value, grammaticalContext }))}
        onSubmitEditing={commitMeaning} style={styles.field} />
      <View style={styles.row}>
        <Button label="Add" disabled={disabled || !draft.translation.trim()} onPress={commitMeaning} />
        <Button label="Cancel" variant="ghost" disabled={disabled} onPress={() => { setAdding(false); setDraft(emptyMeaning); }} />
      </View>
    </View> : <Pressable accessibilityRole="button" disabled={disabled}
      onPress={() => { setAdding(true); play("overlay.expand"); }}
      style={({ pressed }) => [styles.manual, !compact && styles.detailManual, { borderColor: p.border, backgroundColor: pressed ? p.mutedSurface : p.background }]}>
      <Plus size={16} color={p.text} />
      <Label style={styles.strong}>{compact && !meanings.length ? "Add Translation Manually" : "Add Manually"}</Label>
    </Pressable>}
  </View>;
}

export function MeaningSuggestions({ suggestions, selected, onChange, onClose, onApply, loading }: {
  suggestions: readonly Meaning[];
  selected: readonly number[];
  onChange: (next: number[]) => void;
  onClose: () => void;
  onApply: () => void;
  loading: boolean;
}) {
  const p = useColors();
  const reduced = useReducedMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const position = useRef(0);

  function advance(direction: -1 | 1) {
    scroll.current?.scrollTo({ x: Math.max(0, position.current + direction * 268), animated: !reduced });
  }

  return <View style={styles.group}>
    <View style={[styles.row, styles.split]}>
      <View style={[styles.row, styles.grow]}>
        <Sparkles size={16} color={p.muted} /><Label variant="muted" style={styles.suggestionTitle}>AI-Suggested Meanings &amp; Contexts</Label>
      </View>
      {!loading && <View style={styles.controls}>
        {suggestions.length > 1 && <>
          <IconButton icon={ChevronLeft} label="Scroll suggestions left" size={16} onPress={() => advance(-1)} />
          <IconButton icon={ChevronRight} label="Scroll suggestions right" size={16} onPress={() => advance(1)} />
        </>}
        <IconButton icon={X} label="Dismiss suggestions" size={16} onPress={onClose} />
      </View>}
    </View>
    {!!(loading || suggestions.length) && <ScrollView ref={scroll} horizontal style={styles.suggestionScroll}
      contentContainerStyle={styles.suggestionTrack} showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" scrollEventThrottle={16} onScroll={event => { position.current = event.nativeEvent.contentOffset.x; }}
      accessibilityLabel={loading ? "Finding meanings" : "Meaning suggestions"}>
      {loading ? Array.from({ length: 3 }, (_, index) => <View key={index}
        style={[styles.suggestion, { minHeight: 128, borderColor: p.mutedSurface, backgroundColor: p.mutedSurface }]} />)
        : suggestions.map((suggestion, index) => {
          const checked = selected.includes(index);
          return <Pressable key={index} accessibilityRole="checkbox" accessibilityState={{ checked }}
            onPress={() => onChange(checked ? selected.filter(value => value !== index) : [...selected, index])}
            style={[styles.suggestion, { borderColor: checked ? p.accent : p.border, backgroundColor: checked ? p.accentSurface : p.card }]}>
            {checked && <View style={[styles.check, { backgroundColor: p.accent }]}><Check size={13} color={p.onAccent} /></View>}
            {!!suggestion.grammaticalContext && <Label style={styles.suggestionContext}>{suggestion.grammaticalContext}</Label>}
            <Label variant="caption">Translation: {suggestion.translation}</Label>
            {!!suggestion.examples[0]?.text && <Label variant="caption" numberOfLines={2}>Context: {suggestion.examples[0].text}</Label>}
          </Pressable>;
        })}
    </ScrollView>}
    {!loading && !suggestions.length && <Label variant="caption">No suggestions yet. Add a meaning or try again.</Label>}
    {!!selected.length && <>
      <Label variant="caption">{selected.length} meaning{selected.length !== 1 ? "s" : ""} selected</Label>
      <Button label={`Add ${selected.length} Selected Meaning${selected.length !== 1 ? "s" : ""}`} onPress={onApply} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  detailGroup: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  split: { justifyContent: "space-between" },
  grow: { flex: 1, minWidth: 0 },
  strong: { fontSize: 14, lineHeight: 20, fontFamily: "Inter-SemiBold" },
  meaning: { padding: 12, borderRadius: 8, gap: 12 },
  meaningHeader: { alignItems: "flex-start" },
  meaningSummary: { minHeight: 24, justifyContent: "flex-start", flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  detailTranslation: { fontSize: 16, lineHeight: 24, fontFamily: "Inter-Medium" },
  chip: { fontSize: 12, lineHeight: 16, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  controls: { flexDirection: "row", alignItems: "center", gap: 2 },
  examplePreview: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4, marginTop: 4 },
  exampleQuote: { flexGrow: 1, flexShrink: 1, minWidth: 64 },
  previewQuote: { fontSize: 12, lineHeight: 16 },
  divider: { borderTopWidth: 1, paddingTop: 12 },
  field: { minHeight: 36, paddingVertical: 6, fontSize: 14 },
  addExample: { minHeight: 40, flexDirection: "row", gap: 6, alignItems: "center" },
  example: { borderLeftWidth: 2, paddingLeft: 12 },
  manualDraft: { borderWidth: 2, borderStyle: "dashed", padding: 12, gap: 12, borderRadius: 8 },
  manual: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 40, borderWidth: 1, borderRadius: 8 },
  detailManual: { minHeight: 32, boxShadow: "0 1px 2px #00000012" },
  suggestionTitle: { flexShrink: 1, fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  suggestionScroll: { flexGrow: 0 },
  suggestionTrack: { gap: 12, padding: 4, paddingVertical: 8 },
  suggestion: { width: 256, borderWidth: 2, borderRadius: 12, padding: 14, gap: 8 },
  suggestionContext: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20, paddingRight: 22 },
  check: { width: 20, height: 20, borderRadius: 10, position: "absolute", top: 10, right: 10, alignItems: "center", justifyContent: "center" },
});
