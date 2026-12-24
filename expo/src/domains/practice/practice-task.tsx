import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { ArrowBigUp, ArrowLeft, ArrowRight, Check, Eye, RotateCcw } from "lucide-react-native";
import type { Id } from "@backend/_generated/dataModel";
import { type OmnipresentCoachPrompt } from "@/domains/coaching/surface";
import { L2_SURFACE_LIMITS } from "@shared/coaching/surface_limits";
import { matchPracticeAnswer, type AnswerMatch } from "@shared/practice/answer_matching";
import type { PracticeTask, PracticeTaskEvidence } from "@shared/practice/logic";
import { createRecallPrompt } from "@shared/practice/recall";
import { createSentenceScrambleState, reduceSentenceScramble, type SentenceScramblePrompt, type SentenceScrambleToken } from "@shared/practice/sentence_scramble";
import { toPracticeSpeechText } from "@/domains/practice/speech";
import type { LanguageCode } from "@shared/learning-profile/languages";
import { SPECIAL_CHARACTERS } from "@/domains/learning-profile/language-characters";
import { termIdToDocument } from "@/domains/vocabulary/identifiers";
import { Button, Card, IconButton, Label, useColors } from "@/components/ui";
import type { L2Expression } from "@shared/sensory/model";
import type { SurfaceRequest } from "@/domains/coaching/surface-handoff";
import { TaskFrame } from "./task-frame";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { PRACTICE_RESULT_HOLD_MS, PRACTICE_ERROR_HOLD_MS } from "@/domains/practice/practice-motion";
import { motionTiming } from "@/theme/motion";
import { DraggableWord } from "./draggable-word";
import { PracticeAudioButton } from "./practice-audio-button";
import { PracticeTile } from "./practice-tile";
import { usePracticeSpeech, usePreparePracticeSpeech } from "./use-practice-speech";
import { contains, sentenceInsertionIndex, type Bounds, type Point } from "./sentence-drop";

const holdFeedback = motionTiming("fast");
const feedbackArrival = FadeIn.duration(holdFeedback.duration).easing(holdFeedback.easing).reduceMotion(ReduceMotion.Never);

type TaskProps = {
  task: PracticeTask;
  language: LanguageCode;
  sessionId: Id<"practiceSessions">;
  saving: boolean;
  onContinue: (evidence: PracticeTaskEvidence) => void;
  onCoachChange: (coach: { request: SurfaceRequest; expression: L2Expression } | null) => void;
};

type Recall = Extract<PracticeTask, { type: "meaning-recall" | "context-inference" }>;
type Listening = Extract<PracticeTask, { type: "audio-recall" }>;
type Sentence = Extract<PracticeTask, { type: "sentence-scramble" }>;

const skippedAudio: PracticeTaskEvidence = { success: false, peeked: false, skipped: true };
const EXPLAIN_TASK = {
  label: "Explain this task", message: "Explain what this Practice Task is asking me to do.", quickAction: "practice_explain",
} as const satisfies OmnipresentCoachPrompt;
const TASK_HINT = {
  label: "Give me a smaller hint",
  message: "Give me a smaller hint for this Practice Task without giving away the answer.",
  quickAction: "practice_hint",
} as const satisfies OmnipresentCoachPrompt;
const EXPLAIN_MISS = {
  label: "Explain my miss",
  message: "Explain what I missed in this Practice Task and how to notice it next time.",
  quickAction: "practice_miss",
} as const satisfies OmnipresentCoachPrompt;

type WordArea = "sentence" | "bank";
const wordAreaStyle = { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, minHeight: 52, padding: 4 } as const;

