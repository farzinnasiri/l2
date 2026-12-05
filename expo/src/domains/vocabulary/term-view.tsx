import { useMutation } from "convex/react";
import { useRouter } from "expo-router";
import { ChevronLeft, Ellipsis, MessageCircle, Pencil, Star } from "lucide-react-native";
import { useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "@backend/_generated/api";
import type { Doc, Id } from "@backend/_generated/dataModel";
import { FEATURES } from "@backend/platform/features";
import { ActionMenu } from "@/components/action-menu";
import { Button, Card, HeaderButton, Label, useColors } from "@/components/ui";
import { openCoachSurface } from "@/domains/coaching/surface-handoff";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { uiLayout } from "@/theme/layout";
import { radius, space, type } from "@/theme/tokens";
import { LevelProgressRing, TERM_STATUSES, formatReviewCount } from "./level-progress-ring";
import { PronunciationButton } from "./pronunciation-button";
import { TermCompanion, TermDeleteSheet } from "./term-actions";
import { TERM_COACH_PROMPTS } from "./vocabulary-controls";

/**
 * A saved word or phrase, to read and hear first. Editing is one tap away
 * and deleting sits in the menu, so the page is about the language.
 */
export function TermView({ term, learningProfileId, onBack, onEdit, onRemoved }: {
  term: Doc<"terms">;
  learningProfileId: Id<"learningProfiles">;
  onBack: () => void;
  onEdit: () => void;
  onRemoved: () => void;
}) {
  const p = useColors();
  const router = useRouter();
  const play = useInteractionSound();
  const update = useMutation(api.domains.vocabulary.interface.update);
  const [favorite, setFavorite] = useState<boolean>();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const writing = useRef(false);
  const isFavorite = favorite ?? !!term.favorite;
  const language = term.language;
  const hasCoach = FEATURES.OMNIPRESENT_COACH_AI_ENABLED;
  const lang = Platform.OS === "web" ? { lang: language } : {};
  const savedExamples = term.meanings.flatMap(meaning => meaning.examples);
  const catalogExamples = term.catalogExamples?.filter(example => !savedExamples.some(
    saved => saved.text === example.contextPhrase && saved.translation === example.contextTranslation,
  )) ?? [];
  const removeLabel = term.catalogTrack === "everyday_1000" ? "Remove from Library" : "Delete";

  async function toggleFavorite() {
    if (writing.current) return;
    writing.current = true;
    const next = !isFavorite;
    setFavorite(next);
    setError("");
    try {
      await update({ id: term._id, favorite: next });
      play("interaction.toggle");
    } catch {
      setError("Couldn’t update favorites. Try again.");
      play("notification.error");
    } finally {
      setFavorite(undefined);
      writing.current = false;
    }
  }

  function talk() {
    openCoachSurface(learningProfileId, {
      surface: { kind: "term", termId: term._id },
      contextLabel: term.term,
      prompts: TERM_COACH_PROMPTS,
      placeholder: "Ask about this word…",
    });
  }

  return <View style={[styles.screen, { backgroundColor: p.background }]}>
    <View style={styles.bar}>
      <HeaderButton icon={ChevronLeft} label="Back" onPress={onBack} />
      <View style={styles.barEnd}>
        <HeaderButton icon={Pencil} label="Edit" onPress={onEdit} />
        <ActionMenu label="More" items={[{ id: "delete", title: removeLabel, sf: "trash", destructive: true }]}
          onSelect={() => setDeleting(true)}>
          <View style={[styles.round, { borderColor: p.border, backgroundColor: p.card }]}><Ellipsis size={20} color={p.text} /></View>
        </ActionMenu>
      </View>
    </View>
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}
      accessibilityElementsHidden={deleting} importantForAccessibility={deleting ? "no-hide-descendants" : "auto"}>
      <View style={styles.lane}>
        <View style={styles.hero}>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" accessibilityLanguage={language} {...lang}
              style={[styles.title, { color: p.text }]}>{term.term}</Text>
            {FEATURES.TTS_ENABLED && <PronunciationButton text={term.term} language={language} label={`Hear ${term.term}`} circle />}
          </View>
          <View style={styles.statusRow}>
            <LevelProgressRing status={term.status} reviewCount={term.reviewCount} />
            <Label variant="muted" style={styles.fill}>{TERM_STATUSES[term.status]} · {formatReviewCount(term.reviewCount)}</Label>
            <HeaderButton icon={Star} label={isFavorite ? "Remove from favorites" : "Add to favorites"}
              accented={isFavorite} onPress={() => void toggleFavorite()} />
          </View>
          {!!error && <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label>}
        </View>

        {term.meanings.map((meaning, index) => <View key={index} style={styles.meaning}>
          <View style={styles.meaningHead}>
            <Label variant="heading">{meaning.translation}</Label>
            {!!meaning.grammaticalContext && <Label variant="caption">{meaning.grammaticalContext}</Label>}
          </View>
          {meaning.examples.map((example, exampleIndex) => <Example key={exampleIndex} text={example.text}
            translation={example.translation} language={language} />)}
        </View>)}

        {catalogExamples.length > 0 && <View style={styles.meaning}>
          <Label variant="caption" style={styles.strong}>From Everyday 1000</Label>
          {catalogExamples.map((example, index) => <Example key={index} text={example.contextPhrase}
            translation={example.contextTranslation} language={language} />)}
        </View>}

        {!!term.labels?.length && <View style={styles.labels}>
          {term.labels.map(label => <Text key={label} style={[styles.tag, { color: p.muted, backgroundColor: p.mutedSurface }]}>{label}</Text>)}
        </View>}

        {!!term.notes?.trim() && <Card variant="quiet" style={styles.notes}>
          <Label variant="caption" style={styles.strong}>Notes</Label>
          <Label>{term.notes}</Label>
        </Card>}

        <View style={styles.actions}>
          {hasCoach && <Button label="Talk with L2 about it" icon={MessageCircle} variant="secondary" onPress={talk} />}
          <Button label="Practice this word" variant="ghost"
            onPress={() => router.push({ pathname: "/practice", params: { terms: term._id } })} />
        </View>
      </View>
    </ScrollView>
    {hasCoach && !deleting && <TermCompanion label="Ask L2 about this word" expression="thinking" lower onPress={talk} />}
    <TermDeleteSheet term={term} open={deleting} onClose={() => setDeleting(false)} onRemoved={onRemoved} />
  </View>;
}

