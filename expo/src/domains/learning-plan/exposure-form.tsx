import { useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import { BookOpenText, ChevronDown, CircleEllipsis, Clapperboard, Ear, Focus, Music2, Podcast, Radio, Smartphone, SquarePlay } from 'lucide-react-native';
import { useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Field, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { haptic } from '@/platform/haptics';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { radius, space } from '@/theme/tokens';
import { LANGUAGES } from '@shared/learning-profile/languages';
import {
  COMPREHENSION_LEVELS, EXPOSURE_ATTENTION_MODES, EXPOSURE_SOURCES, EXPOSURE_SUBTITLE_MODES, EXPOSURE_TOPICS,
  effectiveExposureMinutes, formatExposureDuration, type ComprehensionLevel, type ExposureAttentionMode, type ExposureSource, type ExposureSubtitleMode,
} from '@shared/learning-plan/exposure';
import { durationIndexForMinutes, durationMinutesAtIndex } from '@/domains/learning-plan/duration-options';
import type { LearningOverview } from './learning-progress';
import { ProgressMeter } from './learning-progress';
import { ExposureDuration } from './exposure-duration';
import { useExposureFeedback } from './exposure-feedback';

type IconType = ComponentType<{ size: number; color: string }>;
const attentionIcons: Record<ExposureAttentionMode, IconType> = { focused: Focus, casual: Ear, background: Radio };
const sourceIcons: Record<ExposureSource, IconType> = { youtube: SquarePlay, film_tv: Clapperboard, podcast: Podcast, music: Music2,
  audiobook: BookOpenText, social_video: Smartphone, other: CircleEllipsis };
const comprehensionLabels = ['Hardly any', 'A few parts', 'The gist', 'Most', 'Nearly all'] as const;
const comprehensionColors = ['#67717e', '#c16c47', '#b89638', '#168e91', '#298350'] as const;

/**
 * Logging time with the language, on one screen: how long, how closely, how much you followed.
 * What it was (source, topics, a note) waits behind a disclosure because most people skip it.
 */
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
  const log = useMutation(api.domains.learning_plan.exposure_interface.log);
  const showReceipt = useExposureFeedback();
  const [duration, setDuration] = useState(() => durationIndexForMinutes(Math.max(15, summary.suggestedMinutes)));
  const [comprehensionLevel, setComprehension] = useState<ComprehensionLevel>();
  const [attentionMode, setAttention] = useState<ExposureAttentionMode>();
  const [source, setSource] = useState<ExposureSource>();
  const [subtitleMode, setSubtitle] = useState<ExposureSubtitleMode>('none');
  const [topics, setTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState('');
  const [note, setNote] = useState('');
  const [details, setDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const { height } = useWindowDimensions();

  const durationMinutes = durationMinutesAtIndex(duration);
  const effective = effectiveExposureMinutes(durationMinutes, comprehensionLevel);
  const target = Math.round(summary.targetEffectiveMinutes);
  const before = Math.round(summary.effectiveMinutes);
  const after = Math.round(summary.effectiveMinutes + effective);
  const projected = summary.targetEffectiveMinutes > 0
    ? (summary.effectiveMinutes + effective) / summary.targetEffectiveMinutes : summary.progress;

  function pick() { haptic('selection'); play('interaction.subtle'); }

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
        learningProfileId, durationMinutes, comprehensionLevel, attentionMode, source,
        subtitleMode: source === 'film_tv' ? subtitleMode : undefined, topics, note: note.trim() || undefined,
      });
      play('notification.success');
      haptic('success');
      showReceipt({
        title: `${formatExposureDuration(durationMinutes)} of ${language} added`,
        detail: comprehensionLevel === undefined ? 'Time recorded. Say how much you followed next time and it counts toward today.'
          : projected >= 1 ? 'That is enough for today.' : 'Your Battery and consistency have been updated.',
        learningProfileId, entryId: id,
      });
      onSaved();
    } catch (cause) {
      play('notification.error');
      haptic('error');
      setError(cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : 'Could not add that time. Try again.');
    } finally {
      writing.current = false;
      setBusy(false);
      onSavingChange?.(false);
    }
  }

  const projection = comprehensionLevel === undefined
    ? <Label variant="caption">Pick one and it counts toward today’s {target} minutes.</Label>
    : <View style={styles.tight}>
      <View style={styles.between}>
        <Label variant="caption" color={p.text}>{projected >= 1 && summary.progress < 1 ? 'That meets today’s target'
          : `Today: ${before} → ${after} of ${target} min`}</Label>
        <Label variant="caption">{Math.round(effective)} min counted</Label>
      </View>
      <ProgressMeter label="Today’s target after this" value={Math.min(1, projected) * 100} />
    </View>;

  const content = <View style={styles.form}>
    <ExposureDuration value={durationMinutes} suggestedMinutes={summary.suggestedMinutes}
      goalComplete={summary.completed} onChange={minutes => setDuration(durationIndexForMinutes(minutes))}
      onCommit={pick} />

    <Group title="How closely?">
      <View accessibilityRole="radiogroup" accessibilityLabel="Attention" style={styles.row}>
        {EXPOSURE_ATTENTION_MODES.map(item => {
          const selected = attentionMode === item.value;
          const Icon = attentionIcons[item.value];
          return <Pressable key={item.value} accessibilityRole="radio" accessibilityHint={item.detail}
            accessibilityState={{ checked: selected, disabled: busy }} disabled={busy}
            onPress={() => { if (!selected) pick(); setAttention(item.value); }}
            style={({ pressed }) => [styles.tile, {
              borderColor: selected ? p.accent : p.border,
              backgroundColor: selected ? p.accentSoft : pressed ? p.mutedSurface : p.card,
            }]}>
            <Icon size={18} color={selected ? p.accent : p.muted} />
            <Label variant="caption" color={selected ? p.accent : p.text} style={styles.tileLabel}>{item.label}</Label>
          </Pressable>;
        })}
      </View>
      <Label variant="caption">{EXPOSURE_ATTENTION_MODES.find(item => item.value === attentionMode)?.detail ?? 'Focused time counts most.'}</Label>
    </Group>

    <Group title="How much did you follow?">
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="How much you followed">
        {COMPREHENSION_LEVELS.map((item, index) => {
          const selected = comprehensionLevel === item.value;
          const color = selected ? comprehensionColors[index] : p.muted;
          return <Pressable key={item.value} accessibilityRole="radio" accessibilityLabel={`${item.label}, about ${item.percentage}%`}
            accessibilityState={{ checked: selected, disabled: busy }} disabled={busy}
            onPress={() => { pick(); setComprehension(selected ? undefined : item.value); }}
            style={({ pressed }) => [styles.tile, styles.follow, {
              borderColor: selected ? color : p.border,
              backgroundColor: selected ? color + '1c' : pressed ? p.mutedSurface : p.card,
            }]}>
            <Label variant="caption" color={selected ? color : p.text} style={styles.tileLabel} numberOfLines={2}>{comprehensionLabels[index]}</Label>
            <Label variant="caption" color={color}>{item.percentage}%</Label>
          </Pressable>;
        })}
      </View>
      {projection}
    </Group>

    <Pressable accessibilityRole="button" accessibilityState={{ expanded: details }} disabled={busy}
      onPress={() => { play(details ? 'overlay.collapse' : 'overlay.expand'); setDetails(!details); }}
      style={styles.disclosure} hitSlop={8}>
      <Label variant="caption" color={p.accent} style={styles.tileLabel}>
        {details ? 'Hide details' : source || topics.length || note ? 'Details added' : 'What was it? (optional)'}
      </Label>
      <View style={{ transform: [{ rotate: details ? '180deg' : '0deg' }] }}><ChevronDown size={16} color={p.accent} /></View>
    </Pressable>

    {details && <Animated.View entering={FadeIn.duration(160)} style={styles.form}>
      <View style={styles.wrap}>
        {EXPOSURE_SOURCES.map(item => <Chip key={item.value} label={item.label} icon={sourceIcons[item.value]}
          selected={source === item.value} disabled={busy}
          onPress={() => { pick(); setSource(source === item.value ? undefined : item.value); setSubtitle('none'); }} />)}
      </View>
      {source === 'film_tv' && <Group title="Subtitles">
        <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Subtitle mode">
          {EXPOSURE_SUBTITLE_MODES.map(item => <Chip key={item.value} label={item.value === 'learning_language' ? language : item.label}
            selected={subtitleMode === item.value} disabled={busy} onPress={() => { pick(); setSubtitle(item.value); }} />)}
        </View>
      </Group>}
      <Group title="Topics">
        <View style={styles.wrap}>
          {[...EXPOSURE_TOPICS.map(item => item.value), ...topics.filter(topic => !EXPOSURE_TOPICS.some(item => item.value === topic))].map(topic =>
            <Chip key={topic} label={topic} selected={topics.includes(topic)}
              disabled={busy || (!topics.includes(topic) && topics.length >= 8)} onPress={() => { pick(); addTopic(topic); }} />)}
        </View>
        <View style={[styles.row, { alignItems: 'flex-end' }]}>
          <View style={styles.fill}>
            <Field label="Another topic" value={customTopic} onChangeText={setCustomTopic} maxLength={80} editable={!busy}
              returnKeyType="done" onSubmitEditing={() => {
                const next = customTopic.trim();
                if (next && !topics.includes(next)) { addTopic(next); setCustomTopic(''); }
              }} />
          </View>
          <Button label="Add" variant="secondary" disabled={busy || !customTopic.trim() || topics.includes(customTopic.trim()) || topics.length >= 8}
            onPress={() => { addTopic(customTopic.trim()); setCustomTopic(''); }} />
        </View>
      </Group>
      <Field label="Note" placeholder="A creator, phrase, or moment worth remembering…"
        value={note} onChangeText={setNote} maxLength={500} multiline editable={!busy} />
    </Animated.View>}
  </View>;

  return <View style={styles.form}>
    {Platform.OS === 'web' ? content : <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, maxHeight: Math.max(240, height * 0.62) }}>
      {content}
    </ScrollView>}
    {error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    <Button label={busy ? 'Adding…' : attentionMode ? `Add ${formatExposureDuration(durationMinutes)}` : 'Choose how closely first'}
      disabled={busy || !attentionMode} onPress={() => void save()} />
  </View>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.tight}>
    <Label variant="caption" style={styles.groupTitle}>{title}</Label>
    {children}
  </View>;
}

function Chip({ label, icon: Icon, selected, disabled, onPress }: {
  label: string; icon?: IconType; selected: boolean; disabled: boolean; onPress: () => void;
}) {
  const p = useColors();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.chip, {
      opacity: disabled && !selected ? .45 : 1,
      borderColor: selected ? p.accent : p.border,
      backgroundColor: selected ? p.accentSoft : pressed ? p.mutedSurface : p.card,
    }]}>
    {Icon && <Icon size={15} color={selected ? p.accent : p.muted} />}
    <Label variant="caption" color={selected ? p.accent : p.text} style={styles.tileLabel}>{label}</Label>
  </Pressable>;
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  tight: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
  fill: { flex: 1, minWidth: 0 },
  groupTitle: { fontFamily: 'Inter-SemiBold', textTransform: 'uppercase', letterSpacing: .6, fontSize: 11 },
  tile: { flex: 1, minWidth: 0, minHeight: 56, borderWidth: 1, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingHorizontal: 4, paddingVertical: space.sm },
  follow: { minHeight: 60 },
  tileLabel: { fontFamily: 'Inter-SemiBold', textAlign: 'center' },
  disclosure: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: space.md, borderWidth: 1, borderRadius: radius.pill },
});