export function PracticeTaskView({ nextTask, ...props }: TaskProps & { nextTask?: PracticeTask }) {
  const { task, language } = props;
  const prepare = usePreparePracticeSpeech(language);
  useEffect(() => {
    for (const upcoming of [task, nextTask]) {
      if (upcoming?.type !== "audio-recall" && upcoming?.type !== "sentence-scramble") continue;
      const text = upcoming.type === "audio-recall"
        ? upcoming.audioText
        : upcoming.term.meanings[upcoming.meaningIndex]?.examples[upcoming.exampleIndex]?.text.trim() || upcoming.term.term;
      void prepare(toPracticeSpeechText(text));
    }
  }, [nextTask, prepare, task]);
  if (task.type === "audio-recall") {
    return task.response === "scramble" && task.prompt
      ? <Reconstruction {...props} task={task} prompt={task.prompt} />
      : <AudioRecall {...props} task={task} />;
  }
  if (task.type === "sentence-scramble") return <Reconstruction {...props} task={task} prompt={task.prompt} />;
  return task.response === "typing" ? <TypedRecall {...props} task={task} /> : <ChoiceRecall {...props} task={task} />;
}

function recallPrompt(task: Recall) {
  const meaning = task.term.meanings[task.meaningIndex];
  const example = meaning?.examples[task.exampleIndex];
  return {
    example,
    prompt: createRecallPrompt({
      context: task.type === "context-inference" ? example?.text : undefined,
      term: task.term.term,
      translation: meaning?.translation ?? "",
    }),
  };
}

function RecallPrompt({ task, language }: { task: Recall; language: LanguageCode }) {
  const colors = useColors();
  const { prompt, example } = recallPrompt(task);
  return (
    <>
      {prompt.kind === "context" ? (
        <Label accessibilityLanguage={language} accessibilityLabel={prompt.parts.map((part) => part.isHidden ? " missing word " : part.text).join("")}
          style={styles.recallPrompt}>
          {prompt.parts.map((part, index) => part.isHidden
            ? <Label key={index} color={colors.muted} style={styles.recallPrompt}>{"  ___  "}</Label>
            : part.text)}
        </Label>
      ) : <Label style={styles.recallPrompt}>{prompt.translation}</Label>}
      {prompt.kind === "context" && !!example?.translation && (
        <Label variant="muted" style={styles.center}>{example.translation}</Label>
      )}
    </>
  );
}

function ChoiceRecall(props: TaskProps & { task: Recall }) {
  const { task, saving, language } = props;
  const play = useInteractionSound();
  const wide = useWindowDimensions().width >= 640;
  const { prompt } = recallPrompt(task);
  const [selected, setSelected] = useState<string | null>(null);
  const settled = useResultHold(selected !== null);
  const correct = task.term.term.trim().toLocaleLowerCase();
  const success = selected?.toLocaleLowerCase() === correct;
  const instruction = prompt.kind === "context" ? "Choose the missing word" : "Choose the matching word";
  function select(index: number) {
    const option = task.options?.[index];
    if (!option || selected !== null || saving) return;
    setSelected(option);
    play(option.toLocaleLowerCase() === correct ? "notification.success" : "notification.warning");
  }
  if (settled) {
    return <Feedback {...props} instruction={instruction} answer={task.term.term} attempted={selected ?? undefined}
      evidence={{ success, peeked: false, usedOptions: true }} />;
  }
  return <TaskFrame instruction={instruction} onNumber={select}>
    <RecallPrompt task={task} language={language} />
    <View accessibilityLiveRegion="polite" style={styles.choices}>
      {(task.options ?? []).map((option, index) => (
        <PracticeTile key={option} label={option} largeChoice={wide} choice
          shortcut={wide && Platform.OS === "web" ? index + 1 : undefined}
          selected={selected === option} dimmed={selected !== null && selected !== option}
          tone={selected === option ? (success ? "success" : "warning") : undefined}
          disabled={selected !== null || saving} onPress={() => select(index)} />
      ))}
    </View>
    <TaskCoach {...props} attempt={selected ?? undefined} outcome={selected === null ? undefined : success ? "correct" : "incorrect"} />
  </TaskFrame>;
}

