import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { ArrowLeft, ArrowRight, Check, Eye, MoveHorizontal, RotateCcw } from "lucide-react-native";
import type { Id } from "@backend/_generated/dataModel";
import { type OmnipresentCoachPrompt } from "@/domains/coaching/surface";
import { L2_SURFACE_LIMITS } from "@shared/coaching/surface_limits";
import { matchPracticeAnswer, type AnswerMatch } from "@shared/practice/answer_matching";
import type { PracticeTask, PracticeTaskEvidence } from "@shared/practice/logic";
import { createRecallPrompt } from "@shared/practice/recall";
import { createSentenceScrambleState, reduceSentenceScramble, type SentenceScramblePrompt, type SentenceScrambleToken } from "@shared/practice/sentence_scramble";
import { toPracticeSpeechText } from "@/domains/practice/speech";
import type { LanguageCode } from "@shared/learning-profile/languages";
import { LanguageCharacterKeyboard } from "@/components/language-character-keyboard";
import { termIdToDocument } from "@/domains/vocabulary/identifiers";
import { Button, Card, IconButton, Label, useColors } from "@/components/ui";
import type { L2Expression } from "@shared/sensory/model";
import type { SurfaceRequest } from "@/domains/coaching/surface-handoff";
import { CoachButton } from "@/domains/vocabulary/vocabulary-controls";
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
const instructionStyle = { textAlign: "center", fontFamily: "Inter-Bold", fontSize: 12, lineHeight: 16, letterSpacing: 2.4, textTransform: "uppercase" } as const;

type TaskProps = {
  task: PracticeTask;
  language: LanguageCode;
  learningProfileId: Id<"learningProfiles">;
  sessionId: Id<"practiceSessions">;
  saving: boolean;
  onContinue: (evidence: PracticeTaskEvidence) => void;
  onCoachChange?: (coach: { request: SurfaceRequest; expression: L2Expression } | null) => void;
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
      if (!upcoming) continue;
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
            ? Platform.OS === "web" ? <span key={index} role="img" aria-label="Missing word" style={{
                display: "inline-block", verticalAlign: "middle", height: 40, minWidth: `${Math.max(3, Array.from(part.text).length)}ch`,
                borderRadius: 8, backgroundColor: colors.text + "d9", boxShadow: "inset 0 1px 2px #00000019",
              }} /> : <Label key={index} color={colors.text} style={{ backgroundColor: colors.text, fontSize: 22 }}>{" ".repeat(Math.min(12, Math.max(3, Array.from(part.text).length)))}</Label>
            : part.text)}
        </Label>
      ) : <Label color={colors.muted} style={styles.center}>How do you say &quot;{prompt.translation}&quot;?</Label>}
      {prompt.kind === "context" && !!example?.translation && (
        <View style={[styles.recallTranslation, { backgroundColor: colors.accent + "08", borderColor: colors.border }]}>
          <Label variant="muted" style={{ textAlign: "center", fontStyle: "italic" }}>{example.translation}</Label>
        </View>
      )}
    </>
  );
}

function ChoiceRecall(props: TaskProps & { task: Recall }) {
  const { task, saving, language } = props;
  const play = useInteractionSound();
  const colors = useColors();
  const wide = useWindowDimensions().width >= 640;
  const { prompt } = recallPrompt(task);
  const [selected, setSelected] = useState<string | null>(null);
  const settled = useResultHold(selected !== null);
  const success = selected?.toLocaleLowerCase() === task.term.term.toLocaleLowerCase();
  if (settled) {
    return <Feedback {...props} answer={task.term.term} attempted={selected ?? undefined} evidence={{ success, peeked: false, usedOptions: true }} />;
  }

  return (
    <View style={{ gap: 16 }}>
      <Label variant="caption" color={colors.muted + "66"} style={instructionStyle}>
        {prompt.kind === "context" ? "Choose the word that completes the sentence" : "Choose the correct term"}
      </Label>
      <Card variant="raised" style={[styles.recallCard, { padding: wide ? 32 : 20 }]}>
      <RecallPrompt task={task} language={language} />
      <View accessibilityLiveRegion="polite" style={{ gap: 12 }}>
        {(task.options ?? []).map((option) => (
          <PracticeTile
            key={option}
            label={option}
            largeChoice={wide}
            choice
            selected={selected === option}
            dimmed={selected !== null && selected !== option}
            tone={selected === option ? (success ? "success" : "warning") : undefined}
            disabled={selected !== null || saving}
            onPress={() => {
              setSelected(option);
              play(option.toLocaleLowerCase() === task.term.term.toLocaleLowerCase() ? "notification.success" : "notification.warning");
            }}
          />
        ))}
      </View>
      </Card>
      <TaskCoach {...props} attempt={selected ?? undefined} outcome={selected === null ? undefined : success ? "correct" : "incorrect"} />
    </View>
  );
}

