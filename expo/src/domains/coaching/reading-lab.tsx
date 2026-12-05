import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Doc, Id } from '@backend/_generated/dataModel';
import { Bookmark, BookOpen, Check, ChevronRight, Compass, ExternalLink, Languages, Maximize2, Minimize2, Newspaper, PenLine, Sparkles, X } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Button, Card, Field, IconButton, Label, useColors } from '@/components/ui';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { ADJACENT_TOPICS } from '@shared/reading/lab/topics';
import { INTEREST_AREA_LABELS } from '@shared/learning-profile/profile_options';
import { readingLabPreviousStage, readingLabProgress, type ReadingLabSetupStage } from '@/domains/reading/lab/setup';
import type { LearningActivityLaunch } from '@/domains/coaching/learning-activity-entry';

type ReadingActivityLaunch = Extract<LearningActivityLaunch, { kind: 'reading_lab' }>;
import { Sheet } from '@/components/sheet';
import { captureReadingLabInteraction } from '@/domains/reading/reading-lab-observability';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { motionTiming } from '@/theme/motion';
import { ReadingText } from '@/domains/reading/reading-text';
import { paragraphSentences } from '@/domains/reading/reading-position';
import { ReadingNarrationControls, useReadingNarration } from '@/domains/reading/reading-narration';
import { ReadingReflection } from '@/domains/reading/reading-reflection';
import { FEATURES } from '@shared/features';
import { CoachFace } from './coach-face';
import { LatestCoachTurn, useCoachTranscript } from './coach-transcript';
import { useStructuredOperation } from './structured-session-state';
import { Choice, Options, SetupActions, SetupHeading, SetupStage, StructuredError, styles as structuredStyles } from './structured-ui';
import { newClientTurnId, type CoachMessage, type CoachSession } from './use-coach-conversation';

const generateReading = api.domains.reading.lab_actions_interface.generate;
type ReadingRequest = FunctionArgs<typeof generateReading>;
const FORMATS = [['essay', 'Essay', 'Reflective argument'], ['article', 'Article', 'Explainer'], ['dialogue', 'Dialogue', 'Conversation'], ['letter', 'Letter', 'Personal note']] as const;
const LENGTHS = [['short', 'Short', '2 min read'], ['medium', 'Medium', '4 min read'], ['long', 'Long', '7 min read']] as const;
const NEWS_REGIONS = { it: 'Italy', de: 'Germany', es: 'Spain', fr: 'France' } as const;
const DIFFICULTIES = [['simple', 'Simple', 'Stays at your level'], ['adaptive', 'Adaptive', 'A small stretch'], ['challenge', 'Challenge', 'Pushes further']] as const;

const generationSteps = [
  ['queued', 'Checking profile'],
  ['planning', 'Shaping idea'],
  ['drafting', 'Writing draft'],
  ['reviewing', 'Reviewing'],
  ['structuring', 'Preparing reader'],
] as const;

type Topic = { label: string; source: ReadingRequest['topicSource']; area?: string };