function AudioRecall(props: TaskProps & { task: Listening }) {
  const speech = usePracticeSpeech(props.language);
  return <TypedRecall {...props} speech={speech}
    onContinue={answer => { speech.stop(); props.onContinue(answer); }} />;
}

function TypedRecall(props: TaskProps & ({ task: Recall; speech?: undefined } | { task: Listening; speech: ReturnType<typeof usePracticeSpeech> })) {
  const { task, saving, language, speech } = props;
  const play = useInteractionSound();
  const [attempt, setAttempt] = useState("");
  const [match, setMatch] = useState<AnswerMatch | null>(null);
  const [revealed, setRevealed] = useState(false);
  const settled = useResultHold(match !== null);
  const audio = task.type === "audio-recall";
  const answer = audio ? task.audioText : task.term.term;
  const spoken = audio ? toPracticeSpeechText(answer) : "";
  const instruction = audio ? "Type what you hear"
    : recallPrompt(task).prompt.kind === "context" ? "Type the missing word" : "How do you say this?";
  const disabled = !!match || saving;
  if (settled || revealed) {
    return <Feedback {...props} instruction={instruction} answer={answer} attempted={attempt.trim()}
      title={revealed ? "Answer shown" : match === "exact" ? "That’s right" : match === "close" ? "Close enough" : "Take another look"}
      evidence={{ success: !revealed && match !== "incorrect", peeked: revealed, recalled: !audio,
        mistakeCount: revealed || match === "incorrect" ? 1 : 0 }}
      audioControl={speech && !!spoken && <PracticeAudioButton speech={speech} text={spoken} label="Hear it again" quiet disabled={saving} />} />;
  }

  function check() {
    if (disabled || !attempt.trim()) return;
    Keyboard.dismiss();
    const outcome = matchPracticeAnswer(attempt, answer);
    setMatch(outcome);
    play(outcome === "incorrect" ? "notification.warning" : "notification.success");
    if (outcome !== "incorrect" && speech) void speech.play(spoken);
  }

  return <TaskFrame instruction={instruction}
    controls={<TypedAnswer language={language} placeholder={audio ? "Type what you hear" : "Type the word"} attempt={attempt}
      onChange={setAttempt} match={match} disabled={saving} onSubmit={check} />}
    action={{ label: "Check", disabled: !attempt.trim() || disabled, onPress: check }}>
    {audio && speech ? <View style={styles.audio}>
      <PracticeAudioButton speech={speech} text={spoken} label="Play audio" quiet disabled={disabled} />
      {speech.failed && speech.clip === spoken && <Label variant="caption" accessibilityLiveRegion="polite">Couldn’t play the audio. Try again.</Label>}
    </View> : !audio && <RecallPrompt task={task} language={language} />}
    <View style={styles.actions}>
      <Button label="Show answer" variant="secondary" icon={Eye} disabled={disabled} onPress={() => {
        Keyboard.dismiss(); play("overlay.expand"); setRevealed(true);
      }} />
      {audio && <Button label="Skip audio" variant="secondary" disabled={disabled} onPress={() => props.onContinue(skippedAudio)} />}
    </View>
    <TaskCoach {...props} attempt={attempt} outcome={match ? match !== "incorrect" ? "correct" : "incorrect" : undefined} />
  </TaskFrame>;
}