function TypedRecall(props: TaskProps & { task: Recall }) {
  const { task, saving, language } = props;
  const play = useInteractionSound();
  const colors = useColors();
  const wide = useWindowDimensions().width >= 640;
  const { prompt } = recallPrompt(task);
  const [attempt, setAttempt] = useState("");
  const [match, setMatch] = useState<AnswerMatch | null>(null);
  const [revealed, setRevealed] = useState(false);
  const settled = useResultHold(match !== null);
  if (settled || revealed) {
    return (
      <Feedback
        {...props}
        answer={task.term.term}
        attempted={attempt.trim()}
        title={revealed ? "Here it is" : match === "exact" ? "From memory" : match === "close" ? "Close enough" : "We’ll keep this one close"}
        evidence={{ success: !revealed && match !== "incorrect", peeked: revealed, recalled: true, mistakeCount: revealed || match === "incorrect" ? 1 : 0 }}
      />
    );
  }

  function check() {
    if (match || !attempt.trim() || saving) return;
    const outcome = matchPracticeAnswer(attempt, task.term.term);
    setMatch(outcome);
    play(outcome === "incorrect" ? "notification.warning" : "notification.success");
  }

  return (
    <View style={{ gap: 16 }}>
      <Label variant="caption" color={colors.muted + "66"} style={instructionStyle}>
        {prompt.kind === "context" ? "Type the missing word" : "Type it from memory"}
      </Label>
      <Card variant="raised" style={[styles.recallCard, { padding: wide ? 32 : 20 }]}>
        <RecallPrompt task={task} language={language} />
        <TypedAnswer language={language} placeholder="Type the word" attempt={attempt} onChange={setAttempt}
          match={match} disabled={saving} onSubmit={check} />
      </Card>
      <Button label="Check" style={styles.checkAudio} disabled={!attempt.trim() || !!match || saving} onPress={check} />
      <Button label="Show the word" variant="ghost" icon={Eye} style={styles.audioAction} disabled={!!match || saving} onPress={() => {
        play("overlay.expand"); setRevealed(true);
      }} />
      <TaskCoach {...props} attempt={attempt} outcome={match ? match !== "incorrect" ? "correct" : "incorrect" : undefined} />
    </View>
  );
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
    <View>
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
      <View style={styles.keyboard}>
        <LanguageCharacterKeyboard language={language} disabled={!!match || disabled} onInsert={insertCharacter} />
      </View>
    </View>
  );
}