export function ReadingLabSetup({ learningProfileId, session, article, allowed, onSession, interestAreas, preset, activityId, onExit }: {
  learningProfileId: Id<'learningProfiles'>;
  session?: CoachSession | null;
  article?: Doc<'readingLabPieces'> | null;
  allowed: boolean;
  onSession: (id: Id<'coachSessions'>) => void;
  interestAreas?: string[];
  preset?: ReadingActivityLaunch;
  activityId?: Id<'masteryMissions'>;
  onExit?: () => void;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const localRegion = NEWS_REGIONS[profile?.learningLanguage ?? 'it'];
  const regionOptions = [{ id: localRegion, label: localRegion }, { id: 'World', label: 'World' }];
  const create = useMutation(api.domains.coaching.interface.createGeneral);
  const generate = useAction(generateReading);
  const initial = article?.request ?? preset;
  const [stage, setStage] = useState<ReadingLabSetupStage>(article && article.status !== 'ready' ? 'generating' : initial ? 'review' : 'choice');
  const [topics] = useState<Topic[]>(() => {
    const areas = interestAreas?.length ? interestAreas : ['philosophy', 'news_events', 'work_office'];
    const related = areas.flatMap(area => (ADJACENT_TOPICS[area] ?? []).map(label => ({ label, source: 'adjacent' as const, area })));
    for (let index = related.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [related[index], related[other]] = [related[other], related[index]];
    }
    return [
      ...areas.slice(0, 4).map(area => ({ label: INTEREST_AREA_LABELS[area]?.label ?? area.replaceAll('_', ' '), source: 'interest' as const, area })),
      ...related.slice(0, 6),
    ];
  });
  const [topic, setTopic] = useState<Topic | null>(initial?.topic
    ? { label: initial.topic, source: initial.topicSource, area: article?.request.domainId ?? preset?.interestAreaId } : topics[0] ?? null);
  const [newsRegion, setNewsRegion] = useState<string>(article?.request.newsRegion ?? localRegion);
  const [newsFocus, setNewsFocus] = useState(article?.request.topicSource === 'news' && article.request.topic !== 'Top stories'
    ? article.request.topic : '');
  const isNews = topic?.source === 'news';
  const [format, setFormat] = useState<ReadingRequest['format']>(initial?.format ?? 'essay');
  const effectiveFormat = isNews ? 'article' : format;
  const [length, setLength] = useState<ReadingRequest['length']>(initial?.length ?? 'medium');
  const [difficulty, setDifficulty] = useState<ReadingRequest['difficulty']>(initial?.difficulty ?? 'adaptive');
  const [generating, setGenerating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<ReadingRequest | null>(null);
  const generated = useQuery(api.domains.reading.lab_interface.getForConversation, stage === 'generating' && submitted
    ? { generalConversationId: submitted.generalConversationId } : 'skip');
  const generation = submitted ? generated?.clientRequestId === submitted.clientRequestId ? generated : undefined : article;
  const reportedFailure = failure ?? (!generating && generation?.status === 'failed' ? 'Your choices are still here. Try again.' : null);
  const opened = useRef<Id<'coachSessions'> | null>(null);
  const request = useRef<ReadingRequest | null>(null);
  const liveSession = useRef<CoachSession | null>(null);
  const flight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const setupProgress = readingLabProgress(stage);
  const progress = isNews && setupProgress
    ? { steps: ['Topic', 'Length', 'Difficulty', 'Review'], activeStep: setupProgress.activeStep - 1 }
    : setupProgress;

  useEffect(() => {
    const active = session ?? liveSession.current;
    if (stage !== 'generating' || generation?.status !== 'ready' || !active || opened.current === active.id) return;
    opened.current = active.id;
    onSession(active.id);
  }, [generation?.status, onSession, session, stage]);

  async function start() {
    const selectedTopic = isNews ? newsFocus.trim() || undefined : topic?.label.trim();
    if ((!selectedTopic && !isNews) || !allowed || flight.current) return;
    flight.current = true;
    setGenerating(true);
    setFailure(null);
    setStage('generating');
    try {
      let active = session ?? liveSession.current;
      if (!active) {
        active = await create({ learningProfileId });
        if (!mounted.current) return;
        liveSession.current = active;
      }
      if (!active.generalConversationId) throw new Error('Reading Lab requires a conversation');
      const prior = request.current;
      const source = topic?.source ?? 'custom';
      const region = isNews ? newsRegion : undefined;
      const sameRequest = !(isNews && generation?.status === 'failed')
        && prior?.generalConversationId === active.generalConversationId && prior.topic === selectedTopic
        && prior.format === effectiveFormat && prior.length === length && prior.difficulty === difficulty
        && prior.topicSource === source && prior.interestAreaId === topic?.area && prior.newsRegion === region;
      const payload = {
        generalConversationId: active.generalConversationId, topic: selectedTopic, topicSource: source, interestAreaId: topic?.area,
        learningActivityId: activityId,
        format: effectiveFormat, length, difficulty, newsRegion: region, clientRequestId: sameRequest ? prior.clientRequestId : newClientTurnId(),
      };
      request.current = payload;
      setSubmitted(payload);
      const result = await runWithOneTransientRetry(() => generate(payload));
      if (!result || result.status === 'failed') {
        if (isNews && result?.status === 'failed') request.current = null;
        throw new Error('Reading Lab generation failed');
      }
      if (mounted.current && result.status === 'ready' && opened.current !== active.id) {
        opened.current = active.id;
        onSession(active.id);
      }
    } catch (reason) {
      const detail = reason && typeof reason === 'object' && 'data' in reason && typeof reason.data === 'string' ? reason.data : '';
      if (mounted.current) setFailure(isNews && detail.includes('daily limit')
        ? 'You’ve reached today’s limit of three news readings. Try a story or come back tomorrow.'
        : 'Your choices are still here. Try generating this reading again.');
    } finally {
      flight.current = false;
      if (mounted.current) setGenerating(false);
    }
  }

  function surprise() {
    const related = topics.filter(item => item.source === 'adjacent');
    const pool = related.length ? related : topics;
    const chosen = {
      topic: pool[Math.floor(Math.random() * pool.length)] ?? { label: 'Everyday life', source: 'interest' as const },
      format: FORMATS[Math.floor(Math.random() * FORMATS.length)][0],
      length: LENGTHS[Math.floor(Math.random() * LENGTHS.length)][0],
      difficulty: 'adaptive' as const,
    };
    setTopic(chosen.topic);
    setFormat(chosen.format);
    setLength(chosen.length);
    setDifficulty(chosen.difficulty);
    setStage('review');
  }

  if (stage === 'generating') {
    const current = Math.max(0, generationSteps.findIndex(([status]) => status === generation?.status));
    return <SetupStage stage={stage}>
      <SetupHeading>{reportedFailure ? 'Couldn’t create the reading' : 'L2 is writing your Reading'}</SetupHeading>
      {reportedFailure ? <>
        <StructuredError message={reportedFailure} />
        <SetupActions label="Try again" onBack={() => { setFailure(null); setStage('review'); }}
          onContinue={() => void start()} disabled={!allowed} />
      </> : <>
        <ActivityIndicator color={colors.accent} />
        <View accessibilityRole="progressbar" accessibilityLabel={generationSteps[current][1]}
          accessibilityValue={{ min: 0, max: generationSteps.length, now: current + 1 }} style={styles.choiceGroup}>
          {generationSteps.map(([status, label], index) => <Label key={status}
            color={index === current ? colors.accent : colors.muted}>
            {index < current ? '✓  ' : ''}{label}
          </Label>)}
        </View>
      </>}
    </SetupStage>;
  }

  const nextStage = { format: 'topic', topic: 'length', length: 'support', support: 'review' } as const;

  const selectedFormat = FORMATS.find(item => item[0] === effectiveFormat);
  const selectedLength = LENGTHS.find(item => item[0] === length);
  function chooseNews() {
    setTopic({ source: 'news', label: 'Today’s News' });
    setStage('topic');
  }

  function back() {
    if (isNews && stage === 'topic') { setStage('choice'); return; }
    const previous = readingLabPreviousStage(stage);
    setStage(previous === 'exit' ? 'choice' : previous);
  }

  return <SetupStage stage={stage} progress={progress} onExit={onExit}>
    {stage === 'choice' && <>
      <SetupHeading>New reading</SetupHeading>
      <View style={structuredStyles.introChoices}>
        <Choice icon={Sparkles} primary label="Surprise me" disabled={!allowed} onPress={surprise} />
        <Choice icon={PenLine} label="I'll choose" detail="You pick everything" onPress={() => {
          if (isNews) setTopic(topics[0] ?? null);
          setStage('format');
        }} />
        {FEATURES.READING_LAB_NEWS_ENABLED && <Choice icon={Newspaper} label="Today’s News" onPress={chooseNews} />}
      </View>
    </>}
    {stage === 'format' && <Choices title="Format" options={FORMATS} value={format} onSelect={setFormat} />}
    {stage === 'topic' && isNews && <>
      <SetupHeading>Today’s News</SetupHeading>
      <Options options={regionOptions} value={newsRegion} onChange={setNewsRegion} />
      <Field label="News focus (optional)" placeholder="e.g. Serie A or Culture" value={newsFocus} onChangeText={setNewsFocus} maxLength={100} />
    </>}
    {stage === 'topic' && !isNews && <>
      <SetupHeading>Topic</SetupHeading>
      {FEATURES.READING_LAB_NEWS_ENABLED && <Choice icon={Newspaper} label="Today’s News" onPress={chooseNews} />}
      {(['interest', 'adjacent'] as const).map(source => {
        const group = topics.filter(item => item.source === source);
        return group.length > 0 && <View key={source} style={styles.choiceGroup}>
          <Label variant="caption">{source === 'interest' ? 'Interests' : 'Related'}</Label>
          <View style={styles.choices}>{group.map(item => <Choice key={`${item.area}:${item.label}`} label={item.label}
            selected={topic?.label === item.label && topic.source === item.source} onPress={() => setTopic(item)} />)}</View>
        </View>;
      })}
      <Field label="Your idea" placeholder="Or write your own topic" value={topic?.source === 'custom' ? topic.label : ''}
        onChangeText={label => setTopic(label ? { label, source: 'custom' } : topics[0] ?? null)} maxLength={500} />
    </>}
    {stage === 'length' && <Choices title="Length" options={LENGTHS} value={length} onSelect={setLength} />}
    {stage === 'support' && <Choices title={isNews ? 'Difficulty' : 'Support'} options={DIFFICULTIES} value={difficulty} onSelect={setDifficulty} />}
    {stage === 'review' && <>
      <SetupHeading>{isNews ? `Today’s News · ${newsRegion}` : `${format === 'essay' || format === 'article' ? 'An' : 'A'} ${format} on ${topic?.label.trim() || 'your topic'}`}</SetupHeading>
      {isNews && !!newsFocus.trim() && <Label>{newsFocus.trim()}</Label>}
      {!isNews && <Label>Format · {selectedFormat?.[1]}</Label>}
      <Label>Length · {selectedLength?.[1]} · {selectedLength?.[2]}</Label>
      <Label>{isNews ? 'Difficulty' : 'Support'} · {DIFFICULTIES.find(item => item[0] === difficulty)?.[1]}</Label>
    </>}
    {!allowed && <Label variant="muted">Reading Lab isn’t available right now.</Label>}
    {stage === 'review' && <SetupActions label="Start"
      onBack={preset ? undefined : back} disabled={!allowed || !topic?.label.trim()} onContinue={() => void start()} />}
    {(stage === 'format' || stage === 'topic' || stage === 'length' || stage === 'support') &&
      <SetupActions onBack={back} disabled={stage === 'topic' && !topic?.label.trim()}
        label={stage === 'support' ? 'Review' : 'Continue'} onContinue={() => setStage(nextStage[stage])} />}
  </SetupStage>;
}

function Choices<T extends string>({ title, options, value, disabled, onSelect }: {
  title: string;
  options: readonly (readonly [T, string, string?])[];
  value?: T;
  disabled?: boolean;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.choiceGroup}>
      <SetupHeading>{title}</SetupHeading>
      <View style={styles.choices}>
        {options.map(([id, label, detail]) => <Choice key={id} label={label} detail={detail} selected={id === value} disabled={disabled} onPress={() => onSelect(id)} />)}
      </View>
    </View>
  );
}

export type ReadingLabPassage = { text: string; context: string };

export function ReadingLabArticle({ article, onDiscuss, onExit, onFocusChange, onGlossChange, onFollow, orientationInDock }: {
  article: Doc<'readingLabPieces'>;
  onDiscuss?: (passage?: ReadingLabPassage) => void;
  orientationInDock?: boolean;
  onExit?: () => void;
  onFocusChange?: (focused: boolean) => void;
  onGlossChange?: (open: boolean) => void;
  onFollow?: (element: ComponentRef<typeof View>) => void;
}) {
  const colors = useColors();
  const wide = useWindowDimensions().width >= 640;
  const play = useInteractionSound();
  const { profile } = useL2();
  const startReading = useMutation(api.domains.reading.lab_interface.startReading);
  const markRead = useMutation(api.domains.reading.lab_interface.markRead);
  const recordComprehension = useMutation(api.domains.reading.lab_interface.recordComprehension);
  const savedTerms = useQuery(api.domains.reading.gloss_interface.listSavedTermIds, article.consumedAt ? { readingLabSessionId: article._id } : 'skip');
  const flight = useRef(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [translations, setTranslations] = useState(false);
  const [orientationOpen, setOrientationOpen] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [estimate, setEstimate] = useState(article.comprehensionEstimate);
  const [supportNeeded, setSupportNeeded] = useState(false);
  const [focused, setFocused] = useState(false);
  const started = Boolean(article.startedReadingAt);
  const paragraphs = useMemo(() => article.paragraphs ?? [], [article.paragraphs]);
  const sentences = useMemo(() => paragraphs.flatMap(paragraphSentences), [paragraphs]);
  const [position, setPosition] = useState(0);
  const narration = useReadingNarration({ sentences, language: profile?.learningLanguage ?? 'it', translations, onPosition: setPosition });
  const title = article.title || article.topic || 'Reading Lab';
  const canListen = FEATURES.TTS_ENABLED && sentences.length > 0;
  const orientation = article.orientation;
  const showOrientation = orientation && (!started || orientationOpen);

  async function update(work: () => Promise<unknown>, failure: string) {
    if (flight.current) return;
    flight.current = true;
    setWorking(true);
    setError(null);
    try { await work(); }
    catch { setError(failure); play('notification.warning'); }
    finally { flight.current = false; setWorking(false); }
  }

  function begin() {
    void update(async () => {
      await startReading({ id: article._id });
      play('overlay.open');
    }, 'Couldn’t open the reading.');
  }

  function finishReading() {
    void update(async () => {
      await markRead({ id: article._id });
      narration.stop();
      setEstimate(article.comprehensionEstimate);
      setReflectionOpen(true);
      play('hero.complete');
    }, 'Couldn’t save your reading progress.');
  }

  function saveReflection() {
    if (!estimate) return;
    void update(async () => {
      const result = await recordComprehension({ id: article._id, estimate });
      play('interaction.confirm');
      setReflectionOpen(false);
      if (result.recommendedAction === 'reread_with_support') {
        narration.stop();
        setTranslations(true);
        setSupportNeeded(true);
        captureReadingLabInteraction(article._id, 'reflection_support', { 'reading.comprehension_estimate': estimate });
      } else {
        onExit?.();
      }
    }, 'Couldn’t save this reflection.');
  }

  function closeReflection(withSound = false) {
    if (working) return;
    setError(null);
    setReflectionOpen(false);
    if (withSound) play('overlay.close');
    onExit?.();
  }

  function toggleFocus() {
    const next = !focused;
    captureReadingLabInteraction(article._id, next ? 'focus_enter' : 'focus_exit');
    play(next ? 'overlay.expand' : 'overlay.collapse');
    setFocused(next);
    onFocusChange?.(next);
  }

  function toggleOrientation() {
    if (!orientationOpen) captureReadingLabInteraction(article._id, 'orientation_open');
    play(orientationOpen ? 'overlay.collapse' : 'overlay.expand');
    setOrientationOpen(!orientationOpen);
  }

  return <View style={styles.reading}>
    {orientation && !started ? <Card style={styles.readerIntro}>
      <BookOpen color={colors.accent} size={24} />
      <Label variant="title" style={styles.introTitle}>{title}</Label>
      <ReadingLabLibraryControls article={article} />
      <Label variant="muted" style={styles.introTitle}>Start with L2’s short orientation. The reading will open when you are ready.</Label>
      <Button label={working ? 'Opening…' : 'Open reading'} disabled={working} onPress={begin} />
      <StructuredError message={error} />
    </Card> : <Card style={styles.article}>
      <View style={[styles.readerHeader, { borderColor: colors.border }]}>
        {wide && <View style={styles.readerTitle}>
          <BookOpen color={colors.accent} size={16} />
          <Label variant="caption">Reading</Label>
        </View>}
        <View style={styles.readerControls}>
          {canListen && <ReadingNarrationControls narration={narration} position={position} sentences={sentences} />}
          <IconButton icon={Languages} label={translations ? 'Hide translation' : 'Show translation'}
            selected={translations} onPress={() => { play('interaction.toggle'); setTranslations(!translations); }} />
          {onFocusChange && <IconButton icon={focused ? Minimize2 : Maximize2}
            label={focused ? 'Exit reading focus' : 'Enter reading focus'} selected={focused} onPress={toggleFocus} />}
        </View>
      </View>
      <View style={[styles.articleContent, wide && styles.articleContentWide,
        orientationInDock && !focused && (wide ? styles.workspaceArticleWide : styles.workspaceArticle)]}>
        <View style={styles.articleHeading}>
          <Label variant="title" style={[styles.articleTitle, wide && styles.articleTitleWide]}>{title}</Label>
          <ReadingLabLibraryControls article={article} />
        </View>
        <ReadingText paragraphs={paragraphs} readingLabSessionId={article._id} learningProfileId={article.learningProfileId}
          startIndex={0} activeIndex={narration.playback?.cursor.index} translated={translations} variant="article"
          onPlay={canListen ? narration.playFrom : undefined} onFollow={onFollow} onSelect={narration.stop} onGlossChange={onGlossChange}
          onDiscuss={onDiscuss && (passage => {
            captureReadingLabInteraction(article._id, 'ask_l2');
            onDiscuss(passage);
          })} />
        {!reflectionOpen && <StructuredError message={error} />}
        {supportNeeded && <Card variant="quiet" style={styles.choiceGroup}>
          <Label variant="heading">Translations are on for a supported second pass.</Label>
          <Label variant="muted">Read again at your pace, or replay the piece from the beginning.</Label>
          {canListen && <Button label="Replay reading" variant="secondary"
            onPress={() => { setSupportNeeded(false); narration.playFrom(0); }} />}
        </Card>}
        <View style={[styles.completion, { borderColor: colors.border }]}>
          {article.consumedAt ? !reflectionOpen && <View style={styles.completionActions}>
            {savedTerms && savedTerms.length > 0 && (
              <Button label={`Practice saved terms (${savedTerms.length})`} variant="secondary" disabled={working}
                onPress={() => {
                  captureReadingLabInteraction(article._id, 'practice_saved_terms', { 'practice.term_count': savedTerms.length });
                  router.push({ pathname: '/practice', params: { terms: savedTerms.slice(0, 5).join(',') } });
                }} />
            )}
            <Button label="Done" style={styles.readingDone} disabled={working} onPress={() => {
              narration.stop();
              setError(null); setEstimate(article.comprehensionEstimate); setReflectionOpen(true);
            }} />
          </View> : <Button label={working ? 'Saving…' : 'Mark as read'} icon={Check} style={styles.markRead} disabled={working} onPress={finishReading} />}
        </View>
      </View>
    </Card>}
    {!focused && !orientationInDock && <View style={styles.choices}>
      {orientation && started && <Button label={orientationOpen ? 'Hide orientation' : 'Before you read'} selected={orientationOpen}
        variant="ghost" onPress={toggleOrientation} />}
      {onDiscuss && (started || !orientation) && <Button label="Discuss with L2" variant="ghost" onPress={() => {
        narration.stop(); onDiscuss();
      }} />}
      {!onExit && <Button label="Open in reader" variant="ghost" onPress={() => router.push({
        pathname: '/reading/[id]', params: { id: article._id, kind: 'lab' },
      })} />}
    </View>}
    {!orientationInDock && showOrientation && !focused && <Card style={styles.choiceGroup}>
      <View style={styles.readerTitle}>
        <BookOpen color={colors.accent} size={20} />
        <Label variant="heading">Before you read</Label>
      </View>
      <Label>{orientation.targetLanguage}</Label>
      <Label variant="muted">{orientation.english}</Label>
    </Card>}
    <Sheet open={reflectionOpen} title="How clear did it feel?" onClose={() => closeReflection()} dismissible={!working} variant="dialog" maxWidth={576} sound={false}>
      <ReadingReflection value={estimate} disabled={working} onChange={next => {
        if (next === estimate) return;
        play('interaction.subtle');
        setEstimate(next);
      }} />
      <StructuredError message={error} />
      <View style={styles.reflectionActions}>
        <Button label="Not now" variant="ghost" disabled={working} onPress={() => closeReflection(true)} />
        <Button label={working ? 'Saving…' : 'Done'} disabled={working || !estimate} onPress={saveReflection} />
      </View>
    </Sheet>
  </View>;
}

const panelTiming = motionTiming('surface');
const discussionIn = FadeIn.duration(panelTiming.duration).easing(panelTiming.easing).reduceMotion(ReduceMotion.Never);
const discussionOut = FadeOut.duration(motionTiming('press').duration).reduceMotion(ReduceMotion.Never);

function ReadingLabLibraryControls({ article }: { article: Doc<'readingLabPieces'> }) {
  const colors = useColors();
  const toggle = useMutation(api.domains.reading.library_interface.toggleSaveLabPiece);
  const save = useStructuredOperation();
  const links = useStructuredOperation();
  const saved = article.savedAt != null;

  return <View style={styles.articleHeading}>
    {!!article.newsSources?.length && <View style={[styles.provenance, { borderColor: colors.border }]}>
      <Label variant="caption">Adapted for your level{article.newsAsOfDate ? ` · As of ${article.newsAsOfDate}` : ''}</Label>
      <View style={styles.choices}>{article.newsSources.map(source =>
        <Pressable key={source.url} accessibilityRole="link" accessibilityLabel={`${source.publisher} — ${source.title}`}
          disabled={links.busy} style={styles.sourceLink} onPress={() => void links.run(async () => {
            if (new URL(source.url).protocol !== 'https:') throw new Error('Unsupported link protocol');
            await Linking.openURL(source.url);
          }, 'Couldn’t open the source link.')}>
          <Label variant="caption" color={colors.accent}>{source.publisher}</Label>
          <ExternalLink size={12} color={colors.accent} />
        </Pressable>)}</View>
      <StructuredError message={links.error} />
    </View>}
    <Button label={saved ? 'Saved' : 'Save to Library'} icon={saved ? Check : Bookmark} selected={saved}
      variant="secondary" style={styles.saveReading} disabled={save.busy}
      onPress={() => void save.run(() => toggle({ id: article._id }), 'Couldn’t update your Library. Try again.')} />
    <StructuredError message={save.error} />
  </View>;
}

export function ReadingLabDiscussion({ articleId, open, onToggle, onQuickAction, passage, onClearPassage, disabled,
  messages, hasMessages, children, article }: {
  articleId: Id<'readingLabPieces'>;
  article?: Doc<'readingLabPieces'>;
  open: boolean;
  onToggle: () => void;
  onQuickAction: (prompt: 'Explain this' | 'Say it more simply' | 'What happened here?') => void;
  passage?: ReadingLabPassage | null;
  onClearPassage: () => void;
  disabled: boolean;
  messages: CoachMessage[];
  hasMessages: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const { height, width } = useWindowDimensions();
  const compact = width < 640;
  const [cueEngaged, setCueEngaged] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const { follow, away, unread, scrollProps } = useCoachTranscript(scroller, messages, open, articleId);

  const orientation = article?.orientation;
  const needsOrientation = Boolean(orientation && !article?.startedReadingAt);
  const [orientationOpen, setOrientationOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startFlight = useRef(false);
  const startReading = useMutation(api.domains.reading.lab_interface.startReading);
  const showOrientation = Boolean(orientation && (needsOrientation || orientationOpen));
  const cue = open ? 'Close discussion' : hasMessages ? 'Continue with L2' : 'Ask L2 about this reading';

  useEffect(() => {
    if (needsOrientation) captureReadingLabInteraction(articleId, 'orientation_open');
  }, [articleId, needsOrientation]);

  async function beginReading() {
    if (startFlight.current) return;
    startFlight.current = true;
    setStarting(true);
    setStartError(null);
    try {
      await startReading({ id: articleId });
      setOrientationOpen(false);
      play('navigation.forward');
    } catch {
      setStartError('Couldn’t open the reading.');
      play('notification.warning');
    } finally {
      startFlight.current = false;
      setStarting(false);
    }
  }

  return <View style={styles.choiceGroup}>
    {showOrientation && orientation && <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled"
      style={[styles.orientationPanel, { maxHeight: Math.min(280, height * 0.45), borderColor: colors.border, backgroundColor: colors.background }]}
      contentContainerStyle={styles.choiceGroup}>
      <View style={styles.readerTitle}><BookOpen size={16} color={colors.accent} /><Label variant="heading">Before you read</Label></View>
      <Label>{orientation.targetLanguage}</Label>
      <Label variant="muted">{orientation.english}</Label>
      {needsOrientation && <Button label={starting ? 'Opening…' : 'Start reading'} disabled={starting} onPress={() => void beginReading()} />}
      <StructuredError message={startError} />
    </ScrollView>}
    {open && !showOrientation && <Animated.View entering={discussionIn} exiting={discussionOut} style={[styles.discussion, {
      height: Math.max(144, Math.min(height * 0.4, 320)), borderColor: colors.border, backgroundColor: colors.background,
    }]}>
      {passage && <View style={styles.readerTitle}>
        <Label numberOfLines={1} variant="caption" style={styles.title}>{passage.text}</Label>
        <IconButton icon={X} label="Clear selected passage" onPress={onClearPassage} />
      </View>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.choices}
        style={styles.promptRow}>
        {(['Explain this', 'Say it more simply', 'What happened here?'] as const).map(prompt =>
          <Button key={prompt} label={prompt} variant="secondary" disabled={disabled} onPress={() => {
            captureReadingLabInteraction(articleId, 'quick_action', { 'quick_action.prompt': prompt });
            follow();
            onQuickAction(prompt);
          }} />)}
      </ScrollView>
      <View style={styles.discussionScroll}>
        <ScrollView ref={scroller} nestedScrollEnabled keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.choiceGroup} {...scrollProps}>
          {!hasMessages && <View style={styles.choiceGroup}>
            <Label variant="heading">Talk through the reading</Label>
            <Label variant="muted">Ask about a phrase, an idea, or tell L2 what you think.</Label>
          </View>}
          {children}
        </ScrollView>
        {away && <LatestCoachTurn unread={unread} onPress={() => follow(true)} />}
      </View>
    </Animated.View>}
    <View style={[styles.discussionRail, compact && styles.discussionRailCompact, { borderBottomColor: colors.border + '8c' }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={cue} aria-expanded={open && !showOrientation}
        disabled={needsOrientation} style={styles.readerTitle} onHoverIn={() => setCueEngaged(true)} onHoverOut={() => setCueEngaged(false)}
        onFocus={() => setCueEngaged(true)} onBlur={() => setCueEngaged(false)} onPress={() => {
          setOrientationOpen(false);
          if (open && showOrientation) return;
          if (!open) follow();
          onToggle();
        }}>
        <View style={[styles.discussionFace, { borderColor: colors.accent + '40' }]}>
          <CoachFace size={36} expression="happy" />
        </View>
        {(open || cueEngaged) && <View style={[styles.discussionPill, { borderColor: colors.accent + '33' }]}>
          <Label style={styles.discussionCue}>{cue}</Label><ChevronRight size={14} color={colors.accent} />
        </View>}
      </Pressable>
      {orientation && <Pressable accessibilityRole="button" aria-expanded={showOrientation} disabled={needsOrientation}
        style={[styles.discussionPill, compact && styles.orientationCompact, {
          borderColor: showOrientation ? colors.accent + '66' : colors.border,
          backgroundColor: showOrientation ? colors.accentSoft : undefined,
        }]}
        onPress={() => {
          if (!orientationOpen) captureReadingLabInteraction(articleId, 'orientation_open');
          play(orientationOpen ? 'overlay.collapse' : 'overlay.expand');
          setOrientationOpen(!orientationOpen);
        }}>
        <Compass size={14} color={showOrientation ? colors.accent : colors.muted} />
        <Label variant="caption" style={[styles.discussionCue, compact && styles.orientationLabelCompact]}>Before you read</Label>
      </Pressable>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  orientationPanel: { flexGrow: 0, borderWidth: 1, borderRadius: 16, padding: 12 },
  setup: { gap: 16, paddingVertical: 24 },
  choiceGroup: { gap: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  reading: { gap: 16 },
  articleHeading: { gap: 12 },
  provenance: { gap: 2, borderTopWidth: 1, paddingTop: 10 },
  sourceLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  saveReading: { alignSelf: 'flex-start' },
  article: { borderRadius: 32, padding: 0, overflow: 'hidden' },
  readerIntro: { borderRadius: 32, minHeight: 384, padding: 24, gap: 16, alignItems: 'center', justifyContent: 'center' },
  introTitle: { maxWidth: 448, textAlign: 'center' },
  readerHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 8 },
  readerTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  readerControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', flex: 1, gap: 4 },
  articleContent: { gap: 28, paddingHorizontal: 20, paddingTop: 32, paddingBottom: 54 },
  articleContentWide: { paddingHorizontal: 40, paddingTop: 48, paddingBottom: 64 },
  workspaceArticle: { paddingBottom: 88 },
  workspaceArticleWide: { paddingBottom: 126 },
  articleTitle: { fontFamily: 'Inter-Bold', fontSize: 32, lineHeight: 35, letterSpacing: -1.12 },
  articleTitleWide: { fontSize: 40, lineHeight: 43, letterSpacing: -1.4 },
  completion: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 24, marginTop: 48 },
  completionActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  reflectionActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  title: { flex: 1 },
  discussion: { borderWidth: 1, padding: 8, borderRadius: 16, gap: 8 },
  markRead: { borderRadius: 24 },
  readingDone: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 24, borderRadius: 18 },
  discussionRail: { minHeight: 69, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  discussionRailCompact: { flexDirection: 'column', alignItems: 'flex-start', paddingHorizontal: 12, gap: 10 },
  discussionFace: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  discussionPill: { minHeight: 36, paddingHorizontal: 10, borderWidth: 1, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 4 },
  orientationCompact: { alignSelf: 'flex-end' },
  discussionCue: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  orientationLabelCompact: { fontSize: 11 },
  discussionScroll: { flex: 1, minHeight: 0 },
  promptRow: { flexGrow: 0, flexShrink: 0 },
});