function TypedAnswer({ language, placeholder, attempt, onChange, match, disabled, onSubmit }: {
  language: LanguageCode;
  placeholder: string;
  attempt: string;
  onChange: (attempt: string) => void;
  match: AnswerMatch | null;
  disabled: boolean;
  onSubmit: () => void;
}) {
  const colors = useColors();
  const [cursor, setCursor] = useState<{ start: number; end: number } | undefined>();
  const [uppercase, setUppercase] = useState(false);
  const { characters } = SPECIAL_CHARACTERS[language];
  const selection = useRef({ start: 0, end: 0 });
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  function insertCharacter(character: string) {
    const start = Math.min(selection.current.start, attempt.length);
    const end = Math.min(selection.current.end, attempt.length);
    const position = start + character.length;
    selection.current = { start: position, end: position };
    onChange(attempt.slice(0, start) + character + attempt.slice(end));
    setCursor(selection.current);
    input.current?.focus();
  }

  return (
    <View style={styles.writer}>
      <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.keys}>
        <IconButton icon={ArrowBigUp} label={uppercase ? "Lowercase" : "Uppercase"} selected={uppercase}
          disabled={disabled || !!match} onPress={() => setUppercase(!uppercase)} />
        {characters.map(character => {
          const glyph = uppercase && character !== "ß" ? character.toUpperCase() : character;
          return <Pressable key={character} accessibilityRole="button" accessibilityLanguage={language}
            disabled={disabled || !!match} onPress={() => insertCharacter(glyph)}
            style={({ pressed }) => [styles.key, { backgroundColor: pressed ? colors.border : colors.mutedSurface }]}>
            <Label>{glyph}</Label>
          </Pressable>;
        })}
      </ScrollView>
      <TextInput
        ref={input}
        accessibilityLabel={placeholder}
        accessibilityLanguage={language}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={attempt}
        onChangeText={(next) => { setCursor(undefined); onChange(next); }}
        selection={cursor}
        onSelectionChange={({ nativeEvent }) => {
          selection.current = nativeEvent.selection;
          if (cursor && cursor.start === selection.current.start && cursor.end === selection.current.end) setCursor(undefined);
        }}
        autoComplete="off"
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        editable={!match && !disabled}
        onSubmitEditing={onSubmit}
        returnKeyType="done"
        style={[styles.transcription, {
          borderColor: match ? match === "incorrect" ? colors.warning : colors.success : colors.border,
          backgroundColor: match ? match === "incorrect" ? colors.warningSoft : colors.successSoft : colors.background,
          color: match ? match === "incorrect" ? colors.onWarningSoft : colors.onSuccessSoft : colors.text,
        }]}
      />
    </View>
  );
}

