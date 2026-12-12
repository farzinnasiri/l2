import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { ChevronsUpDown } from "lucide-react-native";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@backend/_generated/api";
import { ActionMenu } from "@/components/action-menu";
import { Segmented } from "@/components/segmented";
import { Button, Label, useColors } from "@/components/ui";
import { radius, space, type } from "@/theme/tokens";
import { PRACTICE_MODES, type PracticeMode, type PracticeScope } from "./config";

type Preferences = FunctionReturnType<typeof api.domains.practice.interface.preferences>;
export type PracticeChoices = Preferences & { mode: PracticeMode; scope: PracticeScope };

const sources = [
  { id: PRACTICE_MODES.SMART, title: "Smart", detail: "A mix of new words and words due for review." },
  { id: PRACTICE_MODES.NEWEST, title: "Newest", detail: "The latest additions to your Library." },
  { id: PRACTICE_MODES.HARDEST, title: "Hardest", detail: "Words you’ve had trouble recalling." },
  { id: PRACTICE_MODES.RANDOM, title: "Random", detail: "A shuffle of words from your Library." },
  { id: "everyday_1000", title: "Everyday 1000", detail: "Words you’ve unlocked on your Journey." },
] as const;
const levels = [
  { value: "gentle", label: "Gentle", detail: "Recognise new words and type familiar ones. No listening or word order tasks." },
  { value: "balanced", label: "Balanced", detail: "A mix of recognition and recall as words become familiar." },
  { value: "stretch", label: "Stretch", detail: "Start typing words from memory sooner." },
] as const;
const lengths = [
  { label: "5", value: "5" },
  { label: "10", value: "10" },
  { label: "15", value: "15" },
] as const;

export function PracticeSetup({ initial, everydayEnabled, termCount, activity, resume, onStart, children }: {
  initial: PracticeChoices;
  everydayEnabled: boolean;
  termCount: number;
  activity: boolean;
  resume?: () => void;
  onStart: (options: PracticeChoices) => void;
  children?: ReactNode;
}) {
  const colors = useColors();
  const [selected, setSelected] = useState(initial.scope === "everyday_1000" ? initial.scope : initial.mode);
  const [sessionSize, setSize] = useState(initial.sessionSize);
  const [difficulty, setDifficulty] = useState(initial.difficulty);
  const available = sources.filter(item => everydayEnabled || item.id !== "everyday_1000");
  const source = available.find(item => item.id === selected) ?? sources[0];
  const size = termCount ? Math.min(termCount, sessionSize) : sessionSize;
  const startLabel = termCount ? `Practice ${size} ${size === 1 ? "word" : "words"}` : "Start practice";
  const title = activity ? "Today’s word review" : termCount === 1 ? "Review this word"
    : termCount ? "Review saved words" : "Review your words";
  return <>
    <ScrollView style={styles.fill} contentContainerStyle={styles.scroll}>
      <View style={styles.panel}>
        <Label variant="title">{title}</Label>
        {!termCount && !activity && <View style={styles.group}>
          <ActionMenu title="Which words?" label={`Choose words, ${source.title}`}
            items={available.map(({ id, title }) => ({ id, title, checked: source.id === id }))}
            onSelect={id => setSelected(available.find(item => item.id === id)?.id ?? source.id)}>
            <View style={[styles.source, { backgroundColor: colors.mutedSurface }]}>
              <Label style={type.label}>Words</Label>
              <Label style={styles.value}>{source.title}</Label>
              <ChevronsUpDown size={16} color={colors.muted} />
            </View>
          </ActionMenu>
          <Label variant="muted">{source.detail}</Label>
        </View>}
        {(!termCount || termCount > 5) && <View style={styles.group}>
          <Label style={type.label}>Session length</Label>
          <Segmented label="Maximum words" value={String(sessionSize)} options={lengths}
            onChange={value => setSize(value === "5" ? 5 : value === "10" ? 10 : 15)} />
          <Label variant="muted">Up to {size} words · {size * 2} tasks</Label>
        </View>}
        <View style={styles.group}>
          <Label style={type.label}>Challenge</Label>
          <Segmented label="Challenge" options={levels} value={difficulty} onChange={setDifficulty} />
          <Label variant="muted">{levels.find(item => item.value === difficulty)?.detail}</Label>
        </View>
        {children}
      </View>
    </ScrollView>
    <View style={styles.footer}>
      {resume && <Button label="Resume practice" onPress={resume} />}
      <Button label={resume ? "Start a new session" : startLabel} variant={resume ? "secondary" : "primary"}
        sound="navigation.forward" onPress={() => onStart({
          sessionSize, difficulty,
          scope: source.id === "everyday_1000" ? source.id : "all",
          mode: source.id === "everyday_1000" ? PRACTICE_MODES.SMART : source.id,
        })} />
    </View>
  </>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingVertical: space.xl },
  panel: { alignSelf: "center", width: "100%", maxWidth: 480, paddingHorizontal: space.xl, gap: space.xl },
  group: { gap: space.sm },
  source: { flexDirection: "row", alignItems: "center", minHeight: 48, borderRadius: radius.md, gap: space.sm, paddingHorizontal: space.md },
  value: { flex: 1, textAlign: "right" },
  footer: { gap: space.sm, width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: space.xl, paddingVertical: space.lg },
});
