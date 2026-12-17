import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Button, Card, Label } from '@/components/ui';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { CoachFace } from '../coach-face';
import { MessageBubble, PhoneBubble, TurnBubble } from '../coach-message';
import { StructuredError, StructuredMessage, ThreadRow, styles as sessionStyles } from '../structured-ui';
import type { useStructuredTurn } from '../structured-session-state';
import type { CoachMessage } from '../use-coach-conversation';
export { practiceThreadPlacement, practiceTurnRows } from './turn-rows';

type Turn = Pick<ReturnType<typeof useStructuredTurn>, 'pending' | 'sending' | 'error' | 'retry' | 'edit'>;
export function TurnFailure({ turn }: { turn: Pick<Turn, 'error' | 'retry' | 'edit'> }) {
  return <Card>
    <StructuredError message={turn.error} />
    <View style={sessionStyles.actions}>
      <Button label="Retry" variant="secondary" disabled={!turn.retry} onPress={() => turn.retry?.()} />
      <Button label="Edit reply" variant="ghost" onPress={turn.edit} />
    </View>
  </Card>;
}

/**
 * The conversation of a practice with L2: your turns, L2's replies with Listen · Translate · Why?, and the reply on its way.
 * On a phone your turns are message bubbles and L2 is named above its reply.
 */
export function PracticeTurns({ messages, rowIds, turn, onEdit, latestReplyId, language, translation, replyAction }: {
  messages: readonly CoachMessage[];
  rowIds: string[];
  turn: Turn;
  /** Editing a failed reply; restores the help that went into it. */
  onEdit?: () => void;
  latestReplyId?: string;
  language?: LanguageCode;
  /** Translation of L2's latest reply: always, or once per request. */
  translation?: { always: boolean; request: number };
  /** Shown under L2's latest reply, such as "Why?". */
  replyAction?: ReactNode;
}) {
  const native = Platform.OS !== 'web';
  const { pending } = turn;
  const pendingSaved = messages.some(message => message.role === 'user' && message.clientTurnId === pending?.clientTurnId);
  const speaker = native && <View style={styles.speaker}><CoachFace size={21} animated={false} /><Label variant="caption">L2</Label></View>;
  return <>
    {messages.map((message, index) => message.role !== 'assistant'
      ? <ThreadRow key={rowIds[index]} id={rowIds[index]}>
        {native && message.role === 'user' ? <PhoneBubble mine message={message} /> : <MessageBubble message={message} />}
      </ThreadRow>
      : <ThreadRow key={rowIds[index]} id={rowIds[index]} style={styles.reply}>
        {speaker}
        <MessageBubble message={message} language={language} translationRequest={latestReplyId === message._id ? translation : undefined}
          replyAction={latestReplyId === message._id ? replyAction : undefined} />
      </ThreadRow>)}
    {pending && !pendingSaved && <ThreadRow key={`${pending.clientTurnId}:user`} id={`${pending.clientTurnId}:user`}>
      {native ? <PhoneBubble mine message={pending} /> : <StructuredMessage mine content={pending.content} />}
    </ThreadRow>}
    {pending && <ThreadRow key={`${pending.clientTurnId}:assistant`} id={`${pending.clientTurnId}:assistant`} pending style={styles.reply}>
      {turn.sending && speaker}
      {turn.sending ? <TurnBubble thinking /> : <TurnFailure turn={{ ...turn, edit: onEdit ?? turn.edit }} />}
    </ThreadRow>}
  </>;
}

/** "Why?" under L2's latest reply. */
export function WhyButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  return <Button variant="ghost" label="Why?" disabled={disabled} style={styles.why} onPress={onPress} />;
}

/** The one inline warning before finishing a practice that won't count. */
export function FinishWarning({ message, busy, onFinish, onKeepGoing }: {
  message: string; busy: boolean; onFinish: () => void; onKeepGoing: () => void;
}) {
  return <Card variant="quiet" style={styles.leaving}>
    <Label>{message}</Label>
    <View style={sessionStyles.actions}>
      <Button label="Finish" variant="secondary" style={styles.leavingAction} disabled={busy} onPress={onFinish} />
      <Button label="Keep going" variant="ghost" style={styles.leavingAction} onPress={onKeepGoing} />
    </View>
  </Card>;
}

export const practiceStyles = StyleSheet.create({
  reply: { gap: 5 },
  why: { minHeight: 36, paddingHorizontal: 8, paddingVertical: 4 },
  speaker: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  leaving: { marginBottom: 8, gap: 8 },
  leavingAction: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 18 },
  next: { minHeight: 36, paddingVertical: 5, borderRadius: 12 },
  nextRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nextSecondary: { flexGrow: 1, flexBasis: 220, minHeight: 36, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 12 },
});
const styles = practiceStyles;