function Reconstruction(props: TaskProps & { task: Sentence | Listening; prompt: SentenceScramblePrompt }) {
  const { task, prompt, language, saving, onContinue } = props;
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const audio = task.type === "audio-recall";
  const instruction = audio ? "Listen and put the words in order" : "Put the words in order";
  const variation = audio ? "free" : task.variation;
  const meaning = task.term.meanings[task.meaningIndex];
  const example = meaning?.examples[task.exampleIndex];
  const translation = example?.translation || meaning?.translation;
  const speechText = toPracticeSpeechText(audio ? task.audioText : example?.text || task.term.term);
  const speech = usePracticeSpeech(language);
  const { prepare: prepareSpeech, play: speak, stop: stopSpeech } = speech;
  const [state, dispatch] = useReducer(reduceSentenceScramble, null, () => createSentenceScrambleState(prompt.answerWords, task.id, variation));
  const [editing, setEditing] = useState<string | null>(null);
  const [draggingFrom, setDraggingFrom] = useState<WordArea | null>(null);
  const areas = useRef<Partial<Record<WordArea, Bounds>>>({});
  const tiles = useRef<Partial<Record<WordArea, Record<string, Bounds>>>>({});
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const play = useInteractionSound();

  useEffect(() => {
    for (const word of new Set(prompt.answerWords.map(toPracticeSpeechText))) void prepareSpeech(word);
  }, [prepareSpeech, prompt.answerWords]);

  useEffect(() => {
    if (state.phase !== "settling") return;
    play(state.success ? "notification.success" : "notification.warning");
    if (state.success) void speak(speechText);
    else stopSpeech();
    const timeout = setTimeout(() => dispatch({ type: "show-feedback" }), state.success ? PRACTICE_RESULT_HOLD_MS : PRACTICE_ERROR_HOLD_MS);
    return () => clearTimeout(timeout);
  }, [play, speak, speechText, state.phase, state.success, stopSpeech]);

  useEffect(() => {
    if (!state.mistakeVisible) return;
    if (state.phase === "answering") play("notification.warning");
    const timeout = setTimeout(() => dispatch({ type: "clear-mistake", version: state.mistakeVersion }), reducedMotion
      ? motionTiming("fast").duration : motionTiming("ui").duration);
    return () => clearTimeout(timeout);
  }, [play, reducedMotion, state.mistakeVisible, state.mistakeVersion, state.phase]);

  const placed = state.placedTokens.map((token) => token.text).join(" ");
  const [leading, trailing] = [prompt.hasLeadingOmission ? "… " : "", prompt.hasTrailingOmission ? " …" : ""];
  if (state.phase === "feedback") {
    return (
      <Feedback {...props} instruction={instruction} answer={`${leading}${prompt.answerWords.join(" ")}${trailing}`} attempted={placed}
        title={state.success ? state.mistakeCount === 0 ? "That’s right" : "You found it" : "Compare the sentences"}
        sentence={{ prompt, tokens: state.placedTokens, translation }}
        onContinue={(evidence) => { stopSpeech(); onContinue(evidence); }}
        evidence={{ success: state.success === true, peeked: state.mistakeCount > 0, mistakeCount: state.mistakeCount }} />
    );
  }

  const active = state.phase === "answering" && !saving;
  const editIndex = state.placedTokens.findIndex((token) => token.id === editing);
  const free = variation === "free";
  const resolved = state.phase === "settling";
  const attempts = Math.max(0, state.maxMistakes - state.mistakeCount);

  function select(tokenId: string) {
    const token = state.remainingTokens.find((item) => item.id === tokenId);
    if (token && (free || token.text === state.answerWords[state.placedTokens.length])) {
      if (free || state.remainingTokens.length > 1) void speak(toPracticeSpeechText(token.text));
    }
    dispatch({ type: "select", tokenId });
  }

  function remove(tokenId: string) {
    dispatch({ type: "remove", tokenId });
    if (editing === tokenId) setEditing(null);
  }

  function drop(area: WordArea, tokenId: string, position: Point) {
    const source = areas.current[area];
    const tile = tiles.current[area]?.[tokenId];
    const sentence = areas.current.sentence;
    if (!source || !tile || !sentence) return;
    const point = { x: source.x + tile.x + position.x, y: source.y + tile.y + position.y };
    if (contains(sentence, point)) {
      if (area === "bank") select(tokenId);
      if (free) {
        const placedBounds = state.placedTokens.flatMap((token) => {
          const bounds = tiles.current.sentence?.[token.id];
          return bounds ? [bounds] : [];
        });
        const toIndex = sentenceInsertionIndex(placedBounds, { x: point.x - sentence.x, y: point.y - sentence.y });
        dispatch({ type: "move", tokenId, toIndex });
      }
      setEditing(null);
    } else if (area === "sentence" && areas.current.bank && contains(areas.current.bank, point)) {
      remove(tokenId);
    }
  }

  function word(area: WordArea, token: SentenceScrambleToken) {
    const { id, text } = token;
    const inSentence = area === "sentence";
    const selected = inSentence && id === editing;
    return (
      <DraggableWord key={id} enabled={active} label={text} selected={selected} raised={!inSentence}
        accessibilityLabel={inSentence ? `${selected ? "Reorder" : "Select"} ${text}` : text}
        tone={inSentence ? "placed" : state.rejectedTokenId === id ? "warning" : undefined}
        onLayout={({ nativeEvent }) => { (tiles.current[area] ??= {})[id] = nativeEvent.layout; }}
        onDrop={(position) => drop(area, id, position)}
        onDragging={(dragging) => { setDraggingFrom(dragging ? area : null); if (dragging && inSentence) setEditing(id); }}
        onRemove={inSentence && active ? () => remove(id) : undefined}
        onKeyDown={selected ? (event) => {
          if (event.nativeEvent.key === "ArrowLeft" && editIndex > 0) {
            event.preventDefault();
            dispatch({ type: "move", tokenId: id, toIndex: editIndex - 1 });
          }
          if (event.nativeEvent.key === "ArrowRight" && editIndex < state.placedTokens.length - 1) {
            event.preventDefault();
            dispatch({ type: "move", tokenId: id, toIndex: editIndex + 2 });
          }
        } : undefined}
        onPress={() => {
          if (inSentence) setEditing(selected ? null : id);
          else {
            setEditing(null);
            select(id);
          }
        }}
      />
    );
  }

  return (
    <TaskFrame instruction={instruction}
      action={free ? { label: "Check", disabled: !active || state.remainingTokens.length > 0,
        onPress: () => { setEditing(null); dispatch({ type: "check" }); } } : undefined}
      controls={!free && <Label variant="muted" style={styles.center} accessibilityLiveRegion="polite"
        color={state.mistakeVisible ? colors.onWarningSoft : colors.muted}>
        {attempts} {attempts === 1 ? "attempt" : "attempts"} remaining
      </Label>}>
      {!!translation && <Label variant="heading" style={styles.center}>{translation}</Label>}
      <View style={styles.audio}>
        <PracticeAudioButton speech={speech} text={speechText} label="Hear sentence" quiet disabled={!active} />
        {speech.failed && speech.clip === speechText && <Label variant="caption" accessibilityLiveRegion="polite">Couldn’t play the sentence. Try again.</Label>}
      </View>
      <View style={{ gap: 10 }}>
        <View accessibilityLabel="Your sentence" onLayout={({ nativeEvent }) => { areas.current.sentence = nativeEvent.layout; }}
          style={[wordAreaStyle, styles.sentenceBoard, { minHeight: wide ? 136 : 104, padding: wide ? 16 : 10,
            backgroundColor: resolved ? state.success ? colors.successSoft : colors.warningSoft : colors.mutedSurface,
            borderColor: resolved ? state.success ? colors.success : colors.warning : draggingFrom ? colors.accent : colors.border,
            zIndex: draggingFrom === "sentence" ? 2 : 0 }]}>
          {resolved && state.success && <View style={{ flexDirection: "row", justifyContent: "center", width: "100%", gap: 5 }}>
            <Check size={16} color={colors.onSuccessSoft} />
            <Label variant="caption" color={colors.onSuccessSoft} accessibilityLiveRegion="polite">Complete</Label>
          </View>}
          {prompt.hasLeadingOmission && <Label variant="muted">…</Label>}
          {state.placedTokens.map((token) => free ? word("sentence", token) :
            <PracticeTile key={token.id} label={token.text} tone="placed" disabled onPress={() => {}} />)}
          {!resolved && (!placed || !free && state.remainingTokens.length > 0) && (
            <View style={[styles.sentenceStart, { borderColor: colors.muted + "55" }]}>
              {!placed && <Label variant="caption" color={colors.muted}>Start here</Label>}
            </View>
          )}
          {prompt.hasTrailingOmission && <Label variant="muted">…</Label>}
        </View>
        {free && !resolved && <Label variant="caption" accessibilityLiveRegion="polite" style={styles.center}>
          {editIndex >= 0 ? "Drag the word or use the arrows to move it."
            : placed ? "Tap a word to move it, or × to remove it." : "Tap or drag words to build your sentence."}
        </Label>}
        <View accessibilityLabel="Available words"
          onLayout={({ nativeEvent }) => { areas.current.bank = nativeEvent.layout; }}
          style={[wordAreaStyle, { justifyContent: "center", borderRadius: 12, gap: 12, padding: 0, minHeight: 44,
            backgroundColor: draggingFrom === "sentence" ? colors.accentSoft : undefined,
            zIndex: draggingFrom === "bank" ? 2 : 0 }]}>
          {state.remainingTokens.map((token) => word("bank", token))}
        </View>
      </View>
      {!!editing && editIndex >= 0 && active && (
        <View style={{ flexDirection: "row", justifyContent: "center" }}>
          <IconButton icon={ArrowLeft} label="Move word left" disabled={editIndex === 0}
            onPress={() => dispatch({ type: "move", tokenId: editing, toIndex: editIndex - 1 })} />
          <IconButton icon={ArrowRight} label="Move word right" disabled={editIndex === state.placedTokens.length - 1}
            onPress={() => dispatch({ type: "move", tokenId: editing, toIndex: editIndex + 2 })} />
        </View>
      )}
      {free && <View style={styles.actions}>
        <Button label="Show sentence" icon={RotateCcw} variant="secondary" disabled={!active}
          onPress={() => { stopSpeech(); play("overlay.expand"); dispatch({ type: "give-up" }); }} />
        {audio && <Button label="Skip audio" variant="secondary" disabled={!active}
          onPress={() => { stopSpeech(); onContinue(skippedAudio); }} />}
      </View>}
      <TaskCoach {...props} attempt={placed} outcome={state.phase === "settling" ? state.success ? "correct" : "incorrect" : undefined} />
    </TaskFrame>
  );
}

