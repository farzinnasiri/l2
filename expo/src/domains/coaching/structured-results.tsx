import { useAction, useQuery } from 'convex/react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Bookmark, BookOpen, ChevronRight, Clock3, Languages } from 'lucide-react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { api } from '@backend/_generated/api';
import type { Doc, Id } from '@backend/_generated/dataModel';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { getReviewScoreBand, normalizeReviewScore, reviewGaugeArc, reviewGaugeGeometry, reviewGaugePoint, reviewScoreToneColors } from '@/domains/coaching/review-score';
import { useL2 } from '@/shell/l2-provider';
import { Button, Card, IconButton, Label, useColors } from '@/components/ui';
import type { GuidedLearningReview } from '@shared/guided-learning/model';
import type { RoleplayReview } from '@shared/roleplay/model';
import type { SceneDescriptionReview } from '@shared/scene-description/model';
import type { PracticePoint } from '@shared/coaching/practice';
import { useStructuredOperation } from './structured-session-state';
import { StructuredError, styles } from './structured-ui';
import { PracticePointRow } from './practice/points';
import { useTermSaver } from './use-term-saver';

export function RoleplayResult({ review, profileId, actions, messages }: {
  review: RoleplayReview;
  profileId: Id<'learningProfiles'>;
  actions: ReactNode;
  messages: Doc<'roleplayMessages'>[];
}) {
  const colors = useColors();
  const criteria = (['comprehension', 'response', 'expression'] as const).flatMap(id =>
    review.criteria.filter(criterion => criterion.id === id));
  const nextActions = review.nextActions?.slice(0, 2);

  if (!messages.some(message => message.role === 'user' && message.content.trim())) {
    return <RoleplayIncompleteResult actions={actions} />;
  }

  return <PracticeResult title="Roleplay review" summary={{ text: review.summary || getReviewScoreBand(normalizeReviewScore(review.score)).description }}
    practised={review.practised ?? []} next={review.retryDrill || review.priority ? { text: review.retryDrill || review.priority || '' } : undefined}
    terms={review.termCandidates?.slice(0, 4) ?? []} profileId={profileId} actions={actions}
    score={{ value: review.score ?? (review.survived ? 7 : 5), criteria }}>
    <RoleplayMoments messages={messages} />
    {review.pace && <RoleplayPaceBreakdown pace={review.pace} />}
    {nextActions?.length ? <ReviewBlock>
      <View style={reviewStyles.headingRow}><Clock3 size={20} color={colors.accent} /><ReviewHeading>Keep practising</ReviewHeading></View>
      {nextActions.map((action, index) => <View key={index} style={reviewStyles.nextAction}>
        <Label variant="caption" color={colors.accent}>{String(index + 1).padStart(2, '0')}</Label>
        <View style={reviewStyles.grow}>
          <Label style={reviewStyles.term}>{action.title}</Label>
          {!!action.detail && <Label variant="muted" style={reviewStyles.description}>{action.detail}</Label>}
        </View>
        <Label variant="caption" color={colors.accent}>{action.count}x</Label>
      </View>)}
    </ReviewBlock> : null}
  </PracticeResult>;
}

export function RoleplayIncompleteResult({ actions }: { actions: ReactNode }) {
  return <Card variant="quiet">
    <Label variant="heading">No replies recorded yet</Label>
    <Label variant="muted">This session ended before a reply was confirmed. There isn’t enough evidence for a review, and your language skills haven’t been graded.</Label>
    <View style={styles.actions}>{actions}</View>
  </Card>;
}

