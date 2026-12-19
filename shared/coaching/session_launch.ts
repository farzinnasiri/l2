export type SessionLaunch<ActivityId extends string = string> =
  | { kind: "activity"; activityId: ActivityId }
  | { kind: "roleplay"; channel: "in_person" | "text_messages" | "call"; situation: string; outcomeKey?: string }
  | { kind: "news"; region: string; topic?: string }
  | { kind: "practice" }
  | { kind: "life" }
  | { kind: "zone" };
