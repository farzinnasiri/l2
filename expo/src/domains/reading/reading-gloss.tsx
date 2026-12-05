import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Bookmark, Check, MessageCircle, Search } from "lucide-react-native";
import { useAction, useMutation } from "convex/react";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import type { LanguageCode } from "@shared/learning-profile/languages";
import type { ContextAwareMeaning } from "@backend/domains/reading/model";
import { FEATURES } from "@backend/platform/features";
import { Button, Card, Label, useColors } from "@/components/ui";
import { Sheet, type SheetAnchor } from "@/components/sheet";
import { PronunciationButton } from "@/domains/vocabulary/pronunciation-button";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { useL2 } from "@/shell/l2-provider";
import { readingSelection } from "./reader-model";

export type ReadingWord = {
  sentence: string;
  wordIndex: number;
  length?: number;
  exact?: { text: string; context: string };
  anchor?: SheetAnchor;
};

export function ReadingGloss({ word, open, learningProfileId, language: pronunciationLanguage, readingLabSessionId, onDiscuss, onResize, onClose, onClosed }: {
  word: ReadingWord;
  open: boolean;
  learningProfileId: Id<"learningProfiles">;
  language?: LanguageCode;
  readingLabSessionId?: Id<"readingLabPieces">;
  onDiscuss?: (selection: { text: string; context: string }) => void;
  onResize?: (length: number) => void;
  onClose: () => void;
  onClosed?: () => void;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const { profile } = useL2();
  const lookup = useAction(api.platform.ai.interface.getTermMeaning);
  const quickGloss = useAction(api.domains.reading.gloss_actions_interface.getQuickGloss);
  const addTerm = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const saveLabTerm = useMutation(api.domains.reading.gloss_interface.saveTerm);
  const [expanded, setExpanded] = useState(false);
  const [meaning, setMeaning] = useState<ContextAwareMeaning | null>(null);
  const [working, setWorking] = useState<"lookup" | "save" | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const length = word.length ?? 1;
  const range = readingSelection(word.sentence, word.wordIndex, length);
  const selection = word.exact ?? range;
  const language = profile?.learningLanguage ?? "it";

  useEffect(() => () => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
  }, []);

  function resize(next: number) {
    onResize?.(next);
    setExpanded(false);
    setMeaning(null);
    setSaved(false);
    setError("");
  }

  async function run(mode: "lookup" | "save") {
    if (pending.current || saved) return;
    pending.current = true;
    setWorking(mode);
    setError("");
    if (mode === "lookup") setExpanded(true);
    else setSaved(true);
    try {
      const gloss = meaning ?? (readingLabSessionId
        ? await quickGloss({ readingLabSessionId, selectedText: selection.text, contextSentence: selection.context })
        : await lookup({ term: selection.text, contextSentence: selection.context }));
      setMeaning(gloss);
      if (mode === "save") {
        if (!gloss.examples.length) throw new Error("No examples returned");
        const meaning = { translation: gloss.translation, grammaticalContext: gloss.grammaticalContext, examples: gloss.examples };
        if (readingLabSessionId) {
          await saveLabTerm({ readingLabSessionId, selectedText: selection.text, contextSentence: selection.context, term: gloss.term, meaning });
        } else {
          await addTerm({ learningProfileId, term: gloss.term, meaning });
        }
        play("interaction.confirm");
        savedTimer.current = setTimeout(onClose, 450);
      }
    } catch {
      play("notification.error");
      setSaved(false);
      setError(mode === "save" ? "Term wasn’t saved. Try again." : "Could not explain this selection. Try again.");
    } finally {
      pending.current = false;
      setWorking(null);
    }
  }

  const headingTerm = (expanded && meaning?.term) || selection.text;
  const example = meaning?.examples[0];
  const resizeDisabled = !!working || saved;
  return (
    <Sheet open={open} title={selection.text} onClose={onClose} onClosed={onClosed} closeLabel="Close reading selection"
      variant="adaptive" anchor={word.anchor} compact={!expanded && !onResize && !error}
      anchorWidth={expanded ? 390 : onDiscuss ? 430 : 315} sound={false} dismissible={working !== "save"}
      heading={<View style={styles.heading}>
        <Label variant="heading" style={styles.headingTitle}>{headingTerm}</Label>
        {expanded && open && FEATURES.TTS_ENABLED && (
          <PronunciationButton key={headingTerm} text={headingTerm} language={pronunciationLanguage ?? language} label={`Listen to ${headingTerm}`} compact />
        )}
      </View>}>
      {!expanded && (
        <>
          <View style={styles.actions}>
            <GlossAction label="Explain" Icon={Search} disabled={!!working || saved} onPress={() => void run("lookup")} />
            {open && FEATURES.TTS_ENABLED && <View style={styles.action}>
              <PronunciationButton key={selection.text} text={selection.text} language={pronunciationLanguage ?? language} label="Listen" />
            </View>}
            <GlossAction label={saved ? "Saved" : "Save"} Icon={saved ? Check : Bookmark} disabled={!!working || saved} onPress={() => void run("save")} />
            {onDiscuss && <GlossAction label="Ask L2" Icon={MessageCircle} disabled={!!working}
              onPress={() => onDiscuss({ text: selection.text, context: selection.context })} />}
          </View>
          {onResize && (length > 1 || length < range.maxLength) && (
            <View style={styles.resize}>
              {length > 1 && <Button label="Shorten" variant="ghost" disabled={resizeDisabled} onPress={() => resize(length - 1)} />}
              {length < range.maxLength && <Button label="Include next word" variant="ghost" disabled={resizeDisabled} onPress={() => resize(length + 1)} />}
            </View>
          )}
        </>
      )}
      {expanded && working === "lookup" && <Label variant="muted">Explaining selection…</Label>}
      {expanded && meaning && (
        <>
          <Label variant="title" style={styles.translation}>{meaning.translation}</Label>
          {!!meaning.grammaticalContext && <Label variant="muted">{meaning.grammaticalContext}</Label>}
          <Card variant="quiet">
            <Label variant="muted" style={styles.quote}>“{example?.text ?? selection.context}”</Label>
            {!!example?.translation && <Label variant="caption">→ {example.translation}</Label>}
          </Card>
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button label={saved ? "Saved" : "Save"} disabled={!!working || saved} onPress={() => void run("save")} />
            </View>
            {onDiscuss && <Button label="Ask L2 more" variant="secondary" disabled={!!working}
              onPress={() => onDiscuss({ text: selection.text, context: selection.context })} />}
          </View>
        </>
      )}
      {!!error && <View accessibilityLiveRegion="polite">
        <Label color={colors.danger}>{error}</Label>
        {expanded && !meaning && <Button label="Try again" variant="secondary" onPress={() => void run("lookup")} />}
      </View>}
    </Sheet>
  );
}

function GlossAction({ label, Icon, onPress, disabled }: {
  label: string; Icon: typeof Bookmark; onPress: () => void; disabled: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, styles.actionTarget, pressed && { backgroundColor: colors.mutedSurface }, disabled && { opacity: 0.65 }]}>
      <Icon size={16} color={colors.accent} />
      <Label style={styles.actionLabel}>{label}</Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center" },
  headingTitle: { flex: 1 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 },
  action: { flexGrow: 1 },
  actionTarget: { minHeight: 44, borderRadius: 22, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 6, paddingHorizontal: 6 },
  actionLabel: { fontSize: 14, fontFamily: "Inter-SemiBold" },
  resize: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end" },
  translation: { fontSize: 24, lineHeight: 31 },
  quote: { fontStyle: "italic" },
});