function RoleplayMoments({ messages }: { messages: Doc<'roleplayMessages'>[] }) {
  const colors = useColors();
  const cited = messages.filter(message => message.role === 'user' && message.annotations?.length);
  const judgments = {
    worked: { label: 'Worked', color: colors.success },
    try_again: { label: 'Try again', color: colors.warning },
    uncertain: { label: 'Note', color: colors.muted },
  };
  if (!cited.length) return null;
  return <ReviewBlock>
    <ReviewHeading>Moment-by-moment feedback</ReviewHeading>
    {cited.map(message => <View key={message._id} style={[reviewStyles.moment, { backgroundColor: colors.mutedSurface }]}>
      <Label style={reviewStyles.momentQuote}>“{message.content}”</Label>
      {message.annotations?.map((annotation, index) => {
        const judgment = judgments[annotation.judgment];
        return <View key={index} style={reviewStyles.momentNote}>
          <Label variant="caption" color={judgment.color}
            style={[reviewStyles.momentBadge, { backgroundColor: judgment.color + '18' }]}>{judgment.label}</Label>
          <Label variant="muted">{annotation.explanation}</Label>
          {!!annotation.repairExample && <Label color={colors.accent}>{annotation.repairExample}</Label>}
        </View>;
      })}
    </View>)}
  </ReviewBlock>;
}

type ReviewCriterion = { id: string; label: string; score: number; rationale: string; rationaleTranslation?: string };

/**
 * The review of every practice, in one order: what happened, what you practised, what to try next,
 * words worth keeping, what to do now, and the score behind a tap. Modes add their own sections before the score.
 */
