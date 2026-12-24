import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { L2FaceDoing } from '@/platform/sensory/l2-face/face-motion';
import { useSpeaking } from '@/platform/sensory/l2-face/use-speaking';
import { gradeZoneReply, zoneStep } from '@shared/zone/grading';
import { ZONE_REPLY_PATIENCE_MS, type ZoneLine, type ZoneMessage, type ZoneOutcome, type ZoneReplyView, type ZoneTurnView } from '@shared/zone/model';

const zone = api.domains.zone.interface;

export type ZoneView = NonNullable<FunctionReturnType<typeof zone.session>>;
export type ZoneDraft = { before: string; after: string; cue: string; filled: string | null };
export type ZoneRow = ZoneMessage & { typing?: boolean; draft?: ZoneDraft };

type Phase = 'you' | 'reaction' | 'typing' | 'next';
type Sent = {
  turn: ZoneTurnView;
  reply: ZoneReplyView;
  text: string;
  outcome: ZoneOutcome | null;
  upcoming: { key: string; line: ZoneLine } | null;
  phase: Phase;
};

const REACTION_AFTER_MS = { right: 520, close: 1_150, miss: 1_350, skip: 0 } as const;
const PAUSE_AFTER_REACTION_MS = 1_100;
const TYPING_MS = 750;
const TYPING_JITTER_MS = 450;

function l2Row(key: string, line: ZoneLine, photo?: string | null): ZoneRow {
  return { key, from: 'l2', text: line.text, translation: line.translation, face: line.face, ...(photo ? { photo } : {}) };
}

function composed(reply: ZoneReplyView, said: string, say: ZoneTurnView['say']) {
  return say === 'tap' || !reply.gap ? say === 'write' ? said : reply.text : `${reply.gap.before}${said}${reply.gap.after}`;
}