function AudioRecall(props: TaskProps & { task: Listening }) {
  const { task, language, saving, onContinue } = props;
  const colors = useColors();
  const play = useInteractionSound();
  const speech = usePracticeSpeech(language);
  const { play: speak, stop } = speech;
  const spoken = toPracticeSpeechText(task.audioText);
  const [attempt, setAttempt] = useState("");
  const [match, setMatch] = useState<AnswerMatch | null>(null);
  const [revealed, setRevealed] = useState(false);
  const settled = useResultHold(match !== null);
  if (settled || revealed) {
    return (
      <Feedback
        {...props}
        answer={task.audioText}
        attempted={attempt.trim()}
        title={match === "exact" ? "You heard it" : match === "close" ? "Close enough" : "Here’s what was said"}
        evidence={{ success: !revealed && match !== "incorrect", peeked: revealed, mistakeCount: revealed || match === "incorrect" ? 1 : 0 }}
        onContinue={(evidence) => { stop(); onContinue(evidence); }}
        audioControl={!!spoken &&
          <PracticeAudioButton speech={speech} text={spoken} label="Hear it again" quiet disabled={saving} />}
      />
    );
  }

  function check() {
    if (match || !attempt.trim() || saving) return;
    const outcome = matchPracticeAnswer(attempt, task.audioText);
    setMatch(outcome);
    play(outcome === "incorrect" ? "notification.warning" : "notification.success");
    if (outcome !== "incorrect") void speak(spoken);
  }

  return (
    <View style={{ gap: 24 }}>
      <View style={{ gap: 8 }}>
        <Label variant="caption" color={colors.muted + "66"} style={instructionStyle}>Listen, then write it</Label>
        <Label variant="muted" style={styles.center}>Play it as many times as you need.</Label>
      </View>
      {!!spoken && <Card variant="raised" style={styles.audioCard}>
        <PracticeAudioButton speech={speech} text={spoken} label="Play audio" prominent disabled={saving || !!match} />
        <Label variant="muted" style={[styles.center, styles.audioLabel]}>{speech.failed && speech.clip === spoken ? "Couldn’t play the audio. Try again." : "Hear it"}</Label>
      </Card>}
      <View style={{ gap: 12 }}>
        <TypedAnswer language={language} placeholder="Type what you hear" attempt={attempt} onChange={setAttempt}
          match={match} disabled={saving} onSubmit={check} />
      <Button label="Check what I heard" style={styles.checkAudio} disabled={!attempt.trim() || !!match || saving} onPress={check} />
      {!!match && <Animated.View entering={feedbackArrival}>
        <Label accessibilityLiveRegion="polite" color={match === "incorrect" ? colors.onWarningSoft : colors.onSuccessSoft} style={styles.center}>
          {match === "exact" ? "That’s right" : match === "close" ? "Close enough" : `You heard: ${task.audioText}`}
        </Label>
      </Animated.View>}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
        <Button label="Show what was said" variant="ghost" icon={Eye} style={styles.audioAction} disabled={!!match || saving} onPress={() => {
          play("overlay.expand"); setRevealed(true);
        }} />
        <Button label={saving ? "Moving on…" : "Skip audio"} variant="ghost" style={styles.audioAction} disabled={!!match || saving}
          onPress={() => { stop(); onContinue(skippedAudio); }} />
      </View>
      <TaskCoach {...props} attempt={attempt} outcome={match ? !revealed && match !== "incorrect" ? "correct" : "incorrect" : undefined} />
    </View>
  );
}