export function PracticeResult({ title, headline, summary, notice, practised, next, terms, profileId, actions, score, children }: {
  title: string;
  headline?: string;
  /** `plain` text is already in English, so it has no Listen or Translate. */
  summary: { text: string; translation?: string; plain?: boolean };
  notice?: string;
  practised: PracticePoint[];
  next?: { text: string; translation?: string; plain?: boolean };
  terms: Array<{ term: string; meaning: string; contextPhrase?: string }>;
  profileId: Id<'learningProfiles'>;
  actions: ReactNode;
  score?: { value: number; criteria: ReviewCriterion[] };
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const colors = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  return <Card variant="raised" style={reviewStyles.card}>
    <ReviewBlock>
      <ReviewHeading>{title}</ReviewHeading>
      {!!headline && <Label variant="heading">{headline}</Label>}
      <ReviewText key={summary.text} text={summary.text} translation={summary.translation} plain={summary.plain} lead />
      {!!notice && <Label variant="caption">{notice}</Label>}
    </ReviewBlock>
    {practised.length > 0 && <ReviewBlock>
      <ReviewHeading>What you practised</ReviewHeading>
      <View style={reviewStyles.points}>{practised.map((point, index) => <PracticePointRow key={`${index}-${point.label}`} point={point} />)}</View>
    </ReviewBlock>}
    {next && <ReviewBlock>
      <ReviewHeading>Try next</ReviewHeading>
      <ReviewText key={next.text} text={next.text} translation={next.translation} plain={next.plain} />
    </ReviewBlock>}
    {terms.length > 0 && <ReviewTerms candidates={terms} profileId={profileId} scene />}
    <ReviewBlock style={wide && reviewStyles.footerWide} last={!children && !score}>{actions}</ReviewBlock>
    {children}
    {score && <ReviewBlock last>
      <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={reviewStyles.scoreRow}>
        <Label variant="muted" style={reviewStyles.grow}>Score</Label>
        {open && <Label style={reviewStyles.actionLabel}>{normalizeReviewScore(score.value)}/10</Label>}
        <ChevronRight size={16} color={open ? colors.accent : colors.muted} style={open && reviewStyles.openChevron} />
      </Pressable>
      {open && score.criteria.map(criterion => <View key={criterion.id} style={[reviewStyles.scoreDetail, wide && reviewStyles.wideHeader]}>
        <ReviewGauge score={criterion.score} />
        <View style={[reviewStyles.headerCopy, wide && reviewStyles.grow]}>
          <Label style={reviewStyles.term}>{criterion.label}</Label>
          <ReviewText text={criterion.rationale} translation={criterion.rationaleTranslation} labeled />
        </View>
      </View>)}
    </ReviewBlock>}
  </Card>;
}

export function SceneResult({ review, counted, profileId, actions }: {
  review: SceneDescriptionReview;
  counted: boolean;
  profileId: Id<'learningProfiles'>;
  actions: ReactNode;
}) {
  return <PracticeResult title="Scene review" summary={{ text: review.summary, translation: review.summaryTranslation }}
    notice={counted ? undefined : 'This one was too short to count toward your plan.'}
    practised={review.practised ?? []} next={{ text: review.nextStep, translation: review.nextStepTranslation }}
    terms={review.termCandidates} profileId={profileId} actions={actions}
    score={{ value: review.score, criteria: review.criteria }} />;
}

function ReviewHeading({ children }: { children: string }) {
  const colors = useColors();
  return <Label variant="caption" color={colors.accent} style={reviewStyles.heading}>{children}</Label>;
}

function ReviewBlock({ children, last, style }: {
  children: ReactNode; last?: boolean; style?: ComponentProps<typeof View>['style'];
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  return <View style={[reviewStyles.block, width >= 640 && reviewStyles.blockWide,
    !last && { borderBottomWidth: 1, borderBottomColor: colors.border + '73' }, style]}>{children}</View>;
}

export function GuidedResult({ review, sessionId, practised, profileId, actions }: {
  review: GuidedLearningReview;
  sessionId: Id<'guidedLearningSessions'>;
  practised: PracticePoint[];
  profileId: Id<'learningProfiles'>;
  actions: ReactNode;
}) {
  const notes = useQuery(api.domains.guided_learning.interface.getLessonNotes, review.kind === 'lesson' ? { sessionId } : 'skip');
  const retry = useAction(api.domains.guided_learning.actions_interface.retryLessonNotes);
  const operation = useStructuredOperation();
  const headline = review.assessable === false ? 'Session ended' : review.kind === 'lesson'
    ? review.passed ? 'Lesson complete' : 'Continue this lesson'
    : review.passed ? 'Practice passed' : 'Practice again';

  return <PracticeResult title="Lesson review" headline={headline} summary={{ text: review.verdict, translation: review.verdictEnglish }}
    practised={practised} next={{ text: review.nextStep, translation: review.nextStepEnglish }} terms={[]} profileId={profileId}
    actions={actions} score={review.kind !== 'lesson' && review.assessable !== false && review.score != null
      ? { value: review.score, criteria: [] } : undefined}>
    {notes?.status === 'generating' && <ReviewBlock><Label variant="muted">Writing your lesson notes…</Label></ReviewBlock>}
    {notes?.status === 'failed' && <ReviewBlock>
      <Label variant="muted">Your lesson is saved. The notes need another try.</Label>
      <Button variant="secondary" label="Retry notes" disabled={operation.busy} onPress={() => void operation.run(() => retry({ sessionId }), 'Couldn’t update the lesson notes.')} />
      <StructuredError message={operation.error} />
    </ReviewBlock>}
    {notes?.status === 'ready' && <ReviewBlock>
      <ReviewHeading>Lesson notes</ReviewHeading>
      <Label>{notes.summary}</Label>
      {notes.takeaways?.map(item => <View key={item.requirementId} style={styles.section}>
        <Label style={reviewStyles.term}>{item.heading}</Label><Label variant="muted">{item.explanation}</Label>
        {item.examples.map((example, index) => <Label key={index}>{example.target} · {example.english}</Label>)}
      </View>)}
      <ReviewSection title="Next time" items={notes.remainingDifficulties} />
    </ReviewBlock>}
  </PracticeResult>;
}

function ReviewGauge({ score, large, fluid }: { score: number; large?: boolean; fluid?: boolean }) {
  const colors = useColors();
  const value = normalizeReviewScore(score);
  const tone = reviewScoreToneColors(getReviewScoreBand(value).tone);
  const gradient = useId().replace(/[^a-zA-Z0-9]/g, '');
  const size = fluid ? 'xl' : large ? 'lg' : 'sm';
  const geometry = reviewGaugeGeometry(size);
  const { centerX, centerY, radius, strokeWidth, needleWidth } = geometry;
  const angle = 180 - value * 18;
  const needle = reviewGaugePoint(centerX, centerY, geometry.needleLength, angle);

  return <View accessible accessibilityLabel={`Score ${value} out of 10`}
    style={[reviewStyles.gauge, { width: fluid ? '100%' : large ? 144 : 112, backgroundColor: colors.mutedSurface, borderColor: colors.border }]}>
    <Svg width="88%" height="100%" viewBox={geometry.viewBox} aria-hidden>
      <Defs>
        <LinearGradient id={gradient} x1={centerX - radius} x2={centerX + radius} y1={centerY} y2={centerY} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={tone.colors[0]} />
          <Stop offset="58%" stopColor={tone.colors[1]} />
          <Stop offset="100%" stopColor={tone.colors[2]} />
        </LinearGradient>
        <LinearGradient id={`${gradient}-needle`} x1={centerX} x2={needle.x} y1={centerY} y2={needle.y} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={colors.text} />
          <Stop offset="100%" stopColor={tone.pointer} />
        </LinearGradient>
      </Defs>
      <Path d={reviewGaugeArc(centerX, centerY, radius, 180, 0)} fill="none" stroke={colors.border} strokeWidth={strokeWidth} strokeLinecap="round" />
      {value > 0 && <Path d={reviewGaugeArc(centerX, centerY, radius, 180, angle)}
        fill="none" stroke={`url(#${gradient})`} strokeWidth={strokeWidth} strokeLinecap="round" />}
      <Line x1={centerX} y1={centerY} x2={needle.x} y2={needle.y} stroke={colors.text} strokeLinecap="round" strokeOpacity={0.18} strokeWidth={needleWidth + 3} />
      <Line x1={centerX} y1={centerY} x2={needle.x} y2={needle.y} stroke={`url(#${gradient}-needle)`} strokeLinecap="round" strokeWidth={needleWidth} />
      <Circle cx={centerX} cy={centerY} r={geometry.hubRadius} fill={colors.text} />
      <Circle cx={centerX} cy={centerY} r={geometry.hubDot} fill={colors.card} />
      <SvgText x={centerX} y={geometry.valueY} textAnchor="middle" alignmentBaseline="central"
        fill={colors.text} fontFamily="Inter-Black" fontSize={geometry.valueFontSize} letterSpacing={-0.02 * geometry.valueFontSize}>{value}</SvgText>
      {size !== 'sm' && <SvgText x={centerX} y={geometry.denominatorY} textAnchor="middle" alignmentBaseline="central"
        fill={colors.muted} fontFamily="Inter-Bold" fontSize={geometry.denominatorFontSize}>/10</SvgText>}
    </Svg>
  </View>;
}

function reviewProse(value: string) {
  return value.replaceAll('\\"', '"');
}

function ReviewText({ text: original, translation, centered, labeled, lead, plain }: { text: string; translation?: string; centered?: boolean; labeled?: boolean; lead?: boolean; plain?: boolean }) {
  const text = reviewProse(original);
  const { profile } = useL2();
  const translate = useAction(api.platform.ai.interface.translateCoachText);
  const [english, setEnglish] = useState(translation);
  const [open, setOpen] = useState(false);
  const operation = useStructuredOperation();
  const colors = useColors();
  const translationLabel = operation.busy ? 'Translating…' : open ? 'Hide translation' : 'Translate';
  function toggle() {
    if (open || english) { setOpen(!open); return; }
    void operation.run(async () => { setEnglish(await translate({ text })); setOpen(true); }, 'Couldn’t translate this text.');
  }
  return <View style={reviewStyles.reviewText}>
    <Label variant={labeled ? 'muted' : 'body'} style={[labeled && reviewStyles.rationale, centered && reviewStyles.centered, lead && reviewStyles.lead]}>{text}</Label>
    {!plain && <View style={[reviewStyles.row, centered && reviewStyles.centerRow]}>
      {profile && <PronunciationButton text={text} language={profile.learningLanguage} label="Listen" compact quiet showLabel={labeled} />}
      {labeled ? <Pressable accessibilityRole="button" aria-expanded={open} disabled={operation.busy}
        onPress={toggle} style={reviewStyles.translationControl}>
        <Languages size={16} color={colors.muted} /><Label variant="caption" style={reviewStyles.actionLabel}>{translationLabel}</Label>
      </Pressable> : <IconButton icon={Languages} selected={open} disabled={operation.busy} label={translationLabel} onPress={toggle} />}
    </View>}
    {open && !!english && <Label style={[reviewStyles.translation, { backgroundColor: colors.mutedSurface }]}>{reviewProse(english)}</Label>}
    <StructuredError message={operation.error} />
  </View>;
}

function ReviewSection({ title, items }: { title: string; items?: string[] }) {
  return items?.length ? <View style={styles.section}>
    <Label style={reviewStyles.term}>{title}</Label>
    {items.map((value, index) => <Label key={index}>{value}</Label>)}
  </View> : null;
}

function ReviewTerms({ candidates, profileId, scene, last }: {
  candidates: Array<{ term: string; meaning: string; contextPhrase?: string }>;
  profileId: Id<'learningProfiles'>;
  scene?: boolean;
  last?: boolean;
}) {
  const colors = useColors();
  const Icon = scene ? Bookmark : BookOpen;
  return <ReviewBlock last={last}>
    <View style={reviewStyles.headingRow}><Icon size={20} color={colors.accent} />
      <ReviewHeading>{scene ? 'From this conversation' : 'From the conversation'}</ReviewHeading></View>
    <View style={[reviewStyles.terms, scene && reviewStyles.sceneTerms]}>
      {candidates.map((candidate, index) => <ReviewTerm key={index} candidate={candidate} profileId={profileId} />)}
    </View>
  </ReviewBlock>;
}

function ReviewTerm({ candidate, profileId }: {
  candidate: { term: string; meaning: string; contextPhrase?: string };
  profileId: Id<'learningProfiles'>;
}) {
  const colors = useColors();
  const { saved, busy, error, outcome, toggle } = useTermSaver(profileId, candidate);
  return <View>
    <View style={reviewStyles.termRow}>
      <View style={reviewStyles.grow}>
        <Label style={reviewStyles.term}>{candidate.term}</Label>
        <Label variant="muted" style={reviewStyles.description}>{candidate.meaning}</Label>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${saved ? 'Archive' : 'Save'} ${candidate.term}`}
        aria-busy={busy} disabled={busy} style={reviewStyles.bookmark} onPress={toggle}>
        <Bookmark size={16} color={saved ? colors.accent : colors.muted} fill={saved ? colors.accent : 'none'} />
      </Pressable>
    </View>
    {!!outcome && <Label variant="caption" accessibilityLiveRegion="polite">{outcome}</Label>}
    <StructuredError message={error} />
  </View>;
}

function RoleplayPaceBreakdown({ pace }: { pace: NonNullable<RoleplayReview['pace']> }) {
  const [open, setOpen] = useState(false);
  const colors = useColors();
  const { width } = useWindowDimensions();
  const bands = { fluid: 'Fluid', on_pace: 'On pace', deliberate: 'Took a moment', stalled: 'Lost the flow' };
  const seconds = (ms: number) => Math.max(0, Math.round(ms / 1000));
  const total = width >= 640 ? `${pace.onPaceTurns} of ${pace.eligibleTurns} turns on pace` : `${pace.onPaceTurns}/${pace.eligibleTurns} on pace`;
  return <ReviewBlock>
    <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={reviewStyles.pace}>
      <Clock3 size={20} color={colors.accent} />
      <View style={reviewStyles.grow}>
        <ReviewHeading>Conversation pace</ReviewHeading>
        <Label variant="muted" style={reviewStyles.description}>Typical response {seconds(pace.medianActiveMs)}s · expected {seconds(pace.medianTargetMs)}s</Label>
      </View>
      <Label style={reviewStyles.actionLabel}>{total}</Label>
      <ChevronRight size={16} color={open ? colors.accent : colors.muted} style={open && reviewStyles.openChevron} />
    </Pressable>
    {open && <View style={reviewStyles.paceTurns}>{pace.turns.map(turn => <View key={turn.turnIndex} style={reviewStyles.termRow}>
      <Label variant="caption" color={colors.accent}>{String(turn.turnIndex).padStart(2, '0')}</Label>
      <Label variant="muted" style={[reviewStyles.grow, reviewStyles.description]}>{seconds(turn.activeMs)}s / {seconds(turn.targetMs)}s{turn.assisted ? ' · assisted' : ''}</Label>
      <Label variant="caption" color={{
        fluid: colors.success, on_pace: colors.accent, deliberate: colors.warning, stalled: colors.danger,
      }[turn.band]}>{bands[turn.band]}</Label>
    </View>)}</View>}
  </ReviewBlock>;
}

const reviewStyles = StyleSheet.create({
  moment: { borderRadius: 12, padding: 12, gap: 10 },
  momentQuote: { fontFamily: 'Inter-SemiBold' },
  momentNote: { gap: 4 },
  momentBadge: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  card: { width: '100%', maxWidth: 672, alignSelf: 'center', borderRadius: 22, overflow: 'hidden', padding: 0, gap: 0 },
  block: { padding: 20, gap: 8 },
  blockWide: { paddingHorizontal: 24 },
  footerWide: { paddingVertical: 24 },
  wideHeader: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  narrowRoleplay: { gap: 24 },
  roleplayHeader: { paddingBottom: 34 },
  sceneHeader: { alignItems: 'center', gap: 20 },
  headerCopy: { gap: 4 },
  verdict: { fontFamily: 'Inter-Black', fontSize: 27, lineHeight: 32, letterSpacing: -0.7 },
  centered: { textAlign: 'center' },
  centerRow: { justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { fontFamily: 'Inter-Bold', fontSize: 12, lineHeight: 18, letterSpacing: 1.4, textTransform: 'uppercase' },
  gauge: { aspectRatio: 1, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  details: { position: 'absolute', bottom: 12, right: 16, width: 32, height: 32, borderRadius: 16, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center' },
  lead: { fontSize: 18, lineHeight: 27 },
  points: { gap: 14, paddingTop: 4 },
  scoreRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  scoreDetail: { gap: 16, paddingVertical: 12 },
  criteria: { flexDirection: 'row', gap: 8 },
  criterionGauge: { flex: 1, alignItems: 'center', gap: 8 },
  description: { fontSize: 14, lineHeight: 20 },
  rationale: { fontSize: 15, lineHeight: 24 },
  reviewText: { gap: 6 },
  translation: { borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 14, lineHeight: 21 },
  translationControl: { minHeight: 36, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  actionLabel: { fontFamily: 'Inter-SemiBold', fontSize: 13, lineHeight: 18 },
  terms: { paddingTop: 12, gap: 20 },
  sceneTerms: { gap: 16 },
  termRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  term: { fontFamily: 'Inter-Black', fontSize: 15, lineHeight: 20, letterSpacing: -0.3, marginBottom: 4 },
  bookmark: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  nextAction: { flexDirection: 'row', gap: 12, marginTop: 12 },
  pace: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  paceTurns: { marginTop: 12, paddingLeft: 28, gap: 10 },
  openChevron: { transform: [{ rotate: '90deg' }] },
});
