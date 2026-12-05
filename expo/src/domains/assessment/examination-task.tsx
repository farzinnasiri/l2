import { useRef, useState, type ComponentProps, type ComponentRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { Label, useColors } from "@/components/ui";
import { LanguageCharacterKeyboard } from "@/components/language-character-keyboard";
import type { ExamResponse, PublicExamTask } from "@backend/domains/assessment/model";
import { ExaminationListening, ExaminationRecording } from "./examination-audio";
import { questionCount } from "./examination-model";

const italianLanguage = { accessibilityLanguage: "it", ...(Platform.OS === "web" && { lang: "it" }) };

export function ExaminationTask({ task, questionIndex, response, onChange, loadAudio, onAudioBusy, locked, navigationBusy }: {
  task: PublicExamTask;
  questionIndex: number;
  response: ExamResponse;
  onChange: (response: ExamResponse) => void;
  loadAudio: (taskId: string) => Promise<string>;
  onAudioBusy: (busy: boolean) => void;
  locked: boolean;
  navigationBusy: boolean;
}) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const wide = width >= 1024;
  const compact = width < 640;
  const question = task.kind === "comprehension" ? task.questions[questionIndex] : null;
  const options = question?.options ?? (task.kind === "choice" ? task.options : []);
  const prompt = question?.prompt ?? ("prompt" in task ? task.prompt : "");
  const passage = task.kind === "comprehension" && task.section === "reading" ? task.passage : undefined;
  const optionRefs = useRef<(ComponentRef<typeof Pressable> | null)[]>([]);

  function choose(index: number) {
    const selected = Array.from({ length: questionCount(task) }, (_, index) => response.choices[index] ?? -1);
    selected[questionIndex] = index;
    onChange({ ...response, choices: selected });
  }

  function moveSelection(event: Parameters<NonNullable<ComponentProps<typeof Pressable>["onKeyDown"]>>[0], index: number) {
    if (locked) return;
    const direction = event.nativeEvent.key === "ArrowRight" || event.nativeEvent.key === "ArrowDown" ? 1
      : event.nativeEvent.key === "ArrowLeft" || event.nativeEvent.key === "ArrowUp" ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    const next = (index + direction + options.length) % options.length;
    choose(next);
    optionRefs.current[next]?.focus();
  }

  const selectedIndex = response.choices[questionIndex] ?? -1;
  const choices = options.length > 0 && (
    <View accessibilityRole="radiogroup" accessibilityLabel={prompt} style={styles.choices}>
      <Label {...italianLanguage} style={styles.prompt}>{prompt}</Label>
      {options.map((option, index) => {
        const selected = selectedIndex === index;
        return (
          <Pressable key={index} ref={(node) => { optionRefs.current[index] = node; }}
            onKeyDown={(event) => moveSelection(event, index)}
            tabIndex={locked || (selectedIndex < 0 ? index !== 0 : !selected) ? -1 : 0}
            accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: locked }}
            disabled={locked} onPress={() => choose(index)}
            style={(state) => [styles.choice, {
              borderColor: selected ? colors.accent : colors.border,
              backgroundColor: selected ? colors.accent + "0d" : state.pressed || ('hovered' in state && state.hovered)
                ? colors.accent + "08" : colors.background,
            }]}>
            <View style={{
              width: 16, height: 16, borderRadius: 8, borderWidth: selected ? 5 : 1,
              borderColor: selected ? colors.accent : colors.muted,
            }} />
            <Label {...italianLanguage} style={{ flex: 1, fontSize: 14 }}>{option}</Label>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.task, task.kind !== "comprehension" && styles.narrow]}>
      <View style={{ gap: 8 }}>
        <Label variant="heading" style={[styles.title, compact && styles.compactTitle]}>{task.title}</Label>
        {(task.kind === "choice" || task.kind === "gap") && <Label variant="muted" style={styles.instruction}>{task.instruction}</Label>}
      </View>
      {task.section === "listening" && (
        <ExaminationListening taskId={task.id} plays={response.playbackCount ?? 0}
          loadAudio={loadAudio} onBusyChange={onAudioBusy} disabled={navigationBusy} />
      )}
      {passage ? (
        <View style={[styles.passageGroup, wide && styles.passageGroupWide]}>
          <ScrollView style={[styles.passage, { flex: wide ? 1 : undefined, backgroundColor: colors.accent + "08",
            maxHeight: wide ? Math.max(180, height - 304) : Math.max(120, Math.round(height * .34)) }]}
            contentContainerStyle={wide ? styles.passageWidePadding : styles.passagePadding}
            nestedScrollEnabled tabIndex={0} accessibilityLabel="Reading passage">
            <Label {...italianLanguage} style={{ lineHeight: 28 }}>{passage}</Label>
          </ScrollView>
          <View style={{ flex: wide ? 1 : undefined, minWidth: 0 }}>{choices}</View>
        </View>
      ) : task.kind === "comprehension" ? <View style={styles.narrow}>{choices}</View> : choices}
      {task.kind === "gap" && (
        <View style={styles.gapTask}>
          <Label {...italianLanguage} style={styles.gapPrompt}>{prompt}</Label>
          <Label variant="muted" style={styles.gapLabel}><Label style={styles.gapLabel}>Word bank: </Label>
            <Label {...italianLanguage} variant="muted" style={styles.gapOptions}>{task.options.join(" · ")}</Label>
          </Label>
          <Label style={styles.gapLabel}>Type the missing word</Label>
          <TextInput accessibilityLabel="Type the missing word" {...italianLanguage} value={response.text} autoCorrect={false} spellCheck={false}
            autoCapitalize="none" autoComplete="off" maxLength={300} editable={!locked}
            onChangeText={(text) => onChange({ ...response, text })}
            style={[styles.gapInput, { color: colors.text, borderColor: colors.border }]} />
        </View>
      )}
      {task.kind === "production" && (
        <>
          <Label {...italianLanguage} style={{ lineHeight: 28 }}>{prompt}</Label>
          {task.section === "speaking" ? (
            <ExaminationRecording response={response} onChange={onChange} onBusyChange={onAudioBusy} disabled={navigationBusy} />
          ) : (
            <WritingAnswer response={response} minWords={task.minWords} maxWords={task.maxWords} locked={locked} onChange={onChange} />
          )}
        </>
      )}
    </View>
  );
}

