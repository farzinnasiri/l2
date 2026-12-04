import { useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import { BookOpenText, Check, CircleEllipsis, Clapperboard, Ear, Focus, Music2, NotebookPen, Podcast, Radio, Smartphone, SquarePlay, Tags } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Field, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { motionTiming } from '@/theme/motion';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import {
  COMPREHENSION_LEVELS, EXPOSURE_ATTENTION_MODES, EXPOSURE_SOURCES, EXPOSURE_SUBTITLE_MODES, EXPOSURE_TOPICS,
  effectiveExposureMinutes, formatExposureDuration, type ComprehensionLevel, type ExposureAttentionMode, type ExposureSource, type ExposureSubtitleMode,
} from '@l2/domains/learning-plan/exposure';
import { durationIndexForMinutes, durationMinutesAtIndex } from '@l2/domains/learning-plan/duration-options';
import { localDateContext } from '@l2/platform/local-date';
import type { LearningOverview } from './learning-progress';
import { ProgressMeter } from './learning-progress';
import { ExposureDuration } from './exposure-duration';
import { useExposureFeedback } from './exposure-feedback';

const titles = ['How long?', 'How closely were you paying attention?', 'How much could you follow?', 'What was it? (optional)'] as const;
const attentionIcons = { focused: Focus, casual: Ear, background: Radio };
const sourceIcons = { youtube: SquarePlay, film_tv: Clapperboard, podcast: Podcast, music: Music2,
  audiobook: BookOpenText, social_video: Smartphone, other: CircleEllipsis };
const comprehensionLabels = ['Hardly any', 'A few parts', 'The gist', 'Most', 'Nearly all'] as const;
const comprehensionColors = ['#67717e', '#c16c47', '#b89638', '#168e91', '#298350'] as const;
const optional = [
  { id: 'source', label: 'Source', icon: CircleEllipsis },
  { id: 'topics', label: 'Topics', icon: Tags },
  { id: 'note', label: 'Note', icon: NotebookPen },
] as const;

export function ExposureForm({ learningProfileId, summary, onSaved, onSavingChange }: {
  learningProfileId: Id<'learningProfiles'>;
  summary: LearningOverview['outsideL2'];
  onSaved: () => void;
  onSavingChange?: (saving: boolean) => void;
}) {
  const p = useColors();
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'the language';
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const log = useMutation(api.domains.learning_plan.exposure_interface.log);
  const showReceipt = useExposureFeedback();
  const suggested = durationIndexForMinutes(Math.max(15, summary.suggestedMinutes));
  const [duration, setDuration] = useState(suggested);
  const [step, setStep] = useState(0);
  const [forward, setForward] = useState(true);
  const [comprehensionLevel, setComprehension] = useState<ComprehensionLevel>();
  const [attentionMode, setAttention] = useState<ExposureAttentionMode>();
  const [source, setSource] = useState<ExposureSource>();
  const [subtitleMode, setSubtitle] = useState<ExposureSubtitleMode>('none');
  const [topics, setTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState('');
  const [note, setNote] = useState('');
  const [section, setSection] = useState<(typeof optional)[number]['id']>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const heading = useRef<ComponentRef<typeof View>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { height } = useWindowDimensions();
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    const target = heading.current;
    if (Platform.OS === 'web' && target instanceof HTMLElement) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', inline: 'nearest' });
    } else if (target && Platform.OS !== 'web') {
      AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
    }
  }, [step]);
  const durationMinutes = durationMinutesAtIndex(duration);
  const effective = effectiveExposureMinutes(durationMinutes, comprehensionLevel);
  const projected = summary.targetEffectiveMinutes > 0
    ? (summary.effectiveMinutes + effective) / summary.targetEffectiveMinutes : summary.progress;

  function move(next: number) {
    if (writing.current) return;
    moved.current = true;
    scroll.current?.scrollTo({ y: 0, animated: false });
    setForward(next > step);
    setStep(next);
    play(next > step ? 'navigation.forward' : 'navigation.backward');
  }

  function addTopic(topic: string) {
    setTopics(current => current.includes(topic) ? current.filter(item => item !== topic)
      : current.length < 8 ? [...current, topic] : current);
  }

  async function save() {
    if (writing.current || !attentionMode) return;
    writing.current = true;
    setBusy(true);
    setError('');
    try {
      onSavingChange?.(true);
      const id = await log({
        learningProfileId, ...localDateContext(), durationMinutes, comprehensionLevel, attentionMode, source,
        subtitleMode: source === 'film_tv' ? subtitleMode : undefined, topics, note: note.trim() || undefined,
      });
      play('notification.success');
      showReceipt({
        title: `${formatExposureDuration(durationMinutes)} of ${language} added`,
        detail: comprehensionLevel === undefined ? 'Time recorded. Add an understanding estimate next time to count it toward your daily goal.'
          : projected >= 1 ? 'That is enough for today.' : 'Your Battery and consistency have been updated.',
        learningProfileId, entryId: id,
      });
      onSaved();
    } catch (cause) {
      play('notification.error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : 'Could not add that time. Try again.');
    } finally {
      writing.current = false;
      setBusy(false);
      onSavingChange?.(false);
    }
  }

  const errorMessage = error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null;
  const timing = motionTiming('fast');
  const directional = forward ? FadeInRight : FadeInLeft;
  const enter = reducedMotion ? FadeIn.duration(timing.duration).easing(timing.easing)
    : directional.duration(timing.duration).easing(timing.easing)
      .withInitialValues({ opacity: 0, transform: [{ translateX: forward ? 16 : -16 }] });
  const content = <Animated.View key={step} entering={step === 0 && forward ? undefined : enter} style={styles.group}>
    {step === 0 && <ExposureDuration value={durationMinutes} suggestedMinutes={summary.suggestedMinutes}
      goalComplete={summary.completed} onChange={minutes => setDuration(durationIndexForMinutes(minutes))}
      onCommit={() => play('interaction.subtle')} />}
    {step === 1 && <View accessibilityRole="radiogroup" accessibilityLabel="Attention" style={styles.group}>
      {EXPOSURE_ATTENTION_MODES.map(item => <Option key={item.value} title={item.label} detail={item.detail} icon={attentionIcons[item.value]}
        selected={attentionMode === item.value} disabled={busy} onPress={() => {
          if (attentionMode !== item.value) play('interaction.toggle');
          setAttention(item.value);
        }} />)}
    </View>}
    {step === 2 && <>
      <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Comprehension estimate">
        {COMPREHENSION_LEVELS.map((item, index) => {
          const selected = comprehensionLevel === item.value;
          const color = selected ? comprehensionColors[index] : p.muted;
          return <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: busy }}
            disabled={busy} style={[styles.comprehension, { borderColor: selected ? color : p.border, backgroundColor: selected ? color + '18' : p.card }]}
            onPress={() => { if (!selected) play('interaction.subtle'); setComprehension(item.value); }}>
            <Label variant="caption" color={color}>{comprehensionLabels[index]}</Label>
            <Label variant="caption" color={color}>≈ {item.percentage}%</Label>
          </Pressable>;
        })}
      </View>
      {comprehensionLevel === undefined ? <Label variant="muted">You can add time without estimating comprehension.</Label> : <>
        <Label variant="muted">{Math.round(effective)} effective minutes toward today’s target</Label>
        <ProgressMeter label="Projected progress toward today’s target" value={projected * 100} />
        <Button label="Clear estimate" variant="ghost" disabled={busy} onPress={() => setComprehension(undefined)} />
      </>}
    </>}
    {step === 3 && <>
      <View style={styles.row}>
        {optional.map(({ id, label, icon: Icon }) => <Pressable key={id} accessibilityRole="button"
          accessibilityState={{ expanded: section === id, disabled: busy }} disabled={busy} onPress={() => {
            play(section === id ? 'overlay.collapse' : 'overlay.expand');
            setSection(section === id ? undefined : id);
          }} style={[styles.disclosure, { backgroundColor: section === id ? p.accentSurface : p.card, borderColor: section === id ? p.accent : p.border }]}>
          <Icon size={16} color={p.accent} /><Label variant="caption" color={p.text}>{label}</Label>
        </Pressable>)}
      </View>
      {section === 'source' && <>
        <View style={styles.choices}>
          {EXPOSURE_SOURCES.map(item => <Button key={item.value} label={item.label} icon={sourceIcons[item.value]}
            variant={source === item.value ? 'primary' : 'secondary'} selected={source === item.value} disabled={busy}
            onPress={() => { setSource(source === item.value ? undefined : item.value); setSubtitle('none'); play('interaction.toggle'); }} />)}
        </View>
        {source === 'film_tv' && <>
          <Label variant="caption">Subtitles</Label>
          <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Subtitle mode">
            {EXPOSURE_SUBTITLE_MODES.map(item => <Option key={item.value} title={item.value === 'learning_language' ? language : item.label}
              selected={subtitleMode === item.value} disabled={busy} onPress={() => setSubtitle(item.value)} />)}
          </View>
        </>}
      </>}
      {section === 'topics' && <>
        <View style={styles.choices}>
          {[...EXPOSURE_TOPICS.map(item => item.value), ...topics.filter(topic => !EXPOSURE_TOPICS.some(item => item.value === topic))].map(topic =>
            <Button key={topic} label={topic} variant={topics.includes(topic) ? 'primary' : 'secondary'} selected={topics.includes(topic)}
              disabled={busy || (!topics.includes(topic) && topics.length >= 8)} onPress={() => addTopic(topic)} />)}
        </View>
        <Field label="Custom topic" value={customTopic} onChangeText={setCustomTopic} maxLength={80} editable={!busy} />
        <Button label="Add topic" variant="secondary" disabled={busy || !customTopic.trim() || topics.includes(customTopic.trim()) || topics.length >= 8}
          onPress={() => { addTopic(customTopic.trim()); setCustomTopic(''); }} />
      </>}
      {section === 'note' && <Field label="Note" placeholder="A creator, phrase, or moment worth remembering…"
        value={note} onChangeText={setNote} maxLength={500} multiline editable={!busy} />}
    </>}
  </Animated.View>;

  return <View style={styles.group}>
    {/* Focus lands here on each step; the title inside is the heading. */}
    <View ref={heading} accessible accessibilityLabel={`Step ${step + 1} of ${titles.length}. ${titles[step]}`} tabIndex={-1} style={{ gap: 3 }}>
      <Label variant="caption">Step {step + 1} of {titles.length}</Label>
      <Label variant="heading">{titles[step]}</Label>
    </View>
    {Platform.OS === 'web' ? content : <ScrollView ref={scroll} nestedScrollEnabled keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, maxHeight: Math.max(112, height * 0.44) }}>
      {content}
    </ScrollView>}
    {errorMessage}
    <View style={[styles.row, styles.spread, { borderTopWidth: 1, borderTopColor: p.border, paddingTop: 10 }]}>
      {step > 0 ? <Button label="Back" variant="ghost" disabled={busy} onPress={() => move(step - 1)} /> : <View />}
      <View style={styles.choices}>
        {(step === 1 || step === 2) && attentionMode && <Button label="Save now" variant="ghost" disabled={busy} onPress={() => void save()} />}
        <Button label={busy ? 'Saving…' : step === 3 ? `Add ${formatExposureDuration(durationMinutes)}` : 'Continue'}
          disabled={busy || (step === 1 && !attentionMode)} onPress={() => step === 3 ? void save() : move(step + 1)} />
      </View>
    </View>
  </View>;
}

