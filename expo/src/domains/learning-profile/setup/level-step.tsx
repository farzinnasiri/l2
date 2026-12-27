import { useEffect } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { Id } from '@backend/_generated/dataModel';
import type { L2Expression } from '@shared/sensory/model';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { levelBandId, levelName, overallLevelScore, type LearnerLevel } from '@shared/learning-profile/learner_level';
import { CHECK_STARTS, DONT_KNOW, MOST_CHECK_ITEMS } from '@shared/learning-profile/level_check/engine';
import { sampleQuestion } from '@shared/learning-profile/level_check/items';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { LevelScale } from './level-scale';
import { SpeakingL2 } from './speaking-l2';
import { ChoiceCard, Choices, SetupPage, useStage, useStageColors, type Progress } from './stage';
import { useLevelCheck, type LevelCheckAnswer } from './use-level-check';

const HOW_IT_SOUNDS: Record<LanguageCode, Record<LevelCheckAnswer, string>> = {
  it: { zero: 'Ciao!', words: 'Un caffè, per favore.', some: 'Ieri ho mangiato una pizza buonissima.', comfortable: 'Se me l’avessi detto prima, avrei cambiato programma.' },
  de: { zero: 'Hallo!', words: 'Einen Kaffee, bitte.', some: 'Gestern habe ich eine tolle Pizza gegessen.', comfortable: 'Hättest du es mir früher gesagt, hätte ich umgeplant.' },
  es: { zero: '¡Hola!', words: 'Un café, por favor.', some: 'Ayer comí una pizza buenísima.', comfortable: 'Si me lo hubieras dicho antes, habría cambiado de planes.' },
  fr: { zero: 'Salut !', words: 'Un café, s’il vous plaît.', some: 'Hier, j’ai mangé une super pizza.', comfortable: 'Si tu me l’avais dit plus tôt, j’aurais changé mes plans.' },
};
const WHAT_COMES_NEXT = {
  0: 'We start with the words you’ll use on day one.',
  1: 'You manage simple moments. Let’s make them last longer.',
  2: 'You get by on everyday things. Real chats are next.',
  3: 'You can hold your own. Let’s make it quicker.',
  4: 'You talk freely. Now for the finer points.',
  5: 'You’re at home in it. Let’s work on the nuances.',
  6: 'There’s not much left to teach. Let’s enjoy it.',
};
const STARTS = [{ id: 'zero' as const, label: 'Nothing yet', note: 'We start with hello' }, ...CHECK_STARTS];

