import { useEffect, useRef, useState } from "react";
import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { ArrowLeft, MessageCircle, Star, Trash2, Wand2 } from "lucide-react-native";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { api } from "@backend/_generated/api";
import type { Doc, Id } from "@backend/_generated/dataModel";
import { FEATURES } from "@backend/platform/features";
import { normalizeTermLabels } from "@shared/vocabulary/labels";
import type { Meaning } from "@backend/domains/vocabulary/model";
import { Sheet } from "@/components/sheet";
import { Button, Card, Field, Label, useColors } from "@/components/ui";
import { openCoachSurface } from "@/domains/coaching/surface-handoff";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { useL2 } from "@/shell/l2-provider";
import { uiLayout } from "@/theme/layout";
import { LevelSlider } from "./level-slider";
import { PronunciationButton } from "./pronunciation-button";
import { TermCompanion, TermDeleteSheet, TermIconAction } from "./term-actions";
import { TERM_COACH_PROMPTS } from "./vocabulary-controls";
import { MeaningSuggestions, TermMeanings } from "./term-meanings";

const NO_MEANINGS: Meaning[] = [];
const EXAMPLES = { it: "in bocca al lupo", de: "Feierabend", es: "¿qué tal?", fr: "bonjour" } as const;

export function TermEditor({ initial, open, learningProfileId, activityId, activityAlreadyOpened, onCancel, onSave, onRemoved }: {
  initial?: Doc<"terms">;
  /** Library capture controls the shared sheet; the Term route uses the full form. */
  open?: boolean;
  learningProfileId: Id<"learningProfiles">;
  activityId?: Id<"masteryMissions">;
  activityAlreadyOpened?: boolean;
  onCancel: () => void;
  onSave?: (term: Doc<"terms">) => void;
  onRemoved?: () => void;
}) {
  const p = useColors();
  const { profile } = useL2();
  const play = useInteractionSound();
  const create = useMutation(api.domains.vocabulary.interface.create);
  const update = useMutation(api.domains.vocabulary.interface.update);
  const openActivity = useMutation(api.domains.learning_plan.interface.openActivity);
  const translate = useAction(api.platform.ai.interface.translate);
  const generateMeanings = useAction(api.platform.ai.interface.generateMeanings);
  const baseline = initial;
  const [termDraft, setTerm] = useState<string>();
  const [meaningDraft, setMeanings] = useState<Meaning[]>();
  const [labels, setLabels] = useState("");
  const [notesDraft, setNotes] = useState<string>();
  const [levelDraft, setLevel] = useState<Doc<"terms">["status"]>();
  const [favoriteOverride, setFavoriteOverride] = useState<boolean>();
  const term = termDraft ?? baseline?.term ?? "";
  const meanings = meaningDraft ?? baseline?.meanings ?? NO_MEANINGS;
  const notes = notesDraft ?? baseline?.notes ?? "";
  const level = levelDraft ?? baseline?.status ?? 0;
  const favorite = favoriteOverride ?? !!baseline?.favorite;
  const [suggestions, setSuggestions] = useState<Meaning[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [busy, setBusy] = useState<"save" | "suggest" | "favorite" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  const activityOpened = useRef(false);
  const mounted = useRef(false);
  const language = initial?.language ?? profile?.learningLanguage;
  const dirty = !!baseline && (term !== baseline.term
    || notes !== (baseline.notes ?? "")
    || level !== baseline.status || meanings !== baseline.meanings);
  const hasCoach = !!initial && FEATURES.OMNIPRESENT_COACH_AI_ENABLED;
  const hasTalk = hasCoach && FEATURES.CONVERSATION_FOCUS_ENABLED;
  const busySaving = busy === "save" || busy === "favorite";

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function fail(message: string, sound = true) {
    setError(message);
    if (sound) play("notification.error");
  }

  async function suggest() {
    if (!term.trim() || inFlight.current) return;
    inFlight.current = true;
    setBusy("suggest");
    setShowSuggestions(true);
    setSelected([]);
    setSuggestions([]);
    setError("");
    try {
      const result = await generateMeanings({ term: term.trim() });
      setSuggestions(result);
    } catch {
      setShowSuggestions(false);
      fail("Couldn’t suggest meanings. You can still enter them yourself.");
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  async function save() {
    if (!term.trim() || inFlight.current) return false;
    if (meanings.some(meaning => !meaning.translation.trim()) || (baseline && !meanings.length)) {
      fail("Enter an English translation for each meaning.", false);
      return false;
    }
    if (meanings.some(meaning => meaning.examples.some(example => !example.text.trim() && example.translation.trim()))) {
      fail("Enter the sentence for each translated example.", false);
      return false;
    }
    inFlight.current = true;
    setBusy("save");
    setError("");
    setNotice("");
    try {
      const text = term.trim();
      const cleanMeanings = meanings.map(meaning => ({
        translation: meaning.translation.trim(),
        ...(meaning.grammaticalContext?.trim() && { grammaticalContext: meaning.grammaticalContext.trim() }),
        examples: meaning.examples.filter(example => example.text.trim()).map(example => ({
          text: example.text.trim(), translation: example.translation.trim(),
        })),
      }));
      const cleanLabels = normalizeTermLabels(labels.split(","));
      if (!cleanMeanings.length) {
        const translated = (await translate({ term: text })).termTranslation.trim();
        if (!translated) throw new Error("No translation returned");
        cleanMeanings.push({ translation: translated, examples: [] });
      }

      if (activityId && !activityAlreadyOpened && !activityOpened.current) {
        const launch = await openActivity({ learningProfileId, activityId });
        if (launch.kind !== "capture") throw new ConvexError("This Learning Activity does not open Term capture.");
        activityOpened.current = true;
      }

      const saved = baseline
        ? await update({
            id: baseline._id,
            ...(text !== baseline.term && { term: text }),
            ...(meanings !== baseline.meanings && { meanings: cleanMeanings }),
            ...(notes !== (baseline.notes ?? "") && { notes }),
            ...(level !== baseline.status && { status: level }),
          })
        : await create({ learningProfileId, term: text, meanings: cleanMeanings, notes, labels: cleanLabels, status: level, learningActivityId: activityId });

      if (!saved) throw new Error("Term was not saved");
      if (mounted.current) {
        if (baseline) {
          setTerm(undefined);
          setMeanings(undefined);
          setNotes(undefined);
          setLevel(undefined);
          setNotice("Saved!");
        }
        play("interaction.confirm");
        onSave?.(saved);
      }
      return mounted.current;
    } catch (cause) {
      fail(cause instanceof ConvexError && typeof cause.data === "string"
        ? cause.data : "Couldn’t save this. Check your connection and try again.");
      return false;
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  async function toggleFavorite() {
    if (!baseline || inFlight.current) return;
    inFlight.current = true;
    const next = !favorite;
    setFavoriteOverride(next);
    setBusy("favorite");
    setError("");
    try {
      await update({ id: baseline._id, favorite: next });
      play("interaction.toggle");
      setNotice(next ? "Added to favorites" : "Removed from favorites");
    } catch {
      fail("Failed to update favorite status.");
    } finally {
      setFavoriteOverride(undefined);
      inFlight.current = false;
      setBusy(null);
    }
  }

  async function talk() {
    if (!baseline || inFlight.current || (dirty && !(await save()))) return;
    openCoachSurface(learningProfileId, {
      surface: { kind: "term", termId: baseline._id },
      contextLabel: term.trim(),
      prompts: TERM_COACH_PROMPTS,
      placeholder: "Ask about this word…",
    });
  }

  const favoriteLabel = favorite ? "Remove from favorites" : "Add to favorites";
  const examples = meanings.flatMap(meaning => meaning.examples);
  const catalogExamples = initial?.catalogExamples?.filter(example => !examples.some(
    saved => saved.text === example.contextPhrase && saved.translation === example.contextTranslation,
  ));
  const submitOnEnter = !initial && Platform.OS === "web" ? () => { void save(); } : undefined;
  const form = (
    <View style={styles.form}>
      <View style={styles.group}>
        <Label style={initial ? styles.fieldLabel : styles.label}>Word or phrase</Label>
        <View style={styles.row}>
          {initial && FEATURES.TTS_ENABLED && language && (
            <PronunciationButton key={term} text={term}
              language={language} label="Play pronunciation" circle disabled={busySaving} />
          )}
          <TextInput accessibilityLabel="Word or phrase" accessibilityLanguage={language} {...Platform.OS === "web" && { lang: language }}
            autoFocus={open === true} autoCapitalize="none" autoCorrect={false} maxLength={300} editable={!busy} value={term}
            placeholder={initial ? undefined : `e.g. ${language ? EXAMPLES[language] : "a word or phrase"}`}
            placeholderTextColor={p.muted} onSubmitEditing={submitOnEnter} onChangeText={text => {
              setTerm(text === baseline?.term ? undefined : text);
              setShowSuggestions(false);
            }} style={[styles.input, { color: p.text, borderColor: p.input, backgroundColor: p.card }]} />
          {initial ? (
            <TermIconAction icon={Star} label={favoriteLabel} onPress={() => void toggleFavorite()}
              selected={favorite} disabled={!!busy} color={favorite ? p.warning : p.muted} />
          ) : (
            <TermIconAction icon={Wand2} label="Suggest meanings" disabled={!!busy || !term.trim()}
              onPress={() => void suggest()} background={p.card} />
          )}
        </View>
      </View>

      <View style={styles.group}>
        {initial && <View style={[styles.row, styles.split]}>
          <Label style={styles.fieldLabel}>Meanings</Label>
          <Pressable accessibilityRole="button" disabled={!!busy || !term.trim()} onPress={() => void suggest()}
            style={({ pressed }) => [styles.suggestButton, { borderColor: p.border, backgroundColor: pressed ? p.mutedSurface : p.card,
              opacity: busy || !term.trim() ? 0.55 : 1 }]}>
            {busy === "suggest" ? <ActivityIndicator size="small" color={p.accent} /> : <Wand2 size={16} color={p.text} />}
            <Label style={styles.label}>Suggest more</Label>
          </Pressable>
        </View>}
        {showSuggestions && <MeaningSuggestions suggestions={suggestions} selected={selected} loading={busy === "suggest"}
          onChange={setSelected} onClose={() => { setShowSuggestions(false); setSelected([]); }}
          onApply={() => {
            setMeanings([...meanings, ...selected.map(index => suggestions[index])]);
            setSelected([]);
            setShowSuggestions(false);
          }} />}
        {(initial || meanings.length > 0 || !showSuggestions) && <>
          {!initial && <Label style={styles.label}>Meanings</Label>}
          <TermMeanings meanings={meanings} onChange={setMeanings} language={language} disabled={!!busy} compact={!initial} onSubmitEditing={submitOnEnter} />
        </>}
        {!initial && !meanings.length && !showSuggestions && (
          <Label variant="caption">Tap the wand for suggestions, or add your own. If you leave this empty, L2 adds a translation.</Label>
        )}
      </View>

      {!!catalogExamples?.length && (
        <Card style={styles.group}>
          <Label style={styles.label}>Everyday 1000 examples</Label>
          {catalogExamples.map((example, index) => (
            <View key={index} style={styles.row}>
              <View style={styles.grow}>
                <Label>{example.contextPhrase}</Label>
                {!!example.contextTranslation && <Label variant="muted">{example.contextTranslation}</Label>}
              </View>
              {FEATURES.TTS_ENABLED && language && <PronunciationButton circle text={example.contextPhrase} language={language}
                label={`Hear “${example.contextPhrase}”`} />}
            </View>
          ))}
        </Card>
      )}
      {!initial && <View style={styles.group}>
        <Field label="Labels" placeholder="gym, restaurant" value={labels} onChangeText={setLabels} editable={!busy} onSubmitEditing={submitOnEnter} />
        <Label variant="caption">Comma-separated. A phrase can belong to more than one place.</Label>
      </View>}
      {initial ? <View style={styles.group}>
        <Label style={styles.fieldLabel}>Notes</Label>
        <TextInput accessibilityLabel="Notes" value={notes} onChangeText={value => setNotes(value === (baseline?.notes ?? "") ? undefined : value)} editable={!busy} multiline
          style={[styles.input, styles.notes, { color: p.text, backgroundColor: p.background, borderColor: p.input }]} />
      </View> : <Field label="Notes (optional)" placeholder="Grammar, usage notes…" value={notes}
        onChangeText={setNotes} editable={!busy} multiline />}
      <LevelSlider value={level} onChange={value => setLevel(value === baseline?.status ? undefined : value)} reviewCount={initial?.reviewCount} disabled={!!busy} />
      {!!error && <View accessibilityRole="alert"><Label color={p.danger}>{error}</Label></View>}
      {!!notice && !error && <View accessibilityLiveRegion="polite" role="status"><Label color={p.success}>{notice}</Label></View>}
      <Button label={busy === "save" ? "Saving…" : initial ? "Save" : "Add to Library"}
        disabled={!!busy || !term.trim()} style={initial && styles.detailButton} onPress={() => void save()} />
    </View>
  );

  if (open !== undefined) {
    return (
      <Sheet open={open} onClose={onCancel} title="Add a word or phrase" variant="dialog" maxWidth={512} dismissible={!busySaving}>
        {form}
      </Sheet>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: p.background }]}>
      <ScrollView style={styles.screen} accessibilityElementsHidden={pendingDelete}
        importantForAccessibility={pendingDelete ? "no-hide-descendants" : "auto"} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"} contentInsetAdjustmentBehavior="automatic">
        <View style={styles.lane}>
          <View style={[styles.row, styles.split]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={busySaving} onPress={onCancel} style={styles.back}>
              <ArrowLeft size={16} color={p.text} /><Label style={styles.label}>{initial ? "Cancel" : "Back"}</Label>
            </Pressable>
            {initial && <View style={styles.row}>
              {hasTalk && (
                <Button label={dirty ? "Save & talk with L2" : "Talk with L2"} variant="secondary" icon={MessageCircle}
                  style={styles.detailButton} onPress={() => void talk()} disabled={!!busy} />
              )}
              <TermIconAction icon={Trash2} label={initial.catalogTrack === "everyday_1000" ? "Remove from Library" : "Delete"}
                color={p.danger} disabled={!!busy} onPress={() => setPendingDelete(true)} />
            </View>}
          </View>
          {!initial && <Label variant="title">Add a word or phrase</Label>}
          {form}
        </View>
      </ScrollView>
      {hasCoach && !pendingDelete && (
        <TermCompanion label="Ask L2 about this word" expression="thinking" lower disabled={!!busy} onPress={() => void talk()} />
      )}
      {initial && <TermDeleteSheet term={initial} open={pendingDelete} onClose={() => setPendingDelete(false)} onRemoved={() => onRemoved?.()} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  lane: { alignSelf: "center", width: "100%", maxWidth: uiLayout.collectionWidth,
    paddingHorizontal: uiLayout.mobileGutter, paddingTop: 16, paddingBottom: 96, gap: 24 },
  form: { gap: 24 },
  group: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  split: { justifyContent: "space-between" },
  grow: { flex: 1, minWidth: 0 },
  label: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  fieldLabel: { fontFamily: "Inter-Medium", fontSize: 14, lineHeight: 16 },
  back: { minHeight: 36, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 16 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, minHeight: 36, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 8, fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20, boxShadow: "0 1px 2px #00000012" },
  notes: { flex: 0, minHeight: 64, paddingVertical: 8, textAlignVertical: "top" },
  detailButton: { minHeight: 36, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  suggestButton: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12,
    boxShadow: "0 1px 2px #00000012" },
});
