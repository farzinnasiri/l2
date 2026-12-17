import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Doc, Id } from '@backend/_generated/dataModel';
import { Bookmark, BookOpen, Check, ChevronRight, Clock3, Compass, ExternalLink, Globe, Languages, Maximize2, Minimize2, MessageCircle, Newspaper, PenLine, RotateCcw, SlidersHorizontal, X } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Button, Card, IconButton, Label, useColors } from '@/components/ui';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { ADJACENT_TOPICS } from '@shared/reading/lab/topics';
import { INTEREST_AREA_LABELS } from '@shared/learning-profile/profile_options';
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
import { ReadingReflection, readingEstimateLabel } from '@/domains/reading/reading-reflection';
import { CoachFace } from './coach-face';
import { LatestCoachTurn, useCoachTranscript } from './coach-transcript';
import { useStructuredOperation } from './structured-session-state';
import { difficultyChoices, PracticeCreation, PracticeProposal, ProposalArt, ProposalChooser, ProposalSetting, proposalStyles } from './practice/proposal';
import { StructuredError } from './structured-ui';
import { PracticeHeader } from './practice/header';
import { PracticeResult } from './structured-results';
import { newClientTurnId, type CoachMessage, type CoachSession } from './use-coach-conversation';

const generateReading = api.domains.reading.lab_actions_interface.generate;
type ReadingRequest = FunctionArgs<typeof generateReading>;
const FORMATS = [['essay', 'Essay', 'Reflective argument'], ['article', 'Article', 'Explainer'], ['dialogue', 'Dialogue', 'Conversation'], ['letter', 'Letter', 'Personal note']] as const;
const LENGTHS = [['short', 'Short', '2 min read'], ['medium', 'Medium', '4 min read'], ['long', 'Long', '7 min read']] as const;
const NEWS_REGIONS = { it: 'Italy', de: 'Germany', es: 'Spain', fr: 'France' } as const;

const generationSteps = [
  ['queued', 'Checking profile'],
  ['planning', 'Shaping idea'],
  ['drafting', 'Writing draft'],
  ['reviewing', 'Reviewing'],
  ['structuring', 'Preparing reader'],
] as const;

type Topic = { label: string; source: ReadingRequest['topicSource']; area?: string };

