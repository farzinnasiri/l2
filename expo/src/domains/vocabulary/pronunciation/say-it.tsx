import { useAction, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Mic, Play, Square, Volume2 } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { isShortPronunciationTarget, MAX_PRONUNCIATION_SECONDS } from '@shared/audio/pronunciation';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { Sheet } from '@/components/sheet';
import { Label, roundFill, useColors } from '@/components/ui';
import { DEFAULT_VOICE } from '@/platform/audio/tts-config';
import { useL2 } from '@/shell/l2-provider';
import { space, type } from '@/theme/tokens';
import { loadSpeech, speechWav } from '../speech-wav';
import { useSayItAudio } from './say-it-audio';

type Result = FunctionReturnType<typeof api.domains.vocabulary.pronunciation_interface.assess>;
type Assessed = Extract<Result, { status: 'assessed' }>;
type Issue = Extract<Result, { status: 'retry' }>['issue'];
type Phase = 'loading' | 'ready' | 'recording' | 'checking';

const retryHelp: Record<Issue, string> = {
  too_quiet: 'That was too quiet to hear. Move closer and try again.',
  too_short: 'I only caught part of it. Say the whole thing after you tap.',
  too_long: 'That ran long. Try just the word or phrase.',
  clipped: 'That was too loud. Hold the phone a little farther away.',
  unclear: 'Too much background noise. Try somewhere quieter.',
  reference: 'Couldn’t use my example this time. Try again.',
};
const bandName = { native: 'Native-like', clear: 'Clear', different: 'Getting there', off: 'Not yet' } as const;
const respellings = new Map<string, string | null>();

function band(score: number) {
  return score >= 85 ? 'native' : score >= 70 ? 'clear' : score >= 50 ? 'different' : 'off';
}

function tipText(result: Assessed) {
  const { tip, parts } = result;
  if (!tip) return null;
  const part = tip.part === null ? undefined : parts[tip.part];
  switch (tip.kind) {
    case 'longer_consonant': {
      const next = tip.part === null ? undefined : parts[tip.part + 1];
      const letters = part && next ? `${part.text.slice(-1)}${next.text[0]}`.toLocaleLowerCase() : null;
      return letters ? `Hold the “${letters}” longer. A double consonant lasts about twice as long.` : 'Hold the double consonant longer.';
    }
    case 'shorter_consonant':
      return part ? `Keep the “${part.text[0].toLocaleLowerCase()}” quick. It’s a single consonant.` : 'Keep the single consonant quick.';
    case 'sound':
      return part ? `“${part.text}” sounded least like mine. Tap it to compare.` : null;
    case 'pace':
      return 'Say it at an easy pace, in one breath.';
  }
}

