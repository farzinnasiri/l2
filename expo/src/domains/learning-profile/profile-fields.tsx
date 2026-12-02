import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useMemo, useState } from 'react';
import { Host, Picker } from '@expo/ui';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ChevronDown, Pause, Rabbit, Sparkles, Turtle, Volume2 } from 'lucide-react-native';
import { ProfileChoice as Choice } from './profile-choice';
import { useVoicePreview } from './voice-preview';
import { Button, Card, Field, IconButton, Label, useColors } from '@/components/ui';
import { LANGUAGE_ARCHETYPES, type LanguageArchetypeId } from '@l2/domains/learning-profile/language-archetypes';
import { birthYearBounds } from '@l2/domains/learning-profile/birth-year';
import { LANGUAGES, LANGUAGE_CODES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { PROFICIENCY_LEVELS, type ProficiencyLevelId } from '@l2/domains/learning-profile/proficiency';
import { INTEREST_CATEGORIES, MAX_READING_INTERESTS, interestById } from '@l2/domains/learning-profile/interests';
import { COACH_STYLES, INTEREST_AREAS } from '@l2/domains/learning-profile/profile-options';
import {
  DESIRED_LANGUAGE_SELF_CONTEXTS, DESIRED_LANGUAGE_SELF_QUALITIES,
  DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT, DESIRED_LANGUAGE_SELF_QUALITY_LIMIT, type DesiredLanguageSelf,
} from '@l2/domains/learning-profile/desired-language-self';
import type { ExposureChannel, TrainingRhythm } from '@l2/domains/learning-profile/model';
import { DEFAULT_VOICE, VOICES } from '@l2/platform/audio/tts-config';

import { FEATURES } from '@l2/constants/features';

export type CoachStyle = 1 | 2 | 3 | 4 | 5;
export type SpeechSpeed = 'slow' | 'normal' | 'fast';

// Copy matches src/domains/learning-profile/ui/onboarding/language-life-step.tsx.
const rhythms: { id: TrainingRhythm; label: string; detail: string }[] = [
  { id: 'pulse', label: 'Pulse', detail: 'Deep training days with lighter consolidation between.' },
  { id: 'flow', label: 'Flow', detail: 'A balanced mix of language work on most active days.' },
  { id: 'immersion', label: 'Immersion', detail: 'Broad input and output whenever you train.' },
];

const exposures: { id: ExposureChannel; label: string }[] = [
  { id: 'l2_only', label: 'Mostly inside learning tools' }, { id: 'media', label: 'Media and reading' },
  { id: 'people', label: 'People and community' }, { id: 'work_study', label: 'Work or study' },
  { id: 'local_environment', label: 'Daily life around me' },
];

const MAX_INTEREST_AREAS = 5;

function toggle<T>(selected: T[], item: T, limit: number) {
  if (selected.includes(item)) return selected.filter(value => value !== item);
  return selected.length < limit ? [...selected, item] : selected;
}

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

export function BirthYearField({ value, onChange, disabled }: { value: string; onChange: (year: string) => void; disabled?: boolean }) {
  const p = useColors();
  const years = useMemo(() => {
    const { earliest, latest } = birthYearBounds();
    return Array.from({ length: latest - earliest + 1 }, (_, index) => String(latest - index));
  }, []);
  // Keep previously saved values visible even when they fall outside the current picker range.
  const options = value && !years.includes(value) ? [value, ...years] : years;

  return <View style={{ alignItems: 'center', gap: 8, marginTop: 12 }}>
    <Label variant="caption">Birth year</Label>
    <Host colorScheme={p.dark ? 'dark' : 'light'} seedColor={p.accent} matchContents={{ vertical: true }}
      style={{ width: 208, minHeight: 48, justifyContent: 'center' }}>
      <Picker selectedValue={value} onValueChange={onChange} accessibilityLabel="Birth year" enabled={!disabled}>
        {!value && <Picker.Item label="Choose year" value="" />}
        {options.map(year => <Picker.Item key={year} label={year} value={year} />)}
      </Picker>
    </Host>
  </View>;
}

export function LanguageFields({ value, onChange, status, disabled }: {
  value: LanguageCode | null;
  onChange: (language: LanguageCode) => void;
  status?: (language: LanguageCode) => string | undefined;
  disabled?: boolean;
}) {
  const { width } = useWindowDimensions();
  const grid = width >= 640 && !status;
  return <View accessibilityRole="radiogroup" accessibilityLabel="Learning language"
    style={grid ? wrap : { gap: 10 }}>
    {LANGUAGE_CODES.map(code => <Choice key={code} label={`${LANGUAGES[code].flag}  ${LANGUAGES[code].label}`}
      detail={[LANGUAGES[code].nativeLabel, status?.(code)].filter(Boolean).join(' · ')}
      selected={code === value} disabled={disabled} onPress={() => onChange(code)}
      style={grid ? { width: '48%' } : undefined} />)}
  </View>;
}

export function ProficiencyFields({ value, onChange }: { value: ProficiencyLevelId | null; onChange: (value: ProficiencyLevelId) => void }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel="Starting level" style={{ gap: 10 }}>
    {PROFICIENCY_LEVELS.map(option => <Choice key={option.id} label={`${option.icon}  ${option.title}  ${option.band}`}
      detail={option.desc} selected={value === option.id} onPress={() => onChange(option.id as ProficiencyLevelId)} />)}
  </View>;
}

const coreInterestAreas = INTEREST_AREAS.filter(area => area.category === 'core');
const moreInterestAreas = INTEREST_AREAS.filter(area => area.category === 'more');

export function InterestAreaFields({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const p = useColors();
  const [showMore, setShowMore] = useState(() => moreInterestAreas.some(area => value.includes(area.id)));
  const card = (option: typeof INTEREST_AREAS[number]) => <Choice key={option.id} multiple label={`${option.icon}  ${option.label}`}
    detail={option.desc} selected={value.includes(option.id)}
    disabled={!value.includes(option.id) && value.length >= MAX_INTEREST_AREAS}
    onPress={() => onChange(toggle(value, option.id, MAX_INTEREST_AREAS))} />;
  function surprise() {
    const shuffled = [...INTEREST_AREAS].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 3 + Math.floor(Math.random() * 3)).map(area => area.id);
    if (selected.some(id => moreInterestAreas.some(area => area.id === id))) setShowMore(true);
    onChange(selected);
  }
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Label variant="caption" accessibilityLiveRegion="polite">{value.length} of {MAX_INTEREST_AREAS} selected</Label>
      <Pressable accessibilityRole="button" onPress={surprise}
        style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, opacity: pressed ? 0.7 : 1 })}>
        <Sparkles size={16} color={p.accent} /><Label variant="caption">Surprise me</Label>
      </Pressable>
    </View>
    <View style={{ gap: 8 }}>{coreInterestAreas.map(card)}</View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: showMore }} onPress={() => setShowMore(!showMore)}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 12, borderRadius: 12, opacity: pressed ? 0.7 : 1 })}>
      <Label variant="caption" style={{ fontFamily: 'Inter-SemiBold' }}>
        {showMore ? 'Fewer situations' : `More situations (${moreInterestAreas.length})`}
      </Label>
      <ChevronDown size={16} color={p.muted} style={{ transform: [{ rotate: showMore ? '180deg' : '0deg' }] }} />
    </Pressable>
    {showMore && <Animated.View entering={FadeIn.duration(motionDuration.ui).easing(motionEasing.out)} exiting={FadeOut.duration(motionDuration.press).easing(motionEasing.out)} style={{ gap: 8 }}>
      {moreInterestAreas.map(card)}
    </Animated.View>}
  </>;
}