export function ReadingLabSetup({ learningProfileId, session, article, allowed, onSession, interestAreas, preset, activityId }: {
  learningProfileId: Id<'learningProfiles'>;
  session?: CoachSession | null;
  article?: Doc<'readingLabPieces'> | null;
  allowed: boolean;
  onSession: (id: Id<'coachSessions'>) => void;
  interestAreas?: string[];
  preset?: ReadingActivityLaunch;
  activityId?: Id<'masteryMissions'>;
}) {
  const { profile } = useL2();
  const localRegion = NEWS_REGIONS[profile?.learningLanguage ?? 'it'];
  const regionOptions = [{ id: localRegion, label: localRegion }, { id: 'World', label: 'World' }];
  const create = useMutation(api.domains.coaching.interface.createGeneral);
  const generate = useAction(generateReading);
  const initial = article?.request ?? preset;
  const [stage, setStage] = useState<'proposal' | 'generating'>(article && article.status !== 'ready' ? 'generating' : 'proposal');
  const [choosing, setChoosing] = useState(false);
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
  const [topic, setTopic] = useState<Topic | null>(() => initial?.topic
    ? { label: initial.topic, source: initial.topicSource, area: article?.request.domainId ?? preset?.interestAreaId }
    : initial?.topicSource === 'news' ? { source: 'news', label: 'Today’s News' } : randomTopic(topics));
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
    setTopic(randomTopic(topics, topic));
    setFormat(FORMATS[Math.floor(Math.random() * FORMATS.length)][0]);
    setFailure(null);
  }

  function pick(next: Topic) {
    setTopic(next);
    setChoosing(false);
    setFailure(null);
  }

  const art = <ProposalArt icon={isNews ? Newspaper : BookOpen} />;
  const topicLabel = topic?.label.trim() ?? '';
  const title = isNews ? `Today’s news · ${newsRegion}` : topicLabel ? topicLabel[0].toLocaleUpperCase() + topicLabel.slice(1) : 'Your reading';
  const formatLabel = FORMATS.find(item => item[0] === effectiveFormat)?.[1].toLowerCase() ?? 'reading';
  const description = isNews ? newsFocus.trim() ? `The day’s stories about ${newsFocus.trim()}, written for your level.` : 'The day’s main stories, written for your level.'
    : `${/^[aeiou]/.test(formatLabel) ? 'An' : 'A'} ${formatLabel} about ${topic?.label.trim() || 'your topic'}, written for your level.`;
  const lengthOption = LENGTHS.find(item => item[0] === length);
  const support = difficultyChoices(profile?.proficiencyLevel);

  if (stage === 'generating') {
    const current = Math.max(0, generationSteps.findIndex(([status]) => status === generation?.status));
    return <PracticeCreation stage="reading-progress" art={art} title={title} description={description}
      detail={`${support.find(item => item.id === difficulty)?.label} · ${lengthOption?.[2]}`}
      failure={reportedFailure ? { heading: 'We couldn’t write the reading.', body: reportedFailure } : undefined}
      stages={generationSteps.map(([, label], index) => ({ label, state: index < current ? 'done' : index === current ? 'current' : 'next' }))}
      status={generationSteps[current][1]}
      actions={reportedFailure ? <>
        <Button label="Try again" disabled={!allowed} style={proposalStyles.primary} onPress={() => void start()} />
        <Button label="Change it" variant="secondary" onPress={() => { setFailure(null); setStage('proposal'); }} />
      </> : null} />;
  }

  return <PracticeProposal stage="reading-proposal" art={art} title={title} description={description}
    settings={<>
      <ProposalSetting label="Format" icon={PenLine} fixed={isNews} disabled={generating}
        options={FORMATS.map(([id, label]) => ({ id, label }))} value={effectiveFormat} onChange={setFormat} />
      <ProposalSetting label="Length" icon={Clock3} disabled={generating}
        options={LENGTHS.map(([id, label, detail]) => ({ id, label: `${label} · ${detail}` }))} value={length} onChange={setLength} />
      <ProposalSetting label="Difficulty" icon={SlidersHorizontal} disabled={generating} options={support} value={difficulty} onChange={setDifficulty} />
      {isNews && <ProposalSetting label="Region" icon={Globe} disabled={generating} options={regionOptions} value={newsRegion} onChange={setNewsRegion} />}
    </>}
    error={reportedFailure ?? (allowed ? null : 'Reading Lab isn’t available right now.')}
    primary={{ label: generating ? 'Starting your reading…' : 'Create reading', disabled: !allowed || generating || (!isNews && !topic?.label.trim()), onPress: () => void start() }}
    surprise={preset ? undefined : { disabled: generating, onPress: surprise }}
    choose={preset ? undefined : { disabled: generating, onPress: () => setChoosing(true) }}>
    <ProposalChooser open={choosing} title="Choose your reading" inputLabel={isNews ? 'News focus' : 'Your idea'}
      placeholder={isNews ? 'A news focus, e.g. Serie A or culture' : 'Or write your own topic'}
      useLabel={isNews ? 'Use this focus' : 'Use this idea'}
      initial={isNews ? newsFocus : topic?.source === 'custom' ? topic.label : ''}
      onUse={text => { if (isNews) { setNewsFocus(text); setChoosing(false); } else pick({ label: text, source: 'custom' }); }}
      onClose={() => setChoosing(false)}
      groups={[
        { heading: 'Today’s news', choices: regionOptions.map(region => ({ id: `news:${region.id}`, label: `Top stories · ${region.label}`,
          selected: isNews && newsRegion === region.id, onPress: () => { setNewsRegion(region.id); pick({ source: 'news', label: 'Today’s News' }); } })) },
        ...(['interest', 'adjacent'] as const).map(source => ({ heading: source === 'interest' ? 'Your interests' : 'Related',
          choices: topics.filter(item => item.source === source).map(item => ({ id: `${item.area}:${item.label}`, label: item.label,
            selected: topic?.label === item.label && topic.source === item.source, onPress: () => pick(item) })) })),
      ]} />
  </PracticeProposal>;
}