export function LevelStep({ language, progress, ensureProfile, onBack, onDone, doneLabel = 'That’s me' }: {
  language: LanguageCode; progress?: Progress; ensureProfile: () => Promise<Id<'learningProfiles'>>;
  onBack?: () => void; onDone: () => void; doneLabel?: string;
}) {
  const { go } = useStage();
  const c = useStageColors();
  const {
    phase, start, setStart, item, belief, answers, picked, answer, retry, begin, level, text, setText, sendSample, skipSample, again, options, busy, error,
  } = useLevelCheck({ language, ensureProfile, onDone, go });
  const name = LANGUAGES[language].label;

  if (phase === 'question' && item && belief) {
    const understand = item.kind === 'understand';
    const face: L2Expression = picked === null ? 'neutral' : picked === 0 ? 'excited' : picked === DONT_KNOW ? 'winking' : 'playful';
    return <SetupPage field="sky" title={understand ? 'What does this mean?' : `How do you say this in ${name}?`}
      progress={progress && { ...progress, within: (answers.length + 1) / (MOST_CHECK_ITEMS + 1) }} onBack={again} error={error}
      action={error ? { label: 'Try again', onPress: retry, disabled: busy }
        : { label: 'I don’t know', onPress: () => answer(DONT_KNOW), disabled: picked !== null }} quietAction={!error}>
      <LevelScale score={overallLevelScore(belief.level)} spread={belief.spread} />
      <SpeakingL2 says={item.prompt} language={understand ? language : 'en'} expression={face} size={92} />
      <Choices label="Answers">
        {options.map(option => <ChoiceCard key={option.text} label={option.text}
          language={understand ? 'en' : language} selected={picked === option.choice} disabled={picked !== null}
          state={picked === null ? undefined : option.choice === 0 ? 'right' : option.choice === picked ? 'wrong' : undefined}
          onPress={() => answer(option.choice)} />)}
      </Choices>
    </SetupPage>;
  }

  if ((phase === 'writing' || phase === 'reading') && level) {
    const question = sampleQuestion(language, level.speaking);
    const waiting = phase === 'reading';
    return <SetupPage field="sky" title={waiting ? 'Reading what you wrote…' : `Now say something in ${name}`} progress={progress && { ...progress, within: 0.96 }}
      aside={waiting ? undefined : { label: 'Skip', onPress: skipSample }}
      action={{ label: 'Send', onPress: sendSample, disabled: waiting || text.trim().length < 4 }}>
      <SpeakingL2 says={question.text} translation={question.english} language={language}
        expression={waiting ? 'thinking' : 'happy'} doing={waiting ? 'thinking' : 'listening'} size={92} />
      <TextInput accessibilityLabel="Your answer" placeholder="A sentence or two. Mistakes are useful." placeholderTextColor={c.cardQuiet}
        value={text} onChangeText={setText} editable={!waiting} multiline maxLength={600} autoCorrect={false} spellCheck={false}
        style={[styles.input, { backgroundColor: c.card, color: c.cardInk }]} />
    </SetupPage>;
  }

  if (phase === 'result') return <LevelResult progress={progress} onAgain={again} onDone={onDone} doneLabel={doneLabel} kept={level} />;

  return <SetupPage field="sky" title={`How much ${name} do you have?`} progress={progress && { ...progress, within: start ? 0.08 : 0 }}
    note={start && start !== 'zero' ? 'I’ll ask up to ten quick things to find the exact spot.' : undefined}
    onBack={onBack} error={error}
    action={{ label: start && start !== 'zero' ? 'Find my level' : 'Continue', onPress: begin, disabled: !start || busy }}>
    <SpeakingL2 says={start ? HOW_IT_SOUNDS[language][start] : undefined} language={language} expression={start ? 'happy' : 'neutral'} />
    <Choices label={`Your ${name}`}>
      {STARTS.map(option => <ChoiceCard key={option.id} label={option.label} note={option.note} selected={start === option.id}
        onPress={() => setStart(option.id)} />)}
    </Choices>
  </SetupPage>;
}

function LevelResult({ kept, progress, onAgain, onDone, doneLabel }: {
  kept: LearnerLevel | null; progress?: Progress; onAgain: () => void; onDone: () => void; doneLabel: string;
}) {
  const play = useInteractionSound();
  const level = useL2().profile?.level ?? kept;
  useEffect(() => play('hero.complete'), [play]);
  if (!level) return null;
  const score = overallLevelScore(level);
  return <SetupPage field="sky" title={levelName(score)} progress={progress}
    note="I can’t hear you yet, so this comes from your answers."
    aside={{ label: 'Redo', onPress: onAgain }} action={{ label: doneLabel, onPress: onDone }}>
    <SpeakingL2 says={WHAT_COMES_NEXT[levelBandId(score)]} expression="excited" size={120} />
    <View style={styles.result}>
      <LevelScale label="Understanding" score={level.understanding} spread={14} />
      <LevelScale label="Speaking and writing" score={level.speaking} spread={14} bands />
    </View>
  </SetupPage>;
}

const styles = StyleSheet.create({
  input: { minHeight: 116, maxHeight: 180, borderRadius: 22, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 16,
    fontFamily: 'Inter-Medium', fontSize: 18, lineHeight: 25, textAlignVertical: 'top' },
  result: { gap: 18 },
});