function Example({ text, translation, language }: { text: string; translation?: string; language: Doc<"terms">["language"] }) {
  const p = useColors();
  return <View style={[styles.example, { borderLeftColor: p.accent + "55" }]}>
    <View style={styles.fill}>
      <Text accessibilityLanguage={language} {...(Platform.OS === "web" ? { lang: language } : {})}
        style={[type.body, { color: p.text }]}>{text}</Text>
      {!!translation && <Label variant="muted">{translation}</Label>}
    </View>
    {FEATURES.TTS_ENABLED && <PronunciationButton text={text} language={language} label={`Hear “${text}”`} circle />}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // The buttons sit on the content's lane, like a tab header, not at the window's edges.
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", maxWidth: uiLayout.collectionWidth,
    alignSelf: "center", paddingHorizontal: uiLayout.mobileGutter, paddingVertical: space.sm },
  barEnd: { flexDirection: "row", gap: space.sm },
  round: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: uiLayout.mobileGutter, paddingBottom: 120 },
  lane: { width: "100%", maxWidth: uiLayout.collectionWidth - 2 * uiLayout.mobileGutter, alignSelf: "center", gap: space.xl },
  hero: { gap: space.md, paddingTop: space.sm },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  title: { ...type.display, flexShrink: 1 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  fill: { flex: 1, minWidth: 0 },
  strong: { fontFamily: "Inter-SemiBold" },
  meaning: { gap: space.md },
  meaningHead: { gap: 2 },
  example: { flexDirection: "row", alignItems: "center", gap: space.md, borderLeftWidth: 3, paddingLeft: space.md },
  labels: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tag: { fontFamily: "Inter-SemiBold", fontSize: 12, lineHeight: 16, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: radius.pill, overflow: "hidden" },
  notes: { gap: space.xs },
  actions: { gap: space.sm },
});
