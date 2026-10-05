// The goal has its own lifecycle; reaching it does not close the conversation.
// Each owning domain decides what counts and persists its outcome.
export type ConversationGoal = {
  id: string;
  label: string;
  status: "active" | "paused" | "completed" | "ended";
  completionMessage: string;
};
