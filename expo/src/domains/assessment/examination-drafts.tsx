import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Id } from '@backend/_generated/dataModel';
import type { AnswerQueue } from './answer-queue';

type Drafts = { accountId?: string; queues: Map<Id<'examinations'>, AnswerQueue> };
const DraftContext = createContext<Drafts | null>(null);

// Mounted for the Clerk account, above authenticated routes. An auth
// reconnect can replace a screen while its pending answers remain available.
export function ExaminationDrafts({ children, accountId }: { children: ReactNode; accountId?: string }) {
  const [queues] = useState(() => new Map<Id<'examinations'>, AnswerQueue>());
  return <DraftContext.Provider value={{ accountId, queues }}>{children}</DraftContext.Provider>;
}

export function useExaminationDrafts() {
  const queues = useContext(DraftContext);
  if (!queues) throw new Error('ExaminationDrafts is missing');
  return queues;
}
