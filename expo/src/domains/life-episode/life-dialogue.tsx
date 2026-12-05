import { ArrowRight, Check, ChevronDown, Languages, Mic, Plus, Send, Square, Volume2, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { interpolateLifeText } from '@backend/domains/life_episode/game_engine';
import type { LifeDialogueSession, LifeGameState } from '@backend/domains/life_episode/game_model';
import type { LifeText } from '@backend/domains/life_episode/world_pack';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { familiarity, missionAt, regionLabel } from './life-world-model';
import type { LifeGame } from './use-life-game';

const repair = ['Può ripetere?', 'Più piano, per favore', 'Un attimo'];
const accents = ['à', 'è', 'é', 'ì', 'ò', 'ù'];

export function LifeDialogue({ game, state, dialogue, overlay, showVenue, coachOpen }: {
  game: LifeGame; state: LifeGameState; dialogue: LifeDialogueSession; overlay: boolean; showVenue: () => void; coachOpen: boolean;
}) {
  const { pack, dictation, turn, canTalk } = game;
  const p = useColors();
  const { height, width } = useWindowDimensions();
  const [draft, setDraft] = useState('');
  const [phrases, setPhrases] = useState(false);
  const [showAccents, setShowAccents] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number }>();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const actor = pack.characters.find(entry => entry.id === dialogue.characterId);
  const venue = pack.venues.find(entry => entry.id === state.placeId);
  const missionDialogue = dialogue.mode === 'mission' ? dialogue : null;
  const mission = missionDialogue && pack.missions.find(entry => entry.id === missionDialogue.run.missionId);
  const missionRun = missionDialogue?.run;
  const complete = missionRun?.status === 'completed';
  const result = complete ? dialogue.lines.at(-1) : undefined;
  const transcript = result ? dialogue.lines.slice(0, -1) : dialogue.lines;
  const stageIndex = missionDialogue?.stageIndex ?? 0;
  const stage = mission?.stages[stageIndex];
  const nearbyMission = venue && actor && missionAt(pack, state, venue, actor.id);
  const interpolated = (text: string) => interpolateLifeText(text, missionRun?.parameters ?? {}, state.name);
  const note = state.notes.at(-1);
  const learnerLines = dialogue.lines.filter(entry => entry.speakerId === 'learner');
  const showNote = note && learnerLines.some(entry => entry.text.toLowerCase().includes(note.learnerSaid.toLowerCase()));
  const source = `${pack.name} · ${actor?.name ?? 'Borgo'}`;
  const busy = Boolean(turn);
  const canReply = canTalk && !complete && !busy;
  const hasVenueActions = venue && (venue.shop || venue.shift || venue.id === pack.homeId);
  const close = game.closeDialogue;
  const closeFromKeyboard = useEffectEvent(close);
  const lineCount = dialogue.lines.length;
  const pendingId = turn?.id;

  useEffect(() => {
    if (coachOpen) return;
    if (Platform.OS === 'web') {
      const escape = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[aria-label^="L2 coach for"]')) {
          event.preventDefault();
          closeFromKeyboard();
        }
      };
      window.addEventListener('keydown', escape);
      return () => window.removeEventListener('keydown', escape);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { closeFromKeyboard(); return true; });
    return () => subscription.remove();
  }, [coachOpen]);

  useEffect(() => {
    const scroll = requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: false }));
    return () => cancelAnimationFrame(scroll);
  }, [lineCount, pendingId, dialogue.turn]);

  if (!actor) return null;
  const mood = state.moods[actor.id];
  const ask = async () => {
    if (!draft.trim() || !canReply || dictation.recording || dictation.transcribing) return;
    const pending = draft;
    const sent = await game.reply(pending);
    if (sent) setDraft(current => current === pending ? '' : current);
  };
  const insert = (value: string, isAccent = false) => {
    setDraft(current => {
      if (!isAccent) return current.trim() ? `${current.trimEnd()} ${value}` : value;
      const { start, end } = selection ?? { start: current.length, end: current.length };
      return current.slice(0, start) + value + current.slice(end);
    });
    input.current?.focus();
  };
  const switchMode = () => {
    if (busy) return;
    close();
    if (missionDialogue) game.event({ type: 'open_free_talk', characterId: actor.id });
    else if (nearbyMission) game.event({ type: 'open_mission_dialogue', missionId: nearbyMission.id });
  };

  return <View style={[styles.drawer, {
    backgroundColor: p.card, borderColor: p.border,
    maxHeight: height * (overlay && width >= 750 ? .65 : .72),
  }, overlay && styles.floating]}>
    <View style={[styles.header, { borderBottomColor: p.border }]}>
      <View style={styles.identity}>
        <Label variant="heading">{actor.name}</Label>
        <Label variant="caption">{actor.role} · {regionLabel(actor)} · {familiarity(state, actor, game.memories[actor.id])}{mood ? ` · ${mood}` : ''}</Label>
      </View>
      <IconButton icon={X} label="Leave conversation" onPress={close} disabled={busy} />
    </View>
    <ScrollView ref={scroller} style={styles.transcript} keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.messages}>
      <View style={[styles.goal, { backgroundColor: p.accentSurface }]}>
        <Label variant="caption" color={p.accent}>{mission ? mission.title : 'Free conversation'}{dialogue.channel === 'phone' ? ' · On the phone' : ''}</Label>
        {complete ? <Label color={p.success}>Mission complete</Label> : stage && <Label>{interpolated(stage.goal)}</Label>}
        {mission && <View style={styles.inline}>{mission.stages.map((step, index) => {
          const checked = complete || index < stageIndex;
          return <View key={step.id} style={styles.inline}>
            {checked && <Check size={14} color={p.success} />}
            <Label variant="caption" color={checked ? p.success : index === stageIndex ? p.accent : p.muted}>
              {checked ? `Step ${index + 1} done` : index === stageIndex ? `Step ${index + 1} of ${mission.stages.length}` : `Step ${index + 1} ahead`}
            </Label>
          </View>;
        })}</View>}
        {dialogue.channel === 'in_person' && (mission || nearbyMission) && <View style={styles.inline}>
          <Button label={mission ? 'Switch to free chat' : 'Switch to mission'} variant="ghost" disabled={busy}
            style={styles.smallButton} onPress={switchMode} />
        </View>}
      </View>
      {(!turn?.greeting || dialogue.greeted) && transcript.map((line, index) => line.speakerId === 'learner'
        ? <View key={`learner:${index}:${line.text}`} style={[styles.bubble, styles.mine, { backgroundColor: p.accentSurface }]}>
          <Label accessibilityLanguage="it-IT">{line.text}</Label>
        </View>
        : <LifeLine key={`${index}:${line.text}`} line={line} phone={dialogue.channel === 'phone'} source={source} game={game} />)}
      {turn && <View style={styles.pending}>
        {!turn.greeting && <View style={[styles.bubble, styles.mine, { backgroundColor: p.accentSurface }]}><Label>{turn.utterance}</Label></View>}
        <Label variant="caption" accessibilityLiveRegion="polite">{actor.name} {turn.greeting ? 'is about to speak…' : 'is thinking…'}</Label>
      </View>}
      {showNote && <View style={[styles.goal, { backgroundColor: p.mutedSurface }]}>
        <Label variant="caption" color={p.accent}>Language note</Label>
        <Label accessibilityLanguage="it-IT">{note.better}</Label>
        <Label variant="caption">{note.why}</Label>
        <SaveButton game={game} line={{ text: note.better, translation: note.why }} context={note.learnerSaid} source={source} />
      </View>}
      {!canTalk && <Label variant="muted">Live dialogue is available during your Coach time. You can still explore the Borgo.</Label>}
      {!!game.turnError && <View style={styles.inline}>
        <Label variant="caption" color={p.danger} style={styles.identity} accessibilityLiveRegion="polite">{game.turnError}</Label>
        <Button label="Retry" variant="secondary" disabled={busy || !canTalk} onPress={() => {
          void game.retryTurn().then(sent => {
            if (sent && !sent.greeting) setDraft(value => value.trim() === sent.utterance ? '' : value);
          });
        }} />
      </View>}
      {!!game.speech.playbackError && <Label variant="caption" accessibilityLiveRegion="polite" color={p.danger}>{game.speech.playbackError}</Label>}
      {hasVenueActions && dialogue.channel === 'in_person' && <View style={styles.inline}>
        <Button label={`Venue actions · ${venue.name}`} variant="secondary" disabled={busy} onPress={() => { close(); showVenue(); }} />
      </View>}
    </ScrollView>
    {complete ? <View style={[styles.result, { borderTopColor: p.border }]}>
      {result && <LifeLine line={result} phone={dialogue.channel === 'phone'} source={source} game={game} />}
      <Button label="Continue" icon={ArrowRight} iconAfter onPress={close} />
    </View> : <View style={[styles.composer, { borderTopColor: p.border }]}>
      <View style={styles.inline}>
        <Button label="Quick phrases & repair" icon={ChevronDown} variant="ghost" selected={phrases}
          style={styles.smallButton} onPress={() => setPhrases(value => !value)} />
        <Button label="À È Ì" variant="ghost" selected={showAccents} style={styles.smallButton} onPress={() => setShowAccents(value => !value)} />
      </View>
      {phrases && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.inline}>
        {[...(stage?.help.chunks.map(interpolated) ?? actor.freeTalkStarters.map(entry => entry.text)), ...repair].map(phrase =>
          <Button label={phrase} key={phrase} variant="secondary" disabled={!canReply} onPress={() => insert(phrase)} />)}
      </ScrollView>}
      {showAccents && <View style={styles.inline}>{accents.map(accent => <Button label={accent} key={accent} variant="secondary"
        style={styles.accent} disabled={!canReply} onPress={() => insert(accent, true)} />)}</View>}
      {!!dictation.recordingError && <Label variant="caption" color={p.danger} accessibilityLiveRegion="polite">{dictation.recordingError}</Label>}
      {dictation.transcribing && <Label variant="caption">Transcribing…</Label>}
      <View style={styles.inline}>
        <TextInput ref={input} value={draft} onChangeText={setDraft} accessibilityLabel="Reply in Italian" placeholder={dialogue.channel === 'phone' && !dialogue.turn ? 'Pronto?' : 'Rispondi in italiano…'}
          placeholderTextColor={p.muted} onSelectionChange={event => setSelection(event.nativeEvent.selection)}
          editable={canReply && !dictation.recording} maxLength={1200} autoCorrect={false} returnKeyType="send" onSubmitEditing={() => { void ask(); }}
          style={[styles.input, { color: p.text, backgroundColor: p.background, borderColor: p.border }]} />
        <IconButton icon={dictation.recording ? Square : Mic} label={dictation.recording ? 'Stop dictation' : 'Dictate reply'}
          selected={dictation.recording} disabled={!canReply || dictation.transcribing} onPress={async () => {
            if (dictation.recording) {
              const text = await dictation.finishRecording();
              if (text?.trim()) setDraft(value => [value.trim(), text.trim()].filter(Boolean).join(' ').slice(0, 1200));
            } else {
              game.speech.stop();
              await dictation.startRecording();
            }
          }} />
        <IconButton icon={Send} label="Send reply" color={p.accent}
          disabled={!canReply || !draft.trim() || dictation.recording || dictation.transcribing} onPress={() => { void ask(); }} />
      </View>
    </View>}
  </View>;
}