function Feedback({ task, language, instruction, answer, attempted, title, evidence, onContinue, saving, sessionId, sentence, onCoachChange, audioControl }: TaskProps & {
  instruction: string;
  answer: string;
  attempted?: string;
  title?: string;
  evidence: PracticeTaskEvidence;
  sentence?: { prompt: SentenceScramblePrompt; tokens: SentenceScrambleToken[]; translation?: string };
  audioControl?: ReactNode;
}) {
  const meaning = task.term.meanings[task.meaningIndex];
  const example = meaning?.examples[task.exampleIndex];
  const fullAudio = task.type === "audio-recall" && task.response === "typing" && answer !== task.term.term;
  const success = evidence.success && (!evidence.peeked || !!sentence);
  const compare = sentence && !evidence.success;
  return (
    <TaskFrame instruction={instruction} feedback={{ success, title: title ?? (success ? "That’s right" : "Take another look") }}
      action={{ label: saving ? "Saving…" : "Continue", disabled: saving, onPress: () => onContinue(evidence) }}>
      <Animated.View entering={feedbackArrival} style={styles.result}>
        {!sentence && !!attempted && attempted !== answer && <Label variant="muted" style={styles.center}>Your answer: {attempted}</Label>}
        <Label accessibilityLanguage={language} style={styles.recallPrompt}>{fullAudio ? answer : task.term.term}</Label>
        <Label variant="muted" style={styles.center}>{fullAudio ? example?.translation : meaning?.translation}</Label>
        {compare ? <SentenceComparison {...sentence} /> : !fullAudio && !!example?.text &&
          <View style={styles.example}>
            <Label accessibilityLanguage={language} style={styles.center}>{example.text}</Label>
            {!!example.translation && <Label variant="muted" style={styles.center}>{example.translation}</Label>}
          </View>}
        {audioControl}
      </Animated.View>
      <TaskCoach task={task} sessionId={sessionId} onCoachChange={onCoachChange}
        attempt={attempted} outcome={evidence.success ? "correct" : "incorrect"} saving={saving} />
    </TaskFrame>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  choices: { gap: 10, width: "100%", maxWidth: 420, alignSelf: "center", marginTop: 8 },
  recallPrompt: { fontSize: 24, lineHeight: 34, textAlign: "center", fontFamily: "Inter-SemiBold" },
  result: { alignItems: "center", gap: 10 },
  example: { marginTop: 12, gap: 6 },
  audio: { alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  writer: { gap: 8 },
  transcription: { minHeight: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 18,
    fontFamily: "Inter-Regular", textAlign: "center" },
  keys: { flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 4 },
  key: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  sentenceBoard: { alignContent: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderRadius: 16 },
  sentenceStart: { minWidth: 96, minHeight: 40, paddingHorizontal: 12, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderStyle: "dashed", borderRadius: 12 },
});

function SentenceComparison({ prompt, tokens, translation }: {
  prompt: SentenceScramblePrompt;
  tokens: SentenceScrambleToken[];
  translation?: string;
}) {
  const colors = useColors();
  const wide = useWindowDimensions().width >= 640;
  return (
    <View style={{ width: "100%", gap: 8 }}>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 8 }}>
      {[{ label: "Your sentence", words: tokens.map((token) => token.text), submitted: true },
        { label: "Example’s word order", words: prompt.answerWords, submitted: false }].map(({ label, words, submitted }) => (
        <Card key={label} style={{ flex: wide ? 1 : undefined, borderRadius: 12, backgroundColor: submitted ? colors.warningSoft : colors.successSoft }}>
          <Label variant="caption" color={submitted ? colors.onWarningSoft : colors.onSuccessSoft} style={{ fontFamily: "Inter-Bold" }}>{label}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            {prompt.hasLeadingOmission && <Label variant="muted">…</Label>}
            {words.map((word, index) => (
              <Label key={index} color={!submitted ? colors.text : word === prompt.answerWords[index] ? colors.onSuccessSoft : colors.onWarningSoft}
                style={{ backgroundColor: submitted && word === prompt.answerWords[index] ? colors.successSoft : colors.card,
                  borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>{word}</Label>
            ))}
            {!words.length && <Label variant="muted">No sentence submitted.</Label>}
            {prompt.hasTrailingOmission && <Label variant="muted">…</Label>}
          </View>
        </Card>
      ))}
      </View>
      {!!translation && <Label variant="muted" style={{ textAlign: "center", fontStyle: "italic" }}>{translation}</Label>}
    </View>
  );
}

function TaskCoach({ task, sessionId, attempt, outcome, saving, onCoachChange }:
  Pick<TaskProps, "task" | "sessionId" | "saving" | "onCoachChange"> & {
    attempt?: string;
    outcome?: "correct" | "incorrect";
  }) {
  const audioTyping = task.type === "audio-recall" && task.response === "typing";
  const request = useMemo<SurfaceRequest>(() => {
    const prompts = outcome === "incorrect" ? [EXPLAIN_TASK, EXPLAIN_MISS]
      : outcome === "correct" ? [EXPLAIN_TASK] : [TASK_HINT, EXPLAIN_TASK];
    return {
      surface: {
        kind: "practice", phase: "active", practiceSessionId: sessionId, taskId: task.id,
        termId: termIdToDocument(task.term.id), ...(audioTyping ? {} : { taskType: task.type }),
        attempt: attempt?.slice(0, L2_SURFACE_LIMITS.maxAttemptChars), revealed: Boolean(outcome), outcome,
      },
      contextLabel: "Practice",
      prompts: audioTyping ? prompts.map(prompt => ({ ...prompt, message: `My task is to type what I hear. ${prompt.message}` })) : prompts,
    };
  }, [attempt, audioTyping, outcome, sessionId, task.id, task.term.id, task.type]);
  useLayoutEffect(() => {
    if (saving) return;
    onCoachChange({ request, expression: outcome === "correct" ? "excited" : outcome === "incorrect" ? "confused" : "thinking" });
    return () => onCoachChange(null);
  }, [onCoachChange, outcome, request, saving]);

  return null;
}

function useResultHold(resolved: boolean) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!resolved) return;
    const timeout = setTimeout(() => setSettled(true), PRACTICE_RESULT_HOLD_MS);
    return () => clearTimeout(timeout);
  }, [resolved]);
  return settled;
}
