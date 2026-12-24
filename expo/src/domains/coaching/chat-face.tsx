import { useState } from 'react';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { useSpeaking } from '@/platform/sensory/l2-face/use-speaking';
import type { CoachMessage } from './use-coach-conversation';

export type ChatFaceState = { replying: boolean; lastReply?: Pick<CoachMessage, 'content' | 'expression'> };

/** L2 in the chat header. It thinks while it writes and speaks a reply that arrives, but not one that was already there. */
export function ChatFace({ replying, lastReply }: ChatFaceState) {
  const [asked, setAsked] = useState(replying);
  if (replying && !asked) setAsked(true);
  const speaking = useSpeaking(asked && !replying ? lastReply?.content : undefined);
  return <L2Face size={30} expression={lastReply?.expression ?? 'happy'} doing={replying ? 'thinking' : speaking ? 'speaking' : undefined} />;
}