function randomTopic(topics: Topic[], current?: Topic | null): Topic {
  const related = topics.filter(item => item.source === 'adjacent' && item.label !== current?.label);
  const pool = related.length ? related : topics.filter(item => item.label !== current?.label);
  return pool[Math.floor(Math.random() * pool.length)] ?? { label: 'Everyday life', source: 'interest' };
}

export type ReadingLabPassage = { text: string; context: string };

export type ReadingLabFinishing = ReturnType<typeof useReadingLabFinish>;

/**
 * Finishing a reading, shared by the header's Finish and the reader: mark it read, ask how clear it felt,
 * then show the review at the end of the reading.
 */
export function useReadingLabFinish(article: Doc<'readingLabPieces'> | null, onReviewed?: () => void) {
  const play = useInteractionSound();
  const markRead = useMutation(api.domains.reading.lab_interface.markRead);
  const recordComprehension = useMutation(api.domains.reading.lab_interface.recordComprehension);
  const flight = useRef(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [estimate, setEstimate] = useState(article?.comprehensionEstimate);
  const [supportNeeded, setSupportNeeded] = useState(false);

  async function update(work: () => Promise<unknown>, failure: string) {
    if (flight.current) return;
    flight.current = true;
    setWorking(true);
    setError(null);
    try { await work(); }
    catch { setError(failure); play('notification.warning'); }
    finally { flight.current = false; setWorking(false); }
  }

  function reflect() {
    setError(null);
    setEstimate(article?.comprehensionEstimate);
    setReflectionOpen(true);
  }

  function finish() {
    if (!article) return;
    void update(async () => {
      await markRead({ id: article._id });
      reflect();
      play('hero.complete');
    }, 'Couldn’t save your reading progress.');
  }

  function close(withSound = false) {
    if (working) return;
    setError(null);
    setReflectionOpen(false);
    if (withSound) play('overlay.close');
    onReviewed?.();
  }

  function save() {
    if (!article || !estimate) return;
    void update(async () => {
      const result = await recordComprehension({ id: article._id, estimate });
      play('interaction.confirm');
      setReflectionOpen(false);
      if (result.recommendedAction === 'reread_with_support') {
        setSupportNeeded(true);
        captureReadingLabInteraction(article._id, 'reflection_support', { 'reading.comprehension_estimate': estimate });
      }
      onReviewed?.();
    }, 'Couldn’t save this reflection.');
  }

  const sheet = <Sheet open={reflectionOpen} title="How clear did it feel?" onClose={() => close()} dismissible={!working} variant="dialog" maxWidth={576} sound={false}>
    <ReadingReflection value={estimate} disabled={working} onChange={next => {
      if (next === estimate) return;
      play('interaction.subtle');
      setEstimate(next);
    }} />
    <StructuredError message={error} />
    <View style={styles.reflectionActions}>
      <Button label="Not now" variant="ghost" disabled={working} onPress={() => close(true)} />
      <Button label={working ? 'Saving…' : 'Done'} disabled={working || !estimate} onPress={save} />
    </View>
  </Sheet>;

  return { working, error: reflectionOpen ? null : error, reflectionOpen, supportNeeded, finish, reflect, sheet,
    clearSupport: () => setSupportNeeded(false) };
}

/** The practice header for a reading: its title, where the learner is, and Finish. */
export function ReadingLabHeader({ article, finishing, onHome, onHistory }: {
  article: Doc<'readingLabPieces'>; finishing: ReadingLabFinishing; onHome: () => void; onHistory?: () => void;
}) {
  const started = Boolean(article.startedReadingAt);
  const minutes = LENGTHS.find(item => item[0] === article.request.length)?.[2];
  const detail = article.consumedAt ? 'Reading review' : !started && article.orientation ? 'Before you read' : minutes ? `Reading · ${minutes}` : 'Reading';
  return <PracticeHeader title={article.title || article.topic || 'Reading Lab'} detail={detail} onHome={onHome} onHistory={onHistory}
    finish={started && !article.consumedAt ? { label: 'Finish reading', disabled: finishing.working, busy: finishing.working, onPress: finishing.finish } : undefined} />;
}

export function ReadingLabArticle({ article, finishing, onDiscuss, onExit, onFocusChange, onGlossChange, onFollow, orientationInDock }: {
  article: Doc<'readingLabPieces'>;
  finishing: ReadingLabFinishing;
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
  const savedTerms = useQuery(api.domains.reading.gloss_interface.listSavedTermIds, article.consumedAt ? { readingLabSessionId: article._id } : 'skip');
  const flight = useRef(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // After an unclear first read, the second pass starts with translations on.
  const [translationChoice, setTranslations] = useState<boolean | null>(null);
  const translations = translationChoice ?? finishing.supportNeeded;
  const [orientationOpen, setOrientationOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const started = Boolean(article.startedReadingAt);
  const paragraphs = useMemo(() => article.paragraphs ?? [], [article.paragraphs]);
  const sentences = useMemo(() => paragraphs.flatMap(paragraphSentences), [paragraphs]);
  const [position, setPosition] = useState(0);
  const narration = useReadingNarration({ sentences, language: profile?.learningLanguage ?? 'it', translations, onPosition: setPosition });
  const title = article.title || article.topic || 'Reading Lab';
  const canListen = sentences.length > 0;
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

  const { reflectionOpen, supportNeeded } = finishing;
  // Finishing can start from the header, so the narration stops when the reflection opens.
  const stopNarration = useEffectEvent(() => narration.stop());
  useEffect(() => { if (reflectionOpen) stopNarration(); }, [reflectionOpen]);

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
      <Label variant="muted" style={styles.introTitle}>{orientationInDock ? 'Read L2’s short note below, then start reading.'
        : 'Start with L2’s short orientation. The reading will open when you are ready.'}</Label>
      {!orientationInDock && <Button label={working ? 'Opening…' : 'Start reading'} disabled={working} onPress={begin} />}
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
        {!article.consumedAt ? <View style={[styles.completion, { borderColor: colors.border }]}>
          <Button label={finishing.working ? 'Saving…' : 'Finish reading'} icon={Check} style={styles.markRead}
            disabled={finishing.working} onPress={finishing.finish} />
          <StructuredError message={finishing.error} />
        </View> : !reflectionOpen && <View style={styles.completion}>
          <PracticeResult title="Reading review" profileId={article.learningProfileId} practised={[]} terms={[]}
            summary={{ text: readingEstimateLabel(article.comprehensionEstimate) ?? 'You finished this reading.', plain: true }}
            next={supportNeeded ? { text: 'Read it once more with translations on, at your pace.', plain: true } : undefined}
            actions={<View style={styles.reviewActions}>
              {savedTerms && savedTerms.length > 0 && <Button label={`Practise saved words (${savedTerms.length})`} style={proposalStyles.primary}
                onPress={() => {
                  captureReadingLabInteraction(article._id, 'practice_saved_terms', { 'practice.term_count': savedTerms.length });
                  router.push({ pathname: '/practice', params: { terms: savedTerms.slice(0, 15).join(',') } });
                }} />}
              {canListen && <Button label="Listen again" icon={RotateCcw} variant="secondary"
                onPress={() => { finishing.clearSupport(); narration.playFrom(0); }} />}
              <Button label="How clear was it?" variant="secondary" disabled={finishing.working} onPress={finishing.reflect} />
              {onExit && <Button label="Back to chat" icon={MessageCircle} variant="secondary" onPress={onExit} />}
            </View>} />
        </View>}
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
  reviewActions: { gap: 8 },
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