function LifeLine({ line, phone, source, game }: { line: LifeText & { speakerId: string }; phone: boolean; source: string; game: LifeGame }) {
  const p = useColors();
  const [translated, setTranslated] = useState(false);
  return <View style={[styles.bubble, { backgroundColor: p.mutedSurface }]}>
    <Label accessibilityLanguage="it-IT">{line.text}</Label>
    {translated && <Label variant="muted">{line.translation}</Label>}
    <View style={styles.inline}>
      <IconButton icon={Volume2} label="Play this line" disabled={game.dictation.recording || game.dictation.transcribing}
        onPress={() => game.playLine(line, phone)} />
      {!!line.translation && <IconButton icon={Languages} label={translated ? 'Hide English translation' : 'Show English translation'}
        selected={translated} onPress={() => setTranslated(value => !value)} />}
      <SaveButton game={game} line={line} context={line.text} source={source} />
    </View>
  </View>;
}

function SaveButton({ game, line, context, source }: { game: LifeGame; line: LifeText; context: string; source: string }) {
  const status = game.phraseStatus[line.text];
  return <Button label={status === 'saved' ? 'Saved to Library' : status === 'saving' ? 'Saving…' : status === 'failed' ? 'Retry save' : 'Save'}
    icon={status === 'saved' ? Check : Plus} variant="ghost" style={styles.smallButton}
    disabled={status === 'saving' || status === 'saved'} onPress={() => { void game.savePhrase(line, context, source); }} />;
}

const styles = StyleSheet.create({
  drawer: { zIndex: 7, width: '100%', minHeight: 220, borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  floating: { position: 'absolute', bottom: 8, left: 8, right: 8, width: 'auto', maxWidth: 650, borderRadius: 20, borderWidth: 1, boxShadow: '0 14px 45px #24201638' },
  header: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  identity: { flex: 1, minWidth: 0 },
  transcript: { flexShrink: 1 },
  messages: { padding: 12, gap: 9 },
  goal: { padding: 10, borderRadius: 12, gap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bubble: { borderRadius: 12, paddingHorizontal: 11, paddingTop: 8, paddingBottom: 4, alignSelf: 'flex-start', maxWidth: '96%' },
  mine: { alignSelf: 'flex-end', paddingBottom: 8 },
  pending: { gap: 6 },
  smallButton: { minHeight: 38, paddingHorizontal: 7, alignSelf: 'flex-start' },
  accent: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  result: { borderTopWidth: 1, padding: 8, gap: 8 },
  composer: { borderTopWidth: 1, paddingHorizontal: 8, paddingBottom: 8, gap: 4 },
  input: { flex: 1, minWidth: 0, minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
});