function Option({ title, detail, icon: Icon, selected, disabled, onPress }: {
  title: string; detail?: string; icon?: ComponentType<{ size: number; color: string }>;
  selected: boolean; disabled: boolean; onPress: () => void;
}) {
  const p = useColors();
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.option, {
      borderColor: selected ? p.accent : p.border, backgroundColor: selected || pressed ? p.accentSurface : p.card,
    }]}>
    {Icon && <View style={[styles.optionIcon, { backgroundColor: selected ? p.accent : p.mutedSurface }]}>
      <Icon size={17} color={selected ? p.onAccent : p.muted} />
    </View>}
    <View style={styles.fill}>
      <Label style={styles.strong}>{title}</Label>
      {!!detail && <Label variant="caption">{detail}</Label>}
    </View>
    {selected && <Check size={16} color={p.accent} />}
  </Pressable>;
}

const styles = StyleSheet.create({
  comprehension: { flexBasis: '29%', minWidth: 96, minHeight: 64, flexGrow: 1, padding: 8,
    borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  group: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  spread: { justifyContent: 'space-between', flexWrap: 'wrap' },
  fill: { flex: 1, minWidth: 0 },
  strong: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 52, minWidth: 100, gap: 8, padding: 10, borderWidth: 1, borderRadius: 12 },
  optionIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  disclosure: { minHeight: 48, flex: 1, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 3, padding: 4 },
});