export function useZoneSession(learningProfileId: Id<'learningProfiles'>) {
  const openSession = useMutation(zone.open);
  const sendAnswer = useMutation(zone.answer);
  const sendSkip = useMutation(zone.skip);
  const sendMore = useMutation(zone.oneMore);
  const sendMoveOn = useMutation(zone.moveOn);
  const sendFinish = useMutation(zone.finish);
  const [sessionId, setSessionId] = useState<Id<'zoneSessions'>>();
  const [failed, setFailed] = useState(false);
  const live = useQuery(zone.session, sessionId ? { learningProfileId, sessionId } : { learningProfileId });
  const [held, setHeld] = useState<ZoneView>();
  if (live && live !== held) setHeld(live);
  const view = live ?? held;

  const [picked, setPicked] = useState<{ turn: string; reply: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [helped, setHelped] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [skipping, setSkipping] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const open = useCallback(async () => {
    try {
      const id = await openSession({ learningProfileId });
      setFailed(false);
      setSessionId(current => {
        if (current && current !== id) { setSent(null); setPicked(null); setSkipping(null); }
        return id;
      });
    } catch {
      setFailed(true);
    }
  }, [learningProfileId, openSession]);

  const ended = useRef(false);
  useEffect(() => {
    void open();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active' && !ended.current) void open(); });
    return () => subscription.remove();
  }, [open]);

  const now = view?.now ?? null;
  const settled = (key: string) => view?.messages.some(message => message.key === key) ?? false;

  const phase = sent?.phase;
  const sentKey = sent?.turn.key;
  const writing = sent?.turn.say === 'write';
  const reactionArrived = sentKey ? settled(`${sentKey}:re`) : false;
  useEffect(() => {
    if (phase !== 'you' || !sent) return;
    if (writing && !reactionArrived) return;
    const wait = writing ? 0 : REACTION_AFTER_MS[sent.outcome ?? 'right'];
    const timer = setTimeout(() => setSent(current => current && current.turn.key === sentKey ? { ...current, phase: 'reaction' } : current), wait);
    return () => clearTimeout(timer);
  }, [phase, sentKey, writing, reactionArrived, sent]);
  useEffect(() => {
    if (phase !== 'reaction' && phase !== 'typing') return;
    const following = phase === 'reaction' ? 'typing' : 'next';
    const wait = phase === 'reaction' ? PAUSE_AFTER_REACTION_MS : TYPING_MS + Math.random() * TYPING_JITTER_MS;
    const timer = setTimeout(() => setSent(current => current && current.turn.key === sentKey ? { ...current, phase: following } : current), wait);
    return () => clearTimeout(timer);
  }, [phase, sentKey]);

  const moved = Boolean(sent && view && (view.status === 'ended' || (now && now.key !== sent.turn.key)));
  if (sent && phase === 'next' && moved && (view?.status === 'ended' || settled(`${sent.turn.key}:you`))) setSent(null);
  if (skipping && now && now.key !== skipping) setSkipping(null);

  const at = view ? { learningProfileId, sessionId: view.sessionId } : null;
  const catchUp = useCallback(() => {
    setSent(null);
    setPicked(null);
    setSkipping(null);
    void open();
  }, [open]);
  const over = Boolean(view && (leaving || (view.status === 'ended' && !sent)));
  const waiting = Boolean(view?.waiting) && !over;
  const moveOn = useEffectEvent(() => { if (at && view) void sendMoveOn({ ...at, turn: view.turn }).catch(catchUp); });
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(moveOn, ZONE_REPLY_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  const settleWith = (request: Promise<boolean>) => { void request.then(accepted => { if (!accepted) catchUp(); }, catchUp); };

  const busy = Boolean(sent || skipping || view?.waiting);
  const choosing = now && !busy ? now : null;
  const reply = !choosing ? null : choosing.focus ? choosing.replies[0] ?? null
    : picked?.turn === choosing.key ? choosing.replies.find(candidate => candidate.key === picked.reply) ?? null : null;

  function send(turn: ZoneTurnView, chosen: ZoneReplyView, said: string, withHelp: boolean) {
    if (!at || !view) return null;
    const outcome = turn.say === 'write' ? null : gradeZoneReply(turn.say, chosen, said);
    setSent({ turn, reply: chosen, text: composed(chosen, said, turn.say), outcome: outcome && zoneStep(outcome, withHelp), upcoming: view.upcoming, phase: 'you' });
    setPicked(null);
    setDraft('');
    setHelped(false);
    settleWith(sendAnswer({ ...at, turn: turn.turn, reply: chosen.key, said: turn.say === 'tap' ? chosen.text : said, helped: withHelp }));
    return outcome;
  }

  function rows(): ZoneRow[] {
    if (!view) return [];
    const hidden = new Set<string>();
    if (sent && phase === 'you') hidden.add(`${sent.turn.key}:re`);
    const shown: ZoneRow[] = view.messages.filter(message => !hidden.has(message.key));
    const add = (row: ZoneRow) => { if (!shown.some(other => other.key === row.key)) shown.push(row); };
    if (sent) {
      add(l2Row(`${sent.turn.key}:l2`, sent.turn.line));
      add({ key: `${sent.turn.key}:you`, from: 'you', text: sent.text, translation: sent.reply.meaning, ...(sent.outcome ? { outcome: sent.outcome } : {}),
        ...(sent.outcome && sent.outcome !== 'right' ? { correction: sent.reply.text } : {}) });
      if (phase === 'you') shown.push({ key: `${sent.turn.key}:re`, from: 'l2', text: '', typing: true });
      else if (!writing) add(l2Row(`${sent.turn.key}:re`, sent.reply.reaction, sent.turn.photo));
      if (phase === 'typing' && view.status !== 'ended') shown.push({ key: sent.upcoming ? `${sent.upcoming.key}:l2` : 'writing', from: 'l2', text: '', typing: true });
      if (phase === 'next' && sent.upcoming && view.status !== 'ended') add(l2Row(`${sent.upcoming.key}:l2`, sent.upcoming.line));
      const arrived = now && now.key !== sent.turn.key;
      if (phase === 'next' && !sent.upcoming && arrived) add(l2Row(`${now.key}:l2`, now.line));
      if (phase === 'next' && !sent.upcoming && !arrived && view.status === 'active') shown.push({ key: 'writing', from: 'l2', text: '', typing: true });
      return shown;
    }
    if (now) add(l2Row(`${now.key}:l2`, now.line));
    if (now && reply?.gap && (now.say === 'fill' || now.say === 'type')) {
      add({ key: `${now.key}:you`, from: 'you', text: '', draft: { before: reply.gap.before, after: reply.gap.after, cue: reply.gap.cue, filled: draft.trim() || null } });
    }
    if (view.waiting) {
      add({ key: `${view.waiting.key}:you`, from: 'you', text: view.waiting.text });
      shown.push({ key: `${view.waiting.key}:re`, from: 'l2', text: '', typing: true });
    } else if (!now && view.status === 'active') shown.push({ key: 'writing', from: 'l2', text: '', typing: true });
    return shown;
  }

  const tray = sent ? phase === 'next' && now && now.key !== sent.turn.key ? now : sent.turn : now;
  const thread = rows();
  const face = thread.findLast(row => row.from === 'l2' && row.face)?.face ?? 'happy';
  const speaking = useSpeaking(thread.findLast(row => row.from === 'l2' && !row.typing)?.text);
  const doing: L2FaceDoing | undefined = thread.at(-1)?.typing ? 'thinking' : speaking ? 'speaking' : draft.trim() ? 'listening' : undefined;

  return {
    view,
    over,
    failed,
    tray,
    face,
    doing,
    open,
    rows: thread,
    choosing,
    reply,
    draft,
    setDraft,
    helped,
    sent,
    pick(chosen: ZoneReplyView) {
      if (!choosing) return null;
      if (choosing.say === 'tap' || choosing.closing || (!chosen.gap && choosing.say !== 'write')) return send(choosing, chosen, chosen.text, false);
      setPicked({ turn: choosing.key, reply: chosen.key });
      setDraft('');
      setHelped(false);
      return 'picked' as const;
    },
    fill(word: string) {
      return choosing && reply ? send(choosing, reply, word, helped) : null;
    },
    submit() {
      const said = draft.trim();
      return choosing && reply && said ? send(choosing, reply, said, helped) : null;
    },
    help() {
      if (!choosing || !reply) return;
      setHelped(true);
      setDraft(choosing.say === 'write' ? reply.text : reply.gap?.word ?? '');
    },
    skip() {
      if (!at || !choosing) return;
      setPicked(null);
      setSkipping(choosing.key);
      settleWith(sendSkip({ ...at, turn: choosing.turn }));
    },
    finish() {
      ended.current = true;
      if (at) void sendFinish(at).catch(() => {});
      setLeaving(Boolean(view?.answered));
      return view?.answered ? 'ending' as const : 'gone' as const;
    },
    reopen() {
      ended.current = false;
      setLeaving(false);
      if (at) void sendMore(at).catch(catchUp);
    },
  };
}

export type ZoneSession = ReturnType<typeof useZoneSession>;