function Reconstruction(props: TaskProps & { task: Sentence | Listening; prompt: SentenceScramblePrompt }) {
  const { task, prompt, language, saving, onContinue } = props;
  const { width, height } = useWindowDimensions();
  const wide = width >= 640;
  const audio = task.type === "audio-recall";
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
      <Feedback {...props} answer={`${leading}${prompt.answerWords.join(" ")}${trailing}`} attempted={placed}
        title={state.success ? state.mistakeCount === 0 ? "That landed" : "You found it" : "Compare the sentences"}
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
    <View style={{ gap: wide ? 20 : 12 }}>
      <View style={styles.reconstructionHeading}>
        <View style={styles.reconstructionInstruction}>
          <Label style={{ fontSize: 14, lineHeight: 20, fontFamily: "Inter-SemiBold" }}>
            {audio ? "Listen and recreate the example’s word order. You can move or remove words."
              : free ? "Recreate the example’s word order. You can listen, move, or remove words."
                : "Recreate the example’s word order. Listen if you need a reminder."}
          </Label>
          {free && <View style={[styles.editable, { backgroundColor: colors.accent + "1a", borderColor: colors.accent + "33" }]}>
            <MoveHorizontal size={14} color={colors.accent} />
            <Label variant="caption" color={colors.accent} style={styles.editableLabel}>Editable sentence</Label>
          </View>}
        </View>
        {!free && <View style={[styles.editable, { backgroundColor: colors.accentSoft, borderColor: colors.accent + "40" }]}>
          <Label variant="caption" accessibilityLiveRegion="polite" color={state.mistakeVisible ? colors.onWarningSoft : colors.accent}>
            {attempts} {attempts === 1 ? "attempt" : "attempts"} remaining
          </Label>
        </View>}
        {free && <Button label="Show sentence" icon={RotateCcw} variant="ghost" style={styles.audioAction} disabled={!active}
          onPress={() => { stopSpeech(); play("overlay.expand"); dispatch({ type: "give-up" }); }} />}
      </View>
      {audio && <View style={{ alignSelf: "center" }}>
        <PracticeAudioButton speech={speech} text={speechText} label="Hear sentence" disabled={!active} />
        {speech.failed && speech.clip === speechText && <Label variant="caption" accessibilityLiveRegion="polite">Couldn’t play the sentence. Try again.</Label>}
      </View>}
      <View style={{ gap: 10 }}>
        <View accessibilityLabel="Your sentence" onLayout={({ nativeEvent }) => { areas.current.sentence = nativeEvent.layout; }}
          style={[wordAreaStyle, styles.sentenceBoard, { minHeight: Math.min(240, Math.max(136, height * .24)), padding: wide ? 24 : 16,
            backgroundColor: resolved ? state.success ? colors.successSoft : colors.warningSoft : colors.accent + "04",
            borderColor: resolved ? state.success ? colors.success : colors.warning : draggingFrom ? colors.accent : colors.border,
            zIndex: draggingFrom === "sentence" ? 2 : 0 }]}>
          {free && !resolved && <Label variant="caption" accessibilityLiveRegion="polite" style={styles.sentenceHint}>
            {editIndex >= 0 ? `Drag “${state.placedTokens[editIndex].text}” between words or use the arrow keys.`
              : placed ? "Tap a placed word to rearrange it, or use × to remove it." : "Tap a word below to add it to your sentence."}
          </Label>}
          {resolved && state.success && <View style={{ flexDirection: "row", justifyContent: "center", width: "100%", gap: 5 }}>
            <Check size={16} color={colors.onSuccessSoft} />
            <Label variant="caption" color={colors.onSuccessSoft} accessibilityLiveRegion="polite">Complete</Label>
          </View>}
          {prompt.hasLeadingOmission && <Label variant="muted">…</Label>}
          {state.placedTokens.map((token) => free ? word("sentence", token) :
            <PracticeTile key={token.id} label={token.text} tone="placed" disabled onPress={() => {}} />)}
          {!resolved && (!placed || !free && state.remainingTokens.length > 0) && (
            <View style={[styles.sentenceStart, { borderColor: colors.muted + "55" }]}>
              {!placed && <Label variant="caption" color={colors.muted + "aa"} style={styles.editableLabel}>Start here</Label>}
            </View>
          )}
          {prompt.hasTrailingOmission && <Label variant="muted">…</Label>}
        </View>
        {!!translation && <Card style={[styles.meaning, { borderColor: colors.accent + "33", backgroundColor: colors.accent + "1a" }]}>
          <Label color={colors.accent + "b3"} variant="caption" style={styles.bankLabel}>Meaning</Label>
          <Label color={colors.accent} variant="muted" style={{ fontStyle: "italic", textAlign: "center" }}>{translation}</Label>
        </Card>}
        {free && state.remainingTokens.length > 0 && <Label variant="caption" style={styles.bankLabel}>Words to use</Label>}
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
      {free && <View style={{ alignSelf: "center", minWidth: 208 }}>
        <Button label="Check sentence" style={styles.checkSentence} disabled={!active || state.remainingTokens.length > 0}
          onPress={() => { setEditing(null); dispatch({ type: "check" }); }} />
      </View>}
      {audio && <View style={{ alignSelf: "center" }}><Button label="Skip audio" variant="ghost" disabled={!active}
        onPress={() => { stopSpeech(); onContinue(skippedAudio); }} /></View>}
      <TaskCoach {...props} attempt={placed} outcome={state.phase === "settling" ? state.success ? "correct" : "incorrect" : undefined} />
    </View>
  );
}