function WritingAnswer({ response, minWords, maxWords, locked, onChange }: {
  response: ExamResponse;
  minWords: number;
  maxWords: number;
  locked: boolean;
  onChange: (response: ExamResponse) => void;
}) {
  const colors = useColors();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const selection = useRef({ start: response.text.length, end: response.text.length });
  const [cursor, setCursor] = useState<{ start: number; end: number }>();
  const words = response.text.trim().split(/\s+/u).filter(Boolean).length;

  function insert(character: string) {
    const start = Math.min(response.text.length, selection.current.start);
    const end = Math.min(response.text.length, selection.current.end);
    if (response.text.length - (end - start) + character.length > 6000) return;
    onChange({ ...response, text: response.text.slice(0, start) + character + response.text.slice(end) });
    selection.current = { start: start + character.length, end: start + character.length };
    setCursor(selection.current);
    input.current?.focus();
  }

  return (
    <View style={{ gap: 8 }}>
      <TextInput ref={input} accessibilityLabel="Your response in Italian" {...italianLanguage}
        value={response.text} multiline autoCorrect={false} spellCheck={false} autoComplete="off"
        maxLength={6000} editable={!locked} selection={cursor}
        onSelectionChange={({ nativeEvent }) => {
          selection.current = nativeEvent.selection;
          if (cursor && cursor.start === selection.current.start && cursor.end === selection.current.end) setCursor(undefined);
        }}
        onChangeText={(text) => { setCursor(undefined); onChange({ ...response, text }); }}
        style={[styles.writingInput, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]} />
      <View style={styles.wordCount}>
        <Label variant="caption" style={styles.writingCount}>{words} {words === 1 ? "word" : "words"}</Label>
        <Label variant="caption" style={styles.writingCount}>{minWords}–{maxWords} words suggested</Label>
      </View>
      <View style={styles.answerKeyboard}>
        <LanguageCharacterKeyboard language="it" disabled={locked} onInsert={insert} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  task: { gap: 20 },
  narrow: { width: "100%", maxWidth: 576, alignSelf: "center" },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -.6 },
  compactTitle: { fontSize: 20, lineHeight: 28, letterSpacing: -.5 },
  instruction: { lineHeight: 24 },
  gapTask: { gap: 16 },
  gapPrompt: { fontSize: 20, lineHeight: 32 },
  gapLabel: { fontFamily: "Inter-Medium", fontSize: 14, lineHeight: 20 },
  gapOptions: { fontSize: 14, lineHeight: 20 },
  gapInput: { minHeight: 44, borderWidth: 1, borderRadius: 8, fontFamily: "Inter-Regular", fontSize: 16,
    paddingHorizontal: 12, paddingVertical: 8, boxShadow: "0 1px 2px #0000000d" },
  choices: { gap: 8 },
  prompt: { fontFamily: "Inter-Medium", lineHeight: 24, marginBottom: 4 },
  passageGroup: { gap: 24 },
  passageGroupWide: { flexDirection: "row", alignItems: "flex-start", gap: 32 },
  passage: { borderRadius: 12 },
  passagePadding: { padding: 16 },
  passageWidePadding: { padding: 20 },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44,
    borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  writingInput: { minHeight: 144, borderRadius: 8, borderWidth: 1, padding: 12, textAlignVertical: "top", boxShadow: "0 1px 2px #0000000d",
    fontFamily: "Inter-Regular", fontSize: 16, lineHeight: 27 },
  answerKeyboard: { alignSelf: "flex-start" },
  wordCount: { flexDirection: "row", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  writingCount: { fontSize: 12, lineHeight: 16 },
});
