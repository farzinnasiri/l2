import { useMemo } from 'react';
import { Host, Picker } from '@expo/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { Pause, Rabbit, Turtle, Volume2 } from 'lucide-react-native';
import { ProfileChoice as Choice } from './profile-choice';
import { useVoicePreview } from './voice-preview';
import { IconButton, Label, useColors } from '@/components/ui';
import { birthYearBounds } from '@/domains/learning-profile/birth-year';
import { LANGUAGES, LANGUAGE_CODES, type LanguageCode } from '@shared/learning-profile/languages';
import { COACH_STYLES } from '@shared/learning-profile/profile_options';
import { VOICES } from '@/platform/audio/tts-config';

export type CoachStyle = 1 | 2 | 3 | 4 | 5;
export type SpeechSpeed = 'slow' | 'normal' | 'fast';

export function BirthYearField({ value, onChange, disabled }: { value: string; onChange: (year: string) => void; disabled?: boolean }) {
  const p = useColors();
  const years = useMemo(() => {
    const { earliest, latest } = birthYearBounds();
    return Array.from({ length: latest - earliest + 1 }, (_, index) => String(latest - index));
  }, []);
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

export function LanguageFields({ value, onChange, status }: {
  value: LanguageCode;
  onChange: (language: LanguageCode) => void;
  status: (language: LanguageCode) => string | undefined;
}) {
  return <View accessibilityRole="radiogroup" accessibilityLabel="Learning language" style={{ gap: 10 }}>
    {LANGUAGE_CODES.map(code => <Choice key={code} label={`${LANGUAGES[code].flag}  ${LANGUAGES[code].label}`}
      detail={[LANGUAGES[code].nativeLabel, status(code)].filter(Boolean).join(' · ')}
      selected={code === value} onPress={() => onChange(code)} />)}
  </View>;
}

export function CoachStyleFields({ value, onChange }: { value: CoachStyle | null; onChange: (value: CoachStyle) => void }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel="Persona" style={{ gap: 10 }}>
    {COACH_STYLES.map(option => <Choice key={option.id} label={`${option.icon}  ${option.title}`} detail={option.desc}
      selected={value === option.id} onPress={() => onChange(option.id as CoachStyle)} />)}
  </View>;
}

const samples: Record<LanguageCode, string> = {
  it: 'Ciao, piacere di conoscerti.',
  fr: 'Bonjour, enchanté de vous rencontrer.',
  es: 'Hola, encantado de conocerte.',
  de: 'Hallo, schön dich kennenzulernen.',
};

export function VoiceFields({ voice, speed, onVoice, onSpeed, language }: {
  voice: string; speed: SpeechSpeed; onVoice: (value: string) => void; onSpeed: (value: SpeechSpeed) => void;
  language: LanguageCode;
}) {
  const preview = useVoicePreview();
  const colors = useColors();
  const speeds = speed === 'fast' ? ['slow', 'normal', 'fast'] as const : ['slow', 'normal'] as const;
  const previewError = !preview.available ? <Label variant="caption">Voice previews are available after setup.</Label> : preview.error && <Label variant="caption" accessibilityLiveRegion="polite">The voice preview is unavailable. Try again.</Label>;
  function previewButton(option: typeof VOICES[number], size = 20) {
    const playing = preview.activeVoice === option.id && preview.playing;
    return preview.available && <IconButton icon={playing ? Pause : Volume2} size={size}
      label={playing ? `Pause ${option.label} preview` : `Preview ${option.label}`}
      disabled={preview.loading && preview.activeVoice === option.id}
      onPress={() => void preview.play(samples[language], language, option.id, speed)} />;
  }
  return <>
    <View style={voiceStyles.group}>
      <Label style={voiceStyles.heading}>Select Voice</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Voice" style={voiceStyles.choices}>
        {VOICES.map(option => {
          const selected = voice === option.id;
          return <View key={option.id} style={[voiceStyles.voice, { borderColor: selected ? colors.accent : colors.border,
            backgroundColor: selected ? colors.accent + '0d' : colors.background,
            boxShadow: selected ? `0 0 0 1px ${colors.accent}` : undefined }]}>
            <Pressable accessibilityRole="radio" accessibilityLabel={`${option.label}, ${option.gender}, ${option.description}`}
              accessibilityState={{ checked: selected }} onPress={() => onVoice(option.id)}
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
          return <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            onPress={() => onSpeed(option)}
            style={[voiceStyles.speed, selected && { backgroundColor: colors.accent }]}>
            <Icon size={16} color={ink} />
            <Label style={voiceStyles.heading} color={ink}>{option[0].toUpperCase() + option.slice(1)}</Label>
          </Pressable>;
        })}
      </View>
    </View>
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