function Feedback({ task, language, answer, attempted, title, evidence, onContinue, saving, learningProfileId, sessionId, sentence, onCoachChange, audioControl }: TaskProps & {
  answer: string;
  attempted?: string;
  title?: string;
  evidence: PracticeTaskEvidence;
  sentence?: { prompt: SentenceScramblePrompt; tokens: SentenceScrambleToken[]; translation?: string };
  audioControl?: ReactNode;
}) {
  const colors = useColors();
  const meaning = task.term.meanings[task.meaningIndex];
  const example = meaning?.examples[task.exampleIndex];
  const audioTyping = task.type === "audio-recall" && task.response !== "scramble";
  const primaryAnswer = audioTyping ? answer : task.term.term;
  const translation = audioTyping ? example?.translation || meaning?.translation : meaning?.translation;
  const exampleText = sentence ? (task.type === "audio-recall" ? task.audioText : example?.text ?? answer)
    : !audioTyping ? example?.text : undefined;
  return (
    <Animated.View entering={feedbackArrival} style={{ gap: 16, alignItems: "center" }}>
      <View accessibilityLiveRegion="polite" style={{ gap: 10, alignItems: "center", width: "100%" }}>
        <View style={{ borderRadius: 18, paddingHorizontal: 12, paddingVertical: 5,
          backgroundColor: evidence.success && !evidence.peeked ? colors.successSoft : colors.warningSoft }}>
          <Label variant="caption" style={instructionStyle} color={evidence.success && !evidence.peeked ? colors.onSuccessSoft : colors.onWarningSoft}>
            {title ?? (evidence.success ? "You had it" : "We’ll keep this one close")}
          </Label>
        </View>
        <Label accessibilityLanguage={language} style={{ fontSize: 32, lineHeight: 39, fontFamily: "Inter-Bold", textAlign: "center" }}>{primaryAnswer}</Label>
        {!!translation && <Label variant="muted" style={{ fontSize: 18, lineHeight: 25, textAlign: "center" }}>{translation}</Label>}
        {sentence && !evidence.success ? (
          <SentenceComparison {...sentence} />
        ) : exampleText && (
          <Card style={{ width: "100%", maxWidth: 448, backgroundColor: colors.mutedSurface, padding: 18 }}>
            <Label accessibilityLanguage={language} style={{ fontStyle: "italic", textAlign: "center", fontSize: 19 }}>“{exampleText}”</Label>
            {!!example?.translation && <Label variant="muted" style={{ textAlign: "center" }}>{example.translation}</Label>}
          </Card>
        )}
      </View>
      {audioControl}
      <TaskCoach task={task} learningProfileId={learningProfileId} sessionId={sessionId} onCoachChange={onCoachChange}
        attempt={attempted} outcome={evidence.success ? "correct" : "incorrect"} saving={saving} />
      <View style={{ width: "100%", maxWidth: 320 }}>
        <Button label={saving ? "Saving…" : "Continue"} disabled={saving} onPress={() => onContinue(evidence)} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  recallCard: { gap: 24, borderWidth: 2, borderRadius: 12 },
  recallPrompt: { fontSize: 24, lineHeight: 39, textAlign: "center", fontFamily: "Inter-Medium" },
  recallTranslation: { borderWidth: 1, borderStyle: "dashed", borderRadius: 12, padding: 16 },
  audioCard: { minHeight: 192, alignItems: "center", justifyContent: "center", gap: 20, borderWidth: 2, borderRadius: 12, padding: 24 },
  audioLabel: { fontFamily: "Inter-Medium" },
  checkAudio: { minHeight: 48, borderRadius: 12 },
  audioAction: { minHeight: 36, paddingVertical: 8 },
  transcription: { minHeight: 56, borderWidth: 1, borderRadius: 12, paddingHorizontal: 56, fontSize: 18,
    fontFamily: "Inter-Regular", textAlign: "center" },
  keyboard: { position: "absolute", right: 8, top: 6 },
  reconstructionHeading: { minHeight: 40, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  reconstructionInstruction: { flex: 1, minWidth: 0, gap: 8 },
  editable: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20,
    borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4 },
  editableLabel: { fontSize: 12, lineHeight: 16, fontFamily: "Inter-SemiBold" },
  sentenceBoard: { alignContent: "center", justifyContent: "center", gap: 8, borderWidth: 2, borderRadius: 12,
    boxShadow: "0 1px 3px #0d10131a, 0 1px 2px #0d101312" },
  sentenceHint: { position: "absolute", top: 14, left: 16, right: 16, fontSize: 12, lineHeight: 16,
    textAlign: "center", fontFamily: "Inter-Medium" },
  sentenceStart: { minWidth: 96, minHeight: 40, paddingHorizontal: 12, alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderStyle: "dashed", borderRadius: 16 },
  meaning: { borderRadius: 12, alignItems: "center", gap: 4, paddingVertical: 8 },
  bankLabel: { textAlign: "center", fontFamily: "Inter-Bold", fontSize: 11, lineHeight: 16, letterSpacing: 1.76, textTransform: "uppercase" },
  checkSentence: { minHeight: 44, borderRadius: 12, paddingVertical: 8 },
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

function TaskCoach({ task, learningProfileId, sessionId, attempt, outcome, saving, onCoachChange }:
  Pick<TaskProps, "task" | "learningProfileId" | "sessionId" | "saving" | "onCoachChange"> & {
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
    if (!onCoachChange || saving) return;
    onCoachChange({ request, expression: outcome === "correct" ? "happy" : outcome === "incorrect" ? "confused" : "thinking" });
    return () => onCoachChange(null);
  }, [onCoachChange, outcome, request, saving]);

  if (onCoachChange) return null;
  return <CoachButton learningProfileId={learningProfileId} {...request} label="Ask L2 about this task" disabled={saving} />;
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
