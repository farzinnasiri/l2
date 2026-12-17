type Row = { _id: string; role: string; clientTurnId?: string };
type Pending = { clientTurnId: string; failed?: boolean } | null;

/** Keys a turn by the id its optimistic copy and L2's reply share, so a row keeps its place from pending to settled. */
export function practiceTurnRows(messages: readonly Row[]) {
  const used = new Set<string>();
  return messages.map(message => {
    const shared = message.clientTurnId && `${message.clientTurnId}:${message.role}`;
    const id = shared && !used.has(shared) ? shared : `${message._id}:${message.role}`;
    used.add(id);
    return id;
  });
}

/** What StructuredThread needs to follow a practice conversation: the turn key and L2's newest reply row. */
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