export function ReadingInterestFields({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const [categoryId, setCategory] = useState(INTEREST_CATEGORIES[0].id);
  const [search, setSearch] = useState('');
  const category = INTEREST_CATEGORIES.find(item => item.id === categoryId) ?? INTEREST_CATEGORIES[0];
  const query = search.trim().toLocaleLowerCase();
  const items = query ? INTEREST_CATEGORIES.flatMap(item => item.items)
    .filter(item => item.label.toLocaleLowerCase().includes(query)) : category.items;

  return <>
    <Field label="Search reading interests" value={search} onChangeText={setSearch} placeholder="Search all interests" autoCapitalize="none" />
    <Label variant="caption" accessibilityLiveRegion="polite">{value.length} of {MAX_READING_INTERESTS} selected</Label>
    {value.length > 0 && <Card>
      <Label variant="caption">Selected interests</Label>
      <View style={wrap}>
        {value.map(id => {
          const item = interestById(id);
          return item && <Button key={id} label={`Remove ${item.emoji} ${item.label}`} variant="ghost"
            onPress={() => onChange(value.filter(selected => selected !== id))} />;
        })}
      </View>
    </Card>}
    {!query && <View accessibilityRole="radiogroup" accessibilityLabel="Interest categories" style={wrap}>
      {INTEREST_CATEGORIES.map(item => <Choice key={item.id} label={`${item.emoji} ${item.label}`}
        selected={categoryId === item.id} onPress={() => setCategory(item.id)} style={{ flexGrow: 1 }} />)}
    </View>}
    <View style={wrap}>
      {items.map(item => <Choice key={item.id} multiple label={`${item.emoji} ${item.label}`} selected={value.includes(item.id)}
        style={{ flexGrow: 1 }} disabled={!value.includes(item.id) && value.length >= MAX_READING_INTERESTS}
        onPress={() => onChange(toggle(value, item.id, MAX_READING_INTERESTS))} />)}
    </View>
    {!items.length && <Label variant="muted">No interests match that search.</Label>}
  </>;
}

export function CoachStyleFields({ value, onChange }: { value: CoachStyle | null; onChange: (value: CoachStyle) => void }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel="Coach style" style={{ gap: 10 }}>
    {COACH_STYLES.map(option => <Choice key={option.id} label={`${option.icon}  ${option.title}`} detail={option.desc}
      selected={value === option.id} onPress={() => onChange(option.id as CoachStyle)} />)}
  </View>;
}

export function LanguageSelfFields({ page, value, onChange }: {
  page: 'contexts' | 'qualities'; value: DesiredLanguageSelf; onChange: (value: DesiredLanguageSelf) => void;
}) {
  const contexts = page === 'contexts';
  const limit = contexts ? DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT : DESIRED_LANGUAGE_SELF_QUALITY_LIMIT;
  return <>
    <Label variant="heading">{contexts ? 'Where do you want to use it?' : 'How do you want to come across?'}</Label>
    <Label variant="caption" accessibilityLiveRegion="polite">{value[page].length} of {limit} selected</Label>
    {contexts ? DESIRED_LANGUAGE_SELF_CONTEXTS.map(option => <Choice key={option.id} multiple label={`${option.emoji}  ${option.label}`}
      detail={option.note} selected={value.contexts.includes(option.id)}
      disabled={!value.contexts.includes(option.id) && value.contexts.length >= limit}
      onPress={() => onChange({ ...value, contexts: toggle(value.contexts, option.id, limit) })} />)
      : <View style={wrap}>{DESIRED_LANGUAGE_SELF_QUALITIES.map(option => <Choice key={option.id} multiple label={option.label}
        selected={value.qualities.includes(option.id)} style={{ flexGrow: 1 }}
        disabled={!value.qualities.includes(option.id) && value.qualities.length >= limit}
        onPress={() => onChange({ ...value, qualities: toggle(value.qualities, option.id, limit) })} />)}</View>}
  </>;
}

const archetypePortraits: Record<LanguageArchetypeId, number> = {
  'de-outspoken': require('../../../../public/images/language-archetypes/de-outspoken-illustrated.webp') as number,
  'de-precise': require('../../../../public/images/language-archetypes/de-precise-illustrated.webp') as number,
  'de-reflective': require('../../../../public/images/language-archetypes/de-reflective-illustrated.webp') as number,
  'es-charismatic': require('../../../../public/images/language-archetypes/es-charismatic-illustrated.webp') as number,
  'es-easygoing': require('../../../../public/images/language-archetypes/es-easygoing-illustrated.webp') as number,
  'es-passionate': require('../../../../public/images/language-archetypes/es-passionate-illustrated.webp') as number,
  'fr-elegant': require('../../../../public/images/language-archetypes/fr-elegant-illustrated.webp') as number,
  'fr-poetic': require('../../../../public/images/language-archetypes/fr-poetic-illustrated.webp') as number,
  'fr-spirited': require('../../../../public/images/language-archetypes/fr-spirited-illustrated.webp') as number,
  'it-elegant': require('../../../../public/images/language-archetypes/it-elegant-illustrated.webp') as number,
  'it-passionate': require('../../../../public/images/language-archetypes/it-passionate-illustrated.webp') as number,
  'it-playful': require('../../../../public/images/language-archetypes/it-playful-illustrated.webp') as number,
};

export function ArchetypeFields({ language, value, onChange }: { language: LanguageCode; value: LanguageArchetypeId | null; onChange: (value: LanguageArchetypeId | null) => void }) {
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  return <>
    <View accessibilityRole="radiogroup" accessibilityLabel="Your expression style"
      style={wide ? { flexDirection: 'row', gap: 10 } : { gap: 10 }}>
      {LANGUAGE_ARCHETYPES[language].map(option => <Choice key={option.id} label={option.name}
        detail={`${option.description}\n\n“${option.example}”\n${option.translation}`}
        leading={<Image source={archetypePortraits[option.id]} alt="" accessible={false} contentFit="cover"
          contentPosition="top center" style={{ width: wide ? '100%' : 76, height: wide ? 208 : 136, borderRadius: 8 }} />}
        style={wide ? { flex: 1, flexDirection: 'column', alignItems: 'stretch' } : undefined}
        selected={value === option.id} onPress={() => onChange(value === option.id ? null : option.id)} />)}
    </View>
    <Button label="I’m still discovering" selected={value === null} variant="ghost" onPress={() => onChange(null)} />
    <Label variant="caption" style={{ textAlign: 'center' }}>Optional. You can change this anytime in Settings.</Label>
  </>;
}

export function LanguageLifeFields({ rhythm, exposure, onRhythm, onExposure }: {
  rhythm: TrainingRhythm; exposure: ExposureChannel[];
  onRhythm: (value: TrainingRhythm) => void; onExposure: (value: ExposureChannel[]) => void;
}) {
  return <>
    <Label variant="caption" style={{ fontFamily: 'Inter-SemiBold' }}>Training rhythm</Label>
    {rhythms.map(option => <Choice key={option.id} label={option.label} detail={option.detail}
      selected={rhythm === option.id} onPress={() => onRhythm(option.id)} />)}
    <Label variant="caption" style={{ fontFamily: 'Inter-SemiBold' }}>Where you already meet the language</Label>
    {exposures.map(option => <Choice key={option.id} multiple label={option.label} selected={exposure.includes(option.id)}
      onPress={() => {
        const next = option.id === 'l2_only' ? [] : toggle(exposure.filter(item => item !== 'l2_only'), option.id, 4);
        onExposure(next.length ? next : ['l2_only']);
      }} />)}
  </>;
}

const samples: Record<LanguageCode, string> = {
  it: 'Ciao, piacere di conoscerti.',
  fr: 'Bonjour, enchanté de vous rencontrer.',
  es: 'Hola, encantado de conocerte.',
  de: 'Hallo, schön dich kennenzulernen.',
};

export function VoiceFields({ voice, speed, onVoice, onSpeed, language, disabled, setup = true }: {
  voice: string; speed: SpeechSpeed; onVoice: (value: string) => void; onSpeed: (value: SpeechSpeed) => void;
  language?: LanguageCode; disabled?: boolean; setup?: boolean;
}) {
  const preview = useVoicePreview();
  const colors = useColors();
  const sample = setup ? 'This is how your daily words and stories will sound.' : language ? samples[language] : '';
  const canPreview = FEATURES.TTS_ENABLED && preview.available && !!language;
  const speeds = speed === 'fast' ? ['slow', 'normal', 'fast'] as const : ['slow', 'normal'] as const;
  const previewError = !preview.available ? <Label variant="caption">Voice previews are available after setup.</Label> : preview.error && <Label variant="caption" accessibilityLiveRegion="polite">The voice preview is unavailable. Try again.</Label>;
  function previewButton(option: typeof VOICES[number], size = 20) {
    const playing = preview.activeVoice === option.id && preview.playing;
    return canPreview && <IconButton icon={playing ? Pause : Volume2} size={size}
      label={playing ? `Pause ${option.label} preview` : `Preview ${option.label}`}
      disabled={disabled || (preview.loading && preview.activeVoice === option.id)}
      onPress={() => {
        if (setup) onVoice(option.id);
        void preview.play(sample, language, option.id, speed);
      }} />;
  }
  if (!setup) return <>
    <View style={voiceStyles.group}>
      <Label style={voiceStyles.heading}>Select Voice</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Voice" style={voiceStyles.choices}>
        {VOICES.map(option => {
          const selected = voice === option.id;
          return <View key={option.id} style={[voiceStyles.voice, { borderColor: selected ? colors.accent : colors.border,
            backgroundColor: selected ? colors.accent + '0d' : colors.background,
            boxShadow: selected ? `0 0 0 1px ${colors.accent}` : undefined }]}>
            <Pressable accessibilityRole="radio" accessibilityLabel={`${option.label}, ${option.gender}, ${option.description}`}
              accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={() => onVoice(option.id)}
              style={voiceStyles.pickVoice}>
              <View style={[voiceStyles.radio, { borderColor: selected ? colors.accent : colors.muted }]}>
                {selected && <View style={[voiceStyles.radioSelection, { backgroundColor: colors.accent }]} />}
              </View>
              <View style={voiceStyles.voiceCopy}>
                <Label style={voiceStyles.heading}>{option.label}</Label>
                <Label variant="caption" style={voiceStyles.description}>{option.gender} • {option.description}</Label>
              </View>
            </Pressable>
            {previewButton(option, 16)}
          </View>;
        })}
      </View>
      {previewError}
    </View>
    <View style={voiceStyles.group}>
      <Label style={voiceStyles.heading}>Default Speed</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Default speed" style={[voiceStyles.speeds, { backgroundColor: colors.accent + '06' }]}>
        {speeds.map(option => {
          const selected = speed === option;
          const Icon = option === 'slow' ? Turtle : Rabbit;
          const ink = selected ? colors.onAccent : colors.text;
          return <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
            disabled={disabled} onPress={() => onSpeed(option)}
            style={[voiceStyles.speed, selected && { backgroundColor: colors.accent }]}>
            <Icon size={16} color={ink} />
            <Label style={voiceStyles.heading} color={ink}>{option[0].toUpperCase() + option.slice(1)}</Label>
          </Pressable>;
        })}
      </View>
    </View>
  </>;
  return <>
    <Label variant="heading">Voice</Label>
    <View accessibilityRole="radiogroup" accessibilityLabel="Voice" style={{ gap: 8 }}>
      {VOICES.map(option => <View key={option.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Choice style={{ flex: 1 }} label={option.label} detail={`${option.gender} · ${option.description}`}
          selected={voice === option.id} disabled={disabled} onPress={() => onVoice(option.id)} />
        {previewButton(option)}
      </View>)}
    </View>
    {previewError}
    <Label variant="heading">Default speed</Label>
    <View accessibilityRole="radiogroup" accessibilityLabel="Default speed" style={wrap}>
      {speeds.map(option => <Choice key={option} label={option[0].toUpperCase() + option.slice(1)}
        style={{ flex: 1 }} selected={speed === option} disabled={disabled} onPress={() => {
          onSpeed(option);
          if (canPreview) void preview.play('You can slow playback down while learning, then return to default speed.', language, voice, option, false);
        }} />)}
    </View>
    <Button variant="ghost" label="Reset" onPress={() => { onVoice(DEFAULT_VOICE); onSpeed('normal'); }} />
  </>;
}

const voiceStyles = StyleSheet.create({
  group: { gap: 12 },
  choices: { gap: 8 },
  heading: { fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  voice: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, minHeight: 62, paddingLeft: 12, paddingRight: 6 },
  pickVoice: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  voiceCopy: { minWidth: 0, flex: 1 },
  description: { fontSize: 12, lineHeight: 16 },
  radio: { alignItems: 'center', justifyContent: 'center', width: 16, height: 16, borderRadius: 8, borderWidth: 1 },
  radioSelection: { width: 9, height: 9, borderRadius: 8 },
  speeds: { flexDirection: 'row', padding: 4, borderRadius: 8 },
  speed: { flex: 1, flexDirection: 'row', gap: 12, minHeight: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
});
