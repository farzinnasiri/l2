import { useAction, useConvex, useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { lifeGameReducer } from '@backend/domains/life_episode/game_engine';
import type { LifeAvatar, LifeGameEvent, LifeGameState, LifeTurnResult } from '@backend/domains/life_episode/game_model';
import type { LifeText, LifeWorldPack } from '@backend/domains/life_episode/world_pack';
import { createWideEvent } from '@shared/observability/wide-events';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { lifeApi, localLifeDate, type LifeEngagement } from './life-api';
import { isLifeForeground, useLifeRecording, useLifeSpeech } from './use-expo-life-episode';

type Turn = { id: string; dialogueId: string; utterance: string; greeting: boolean };
const recoveredConflict = 'Life was updated in another session. You’re back at the latest save.';
type QueuedEvent = Exclude<LifeGameEvent, { type: 'npc_greeting' | 'reply' | 'start' | 'set_avatar' | 'mark_notice' }>;
const CHECKPOINT_INTERVAL = 15_000;
const quietEvents = new Set(['move_to', 'tick', 'select_mission']);

function capture(profileId: string, action: string, success: boolean, latency?: number) {
  const event = createWideEvent('life_episode_interaction').setUser(profileId).set('life.action', action);
  if (latency !== undefined) event.set('life.latency_ms', latency);
  if (success) event.success();
  else event.failure(new Error('Life request failed'));
  event.emit();
}

export function useLifeGame(learningProfileId: Id<'learningProfiles'>, pack: LifeWorldPack) {
  const { settings, profile } = useL2();
  const playSound = useInteractionSound();
  const [date, setDate] = useState(localLifeDate);
  const request = { learningProfileId, packId: pack.id, ...date };
  const saved = useQuery(lifeApi.loadState, request);
  const convex = useConvex();
  const initGame = useMutation(lifeApi.initGame);
  const syncCheckpoint = useMutation(lifeApi.syncCheckpoint);
  const talkTurn = useAction(lifeApi.talkTurn);
  const saveTerm = useMutation(lifeApi.savePhrase);
  const translate = useAction(api.platform.ai.interface.translateCoachText);
  const saveSettings = useMutation(api.domains.identity.settings_interface.save);
  const speech = useLifeSpeech();
  const dictation = useLifeRecording();
  const [soundOverride, setSoundOverride] = useState<boolean>();
  const sound = soundOverride ?? settings?.soundEffectsEnabled !== false;
  const soundEnabled = useRef(sound);
  useEffect(() => { soundEnabled.current = sound; }, [sound]);
  const [state, setState] = useState<LifeGameState | null>(null);
  const [checkpointEngagement, setEngagement] = useState<{ date: string; value: LifeEngagement }>();
  const [syncError, setSyncError] = useState('');
  const [turnError, setTurnError] = useState('');
  const [initError, setInitError] = useState('');
  const [starting, setStarting] = useState(false);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [phraseStatus, setPhraseStatus] = useState<Record<string, 'saving' | 'saved' | 'failed'>>({});
  const version = useRef(-1);
  const current = useRef<LifeGameState | null>(null);
  const queue = useRef<QueuedEvent[]>([]);
  const write = useRef<Promise<void> | null>(null);
  const activeTurn = useRef<Turn | null>(null);
  const failedTurn = useRef<Turn | null>(null);
  const greetingAttempt = useRef<string | null>(null);
  const lastCheckpoint = useRef(Date.now());
  const phraseLocks = useRef(new Set<string>());

  const applySave = useCallback((save: { stateJson: string; version: number }) => {
    version.current = save.version;
    const accepted = JSON.parse(save.stateJson) as LifeGameState;
    const next = queue.current.reduce((snapshot, event) => lifeGameReducer(pack, snapshot, event), accepted);
    current.current = next;
    setState(next);
    return accepted;
  }, [pack]);

  useEffect(() => {
    if (!saved?.save || saved.save.version <= version.current || write.current || activeTurn.current) return;
    if (version.current >= 0 && queue.current.length) {
      queue.current = [];
      setSyncError(recoveredConflict);
    }
    applySave(saved.save);
  }, [applySave, saved, turn, syncError]);

  const dispatch = useCallback((...events: QueuedEvent[]) => {
    const previous = current.current;
    if (!previous) return null;
    let next = previous;
    for (const event of events) {
      const updated = lifeGameReducer(pack, next, event);
      if (updated === next) continue;
      queue.current.push(event);
      next = updated;
    }
    if (next !== previous) {
      current.current = next;
      setState(next);
    }
    return next;
  }, [pack]);

  const flush = useCallback(async () => {
    if (write.current) return write.current;
    if (queue.current.length === 0 || version.current < 0) return;
    const batch = queue.current.splice(0, 60);
    const calendar = localLifeDate();
    const operation = syncCheckpoint({
      learningProfileId, packId: pack.id, ...calendar, version: version.current, eventsJson: JSON.stringify(batch),
    }).then(result => {
      applySave(result);
      lastCheckpoint.current = Date.now();
      setEngagement({ date: calendar.localDate, value: result.todayEngagement });
      setSyncError('');
    }).catch(async error => {
      if (error instanceof ConvexError && error.data?.code === 'LIFE_VERSION_CONFLICT') {
        const latest = await convex.query(lifeApi.loadState, { learningProfileId, packId: pack.id, ...calendar }).catch(() => null);
        if (latest?.save && latest.save.version > version.current) {
          // Replaying purchases or a new day over another client's save can apply them twice.
          queue.current = [];
          applySave(latest.save);
          setSyncError(recoveredConflict);
          return;
        }
      }
      queue.current.unshift(...batch);
      setSyncError('Progress is waiting to sync. Retry when you’re connected.');
      capture(learningProfileId, 'checkpoint', false);
      throw error;
    }).finally(() => { write.current = null; });
    write.current = operation;
    return operation;
  }, [applySave, convex, learningProfileId, pack.id, syncCheckpoint]);

  const flushProgress = useCallback(async () => {
    while (write.current || queue.current.length) await flush();
  }, [flush]);

  const checkpoint = useCallback(() => {
    if (!activeTurn.current) void flushProgress().catch(() => {});
  }, [flushProgress]);

  const event = useCallback((...events: QueuedEvent[]) => {
    const before = current.current;
    const next = dispatch(...events);
    if (next !== before && (next?.phase !== before?.phase || events.some(entry => !quietEvents.has(entry.type)))) {
      checkpoint();
    }
    return next;
  }, [checkpoint, dispatch]);

  useFocusEffect(useCallback(() => {
    let previous = Date.now();
    const updateDate = () => {
      const next = localLifeDate();
      setDate(value => value.localDate === next.localDate && value.timeZone === next.timeZone ? value : next);
    };
    updateDate();
    const timer = setInterval(() => {
      const now = Date.now();
      const ms = Math.min(1_000, now - previous);
      previous = now;
      if (!isLifeForeground()) return;
      updateDate();
      const phase = current.current?.phase;
      if (phase === 'exploring' || phase === 'dialogue' || phase === 'ringing') event({ type: 'tick', ms });
      if (now - lastCheckpoint.current >= CHECKPOINT_INTERVAL) {
        lastCheckpoint.current = now;
        checkpoint();
      }
    }, 1_000);
    const subscription = Platform.OS !== 'web'
      ? AppState.addEventListener('change', value => {
        previous = Date.now();
        if (value !== 'active') checkpoint();
      })
      : null;
    const pause = () => { previous = Date.now(); checkpoint(); };
    const visibility = () => { if (document.hidden) pause(); };
    if (Platform.OS === 'web') {
      window.addEventListener('blur', pause);
      document.addEventListener('visibilitychange', visibility);
    }
    return () => {
      clearInterval(timer);
      subscription?.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('blur', pause);
        document.removeEventListener('visibilitychange', visibility);
      }
      checkpoint();
    };
  }, [checkpoint, event]));

  function playLine(line: LifeText & { speakerId: string }, telephone = false) {
    const character = pack.characters.find(entry => entry.id === line.speakerId);
    const speed = profile?.speed === 'slow' || profile?.speed === 'fast' ? profile.speed : 'normal';
    if (character) void speech.play(line.text, { voiceId: character.voiceId, language: 'Italian', speed, telephone });
  }

  async function begin(name: string, avatar: LifeAvatar) {
    if (starting || !name.trim()) return;
    setStarting(true);
    setInitError('');
    try {
      applySave(await initGame({ ...request, ...localLifeDate(), name: name.trim(), avatar }));
      capture(learningProfileId, 'start', true);
    } catch {
      capture(learningProfileId, 'start', false);
      setInitError('Couldn’t open the Borgo. Try stepping outside again.');
    } finally {
      setStarting(false);
    }
  }

  async function sendTurn(input: Turn) {
    if (activeTurn.current || current.current?.dialogue?.id !== input.dialogueId) return false;
    activeTurn.current = input;
    failedTurn.current = null;
    setTurn(input);
    setTurnError('');
    speech.stop();
    try {
      await flushProgress();
      if (current.current?.dialogue?.id !== input.dialogueId) {
        throw new Error('Dialogue changed before reply');
      }
      const result = await talkTurn({
        ...request, ...localLifeDate(), version: version.current, turnId: input.id,
        dialogueId: input.dialogueId, utterance: input.utterance, greeting: input.greeting,
      });
      const accepted = applySave(result);
      const response = JSON.parse(result.resultJson) as LifeTurnResult;
      const first = response.npcLines[0];
      const line = first
        ? { ...first, text: response.npcLines.map(entry => entry.text).join(' ') }
        : accepted.dialogue?.lines.at(-1);
      if (soundEnabled.current && line && accepted.dialogue?.id === input.dialogueId) {
        playLine(line, accepted.dialogue.channel === 'phone');
      }
      capture(learningProfileId, input.greeting ? 'greet' : 'reply', true, result.latencyMs);
      return true;
    } catch {
      failedTurn.current = input;
      setTurnError(input.greeting ? 'Couldn’t hear the greeting. Try again.' : 'Your reply hasn’t been confirmed. Try sending it again.');
      capture(learningProfileId, input.greeting ? 'greet' : 'reply', false);
      return false;
    } finally {
      activeTurn.current = null;
      setTurn(null);
      checkpoint();
    }
  }

  const greet = useEffectEvent(() => {
    const dialogue = current.current?.dialogue;
    if (!dialogue || dialogue.greeted || greetingAttempt.current === dialogue.id || !saved?.canTalk) return;
    greetingAttempt.current = dialogue.id;
    void sendTurn({ id: randomUUID(), dialogueId: dialogue.id, utterance: '', greeting: true });
  });
  useEffect(() => { greet(); }, [state?.dialogue?.id, state?.dialogue?.greeted, saved?.canTalk]);

  function reply(utterance: string) {
    const dialogue = current.current?.dialogue;
    if (!utterance.trim() || !dialogue || !saved?.canTalk) return Promise.resolve(false);
    const previous = failedTurn.current;
    const input = previous?.dialogueId === dialogue.id && previous.utterance === utterance.trim()
      ? previous : { id: randomUUID(), dialogueId: dialogue.id, utterance: utterance.trim(), greeting: false };
    return sendTurn(input);
  }

  function closeDialogue() {
    if (activeTurn.current) return;
    dictation.cancelRecording();
    speech.stop();
    setTurnError('');
    failedTurn.current = null;
    event({ type: 'close_dialogue' });
  }

  async function savePhrase(line: LifeText, contextSentence: string, sourceLabel: string) {
    if (phraseLocks.current.has(line.text) || phraseStatus[line.text] === 'saved') return;
    phraseLocks.current.add(line.text);
    setPhraseStatus(value => ({ ...value, [line.text]: 'saving' }));
    try {
      const text = line.text.trim().slice(0, 450);
      const translation = line.translation.trim() || await translate({ text });
      await saveTerm({ learningProfileId, text, translation: translation.slice(0, 500), contextSentence, sourceLabel });
      setPhraseStatus(value => ({ ...value, [line.text]: 'saved' }));
      if (sound) playSound('interaction.confirm');
      capture(learningProfileId, 'save_phrase', true);
    } catch {
      setPhraseStatus(value => ({ ...value, [line.text]: 'failed' }));
      capture(learningProfileId, 'save_phrase', false);
    } finally {
      phraseLocks.current.delete(line.text);
    }
  }

  function toggleSound() {
    const enabled = !soundEnabled.current;
    soundEnabled.current = enabled;
    if (!enabled) speech.stop();
    setSoundOverride(enabled);
    void saveSettings({ soundEffectsEnabled: enabled }).catch(() => {
      setSoundOverride(value => value === enabled ? undefined : value);
    });
  }

  const engagement = saved?.todayEngagement ?? (checkpointEngagement?.date === date.localDate ? checkpointEngagement.value : undefined);

  async function retryTurn() {
    const input = failedTurn.current;
    if (input && await sendTurn(input)) return input;
    return null;
  }

  return {
    state, pack, learningProfileId, loading: !state && (saved === undefined || Boolean(saved.save)),
    canTalk: saved?.canTalk === true, memories: saved?.memories ?? {}, engagement, languageBattery: saved?.languageBattery,
    turn, turnError, syncError, initError, starting, begin, event, checkpoint, reply, closeDialogue,
    retryTurn, syncCanRetry: Boolean(syncError && syncError !== recoveredConflict),
    sound, toggleSound, speech, playLine, dictation, phraseStatus, savePhrase,
  };
}

export type LifeGame = ReturnType<typeof useLifeGame>;