/** A round mic next to Hear. Opens Say it for a word or short phrase. */
export function SayItButton({ text, language, learningProfileId }: {
  text: string; language: LanguageCode; learningProfileId: Id<'learningProfiles'>;
}) {
  const colors = useColors();
  const enabled = useQuery(api.domains.vocabulary.interface.isPronunciationPracticeEnabled, {});
  const [open, setOpen] = useState(false);
  // Android can't record PCM, and the engine needs it.
  if (!enabled || Platform.OS === 'android' || !isShortPronunciationTarget(text.trim())) return null;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Say “${text}”`} hitSlop={4} onPress={() => setOpen(true)}
      style={({ pressed }) => [styles.round, { backgroundColor: roundFill(colors, pressed) }]}>
      <Mic size={17} color={colors.text} />
    </Pressable>
    <Sheet open={open} title="Say it" variant="adaptive" maxWidth={440} onClose={() => setOpen(false)}>
      {open && <SayIt text={text.trim()} language={language} learningProfileId={learningProfileId} />}
    </Sheet>
  </>;
}

function SayIt({ text, language, learningProfileId }: { text: string; language: LanguageCode; learningProfileId: Id<'learningProfiles'> }) {
  const colors = useColors();
  const { profile } = useL2();
  const speak = useAction(api.platform.ai.interface.generateSpeech);
  const assess = useAction(api.domains.vocabulary.pronunciation_interface.assess);
  const phonetics = useAction(api.domains.vocabulary.pronunciation_interface.phonetics);
  const audio = useSayItAudio();
  const voiceId = profile?.voice ?? DEFAULT_VOICE;
  const [phase, setPhase] = useState<Phase>('loading');
  const [result, setResult] = useState<Assessed>();
  const [previous, setPrevious] = useState<number>();
  const [message, setMessage] = useState('');
  const [respelling, setRespelling] = useState(respellings.get(`${language}|${text}`));
  const [playing, setPlaying] = useState<'reference' | 'take' | 'compare' | null>(null);
  const reference = useRef<ArrayBuffer>(null);
  const [hasReference, setHasReference] = useState(false);
  const alive = useRef(true);
  const heard = useRef(false);
  const quietSince = useRef<number>(null);

  useEffect(() => {
    alive.current = true;
    void (async () => {
      try {
        const pcm = await loadSpeech({ text, language: LANGUAGES[language].label, voiceId, speed: 'normal' }, speak);
        const wav = speechWav(pcm);
        reference.current = wav.slice(44).buffer;
        audio.setReference(wav);
        if (alive.current) { setHasReference(true); setPhase('ready'); }
      } catch {
        if (alive.current) { setMessage('Couldn’t load my example. Close this and try again.'); setPhase('ready'); }
      }
    })();
    const key = `${language}|${text}`;
    if (!respellings.has(key)) {
      void phonetics({ learningProfileId, term: text, format: 'respelling' })
        .then(value => { respellings.set(key, value); if (alive.current) setRespelling(value); })
        .catch(() => {});
    }
    return () => { alive.current = false; audio.stop(); void audio.cancelRecording(); };
    // The example and respelling load once per sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function play(which: 'reference' | 'take' | 'compare', part?: number | null) {
    if (playing === which && part === undefined) { audio.stop(); setPlaying(null); return; }
    setPlaying(which);
    const piece = part === null || part === undefined ? undefined : result?.parts[part];
    try {
      if (which === 'compare') {
        await audio.play('reference', piece?.reference ?? undefined);
        await new Promise(resolve => setTimeout(resolve, 250));
        await audio.play('take', piece?.attempt ?? undefined);
      } else {
        await audio.play(which);
      }
    } catch {}
    if (alive.current) setPlaying(null);
  }

  async function finish() {
    if (phase !== 'recording') return;
    setPhase('checking');
    try {
      const pcm = await audio.stopRecording();
      if (!pcm || !reference.current) throw new Error('Nothing recorded');
      const next = await assess({ learningProfileId, text, voiceId, reference: reference.current, attempt: pcm });
      if (!alive.current) return;
      if (next.status === 'retry') {
        setMessage(retryHelp[next.issue]);
      } else {
        setPrevious(result?.score);
        setResult(next);
        setMessage('');
      }
    } catch {
      if (alive.current) setMessage('Couldn’t check that take. Try again.');
    }
    if (alive.current) setPhase('ready');
  }

  async function record() {
    if (phase === 'recording') return void finish();
    if (phase !== 'ready' || !hasReference) return;
    setMessage('');
    audio.stop();
    setPlaying(null);
    try {
      const started = await audio.startRecording();
      if (started !== 'started') {
        setMessage(started === 'denied' ? 'Allow the microphone to practice saying it.' : 'Allow the microphone in Settings to practice saying it.');
        return;
      }
      heard.current = false;
      quietSince.current = null;
      setPhase('recording');
    } catch {
      setMessage('Couldn’t start the microphone. Try again.');
    }
  }

  // Stop by itself once the learner has spoken and gone quiet, or near the length limit.
  const listen = useEffectEvent(() => {
    if (audio.elapsed >= MAX_PRONUNCIATION_SECONDS - 1.2) return void finish();
    const level = audio.level;
    if (level === null) return;
    if (level > -30) { heard.current = true; quietSince.current = null; return; }
    if (heard.current && level < -42) {
      quietSince.current ??= Date.now();
      if (Date.now() - quietSince.current > 850) void finish();
    }
  });
  useEffect(() => { if (phase === 'recording') listen(); }, [audio.elapsed, audio.level, phase]);

  const tip = result ? tipText(result) : null;
  const score = result?.score;
  const tone = (value: number | null) => value === null ? colors.text
    : value >= 80 ? colors.success : value >= 60 ? colors.warning : colors.danger;
  const caption = message || (phase === 'loading' ? 'Getting my example ready…'
    : phase === 'recording' ? 'Listening… tap to stop'
      : phase === 'checking' ? 'Listening back…'
        : result ? 'Tap a part to hear mine, then yours.' : `Hear it, then tap the mic and say “${text}”.`);

  return <View style={styles.body}>
    <View style={styles.target} accessibilityLanguage={language}>
      {result && result.parts.length > 1
        ? <View style={styles.parts}>
          {result.parts.map((part, index) => {
            const joined = index > 0 && result.parts[index - 1].to === part.from;
            const focus = index === result.focus;
            return <View key={index} style={styles.partRow}>
              {joined ? <Text style={[styles.dot, { color: colors.muted }]}>·</Text> : index > 0 ? <Text style={styles.space}> </Text> : null}
              <Pressable accessibilityRole="button" hitSlop={6} disabled={phase !== 'ready' || !part.reference}
                accessibilityLabel={`Compare “${part.text}”${part.score === null ? '' : `, ${part.score}`}`}
                onPress={() => void play('compare', index)}
                style={({ pressed }) => [styles.part, focus && { backgroundColor: colors.warningSoft }, pressed && { opacity: 0.6 }]}>
                <Text style={[styles.word, { color: tone(part.score), textDecorationLine: focus ? 'underline' : 'none' }]}>{part.text}</Text>
              </Pressable>
            </View>;
          })}
        </View>
        : <Text style={[styles.word, { color: score === undefined ? colors.text : tone(score), textAlign: 'center' }]}>{text}</Text>}
      {!!respelling && <Label variant="muted" style={styles.center}>{respelling}</Label>}
    </View>

    {result && <View style={styles.result} accessibilityLiveRegion="polite">
      <View style={styles.scoreRow}>
        <Text style={[styles.score, { color: tone(result.score) }]}>{result.score}</Text>
        <View>
          <Label variant="heading">{bandName[band(result.score)]}</Label>
          {previous !== undefined && <Label variant="caption" color={colors.muted}>Last try {previous}</Label>}
        </View>
      </View>
      {!!tip && <Label style={styles.center}>{tip}</Label>}
    </View>}

    <View style={styles.controls}>
      <SideButton label={playing === 'reference' ? 'Stop' : 'Hear mine'} icon={playing === 'reference' ? Square : Volume2}
        disabled={phase !== 'ready' || !hasReference} onPress={() => void play('reference')} />
      <Pressable accessibilityRole="button"
        accessibilityLabel={phase === 'recording' ? 'Stop recording' : phase === 'checking' ? 'Checking your take' : `Say “${text}”`}
        accessibilityState={{ busy: phase === 'checking' || phase === 'loading' }}
        disabled={phase === 'checking' || phase === 'loading'} onPress={() => void record()}
        style={({ pressed }) => [styles.mic, {
          backgroundColor: phase === 'recording' ? colors.danger : colors.accent,
          opacity: pressed ? 0.8 : phase === 'loading' ? 0.5 : 1,
          transform: [{ scale: phase === 'recording' && audio.level !== null ? 1 + Math.max(0, Math.min(0.12, (audio.level + 50) / 300)) : 1 }],
        }]}>
        {phase === 'checking' || phase === 'loading'
          ? <ActivityIndicator color={colors.onAccent} />
          : phase === 'recording' ? <Square size={24} color={colors.onAccent} fill={colors.onAccent} /> : <Mic size={28} color={colors.onAccent} />}
      </Pressable>
      <SideButton label={playing === 'take' ? 'Stop' : 'Hear yours'} icon={playing === 'take' ? Square : Play}
        disabled={phase !== 'ready' || !result} onPress={() => void play('take')} />
    </View>
    <Label variant="caption" color={message ? colors.danger : colors.muted} style={styles.center} accessibilityLiveRegion="polite">{caption}</Label>
  </View>;
}

function SideButton({ label, icon: Icon, disabled, onPress }: {
  label: string; icon: typeof Mic; disabled: boolean; onPress: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.side, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}>
    <View style={[styles.sideCircle, { backgroundColor: roundFill(colors, false) }]}><Icon size={20} color={colors.text} /></View>
    <Label variant="caption" color={colors.muted}>{label}</Label>
  </Pressable>;
}

const styles = StyleSheet.create({
  round: { minWidth: 34, minHeight: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  body: { gap: space.xl, paddingVertical: space.md, alignItems: 'stretch' },
  target: { gap: space.xs, alignItems: 'center' },
  parts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  partRow: { flexDirection: 'row', alignItems: 'center' },
  part: { borderRadius: 8, paddingHorizontal: 2 },
  word: { ...type.display, fontSize: 36, lineHeight: 44 },
  dot: { ...type.display, fontSize: 28, lineHeight: 44, marginHorizontal: 2 },
  space: { width: 10 },
  center: { textAlign: 'center' },
  result: { gap: space.sm, alignItems: 'center' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  score: { fontFamily: 'Inter-Bold', fontSize: 44, lineHeight: 50, letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xl },
  mic: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  side: { alignItems: 'center', gap: space.xs, width: 80 },
  sideCircle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
