type Row = { _id: string; role: string; clientTurnId?: string };
type Pending = { clientTurnId: string; failed?: boolean } | null;

export function practiceTurnRows(messages: readonly Row[]) {
  const used = new Set<string>();
  return messages.map(message => {
    const shared = message.clientTurnId && `${message.clientTurnId}:${message.role}`;
    const id = shared && !used.has(shared) ? shared : `${message._id}:${message.role}`;
    used.add(id);
    return id;
  });
}

export function practiceThreadPlacement(messages: readonly Row[], turn: { pending: Pending }, latestReplyId: string | undefined, settled: string) {
  const rowIds = practiceTurnRows(messages);
  const { pending } = turn;
  const index = messages.findIndex(message => message._id === latestReplyId);
  return {
    rowIds,
    turn: `${messages.length}:${pending?.clientTurnId ?? ''}:${pending?.failed ? 'failed' : ''}:${settled}`,
    latestReply: pending ? `${pending.clientTurnId}:assistant` : index >= 0 ? rowIds[index] : undefined,
  };
}

