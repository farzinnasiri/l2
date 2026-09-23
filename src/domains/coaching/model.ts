import type { Id } from "../../../convex/_generated/dataModel";
import type { L2Expression } from "@/platform/sensory/model";
import type { ChatMessageUi, PhrasePackRequest } from "@/domains/vocabulary/phrase-pack";

export type CoachSessionMode = "general" | "reading_lab" | "roleplay" | "guided_learning" | "scene_description" | "speaking";
export type CoachSessionStatus = "active" | "completed";

export type CoachSession = {
  id: Id<"coachSessions">;
  learningProfileId: Id<"learningProfiles">;
  mode: CoachSessionMode;
  status: CoachSessionStatus;
  historyVisible: boolean;
  turnCount: number;
  generalConversationId?: Id<"chatSessions">;
  readingLabSessionId?: Id<"readingLabPieces">;
  roleplaySessionId?: Id<"roleplaySessions">;
  guidedLearningSessionId?: Id<"guidedLearningSessions">;
  sceneDescriptionSessionId?: Id<"sceneDescriptionSessions">;
  speakingSessionId?: Id<"speakingSessions">;
  appointmentId?: Id<"coachAppointmentOccurrences">;
  accessLeaseExpiresAt?: number;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
};

export type CoachMessageImage = {
  id: Id<"conversationImages">;
  fileName: string;
  mediaType: string;
  sizeBytes: number;
  width: number;
  height: number;
  url: string;
};

export type CoachMessage = {
  id: string;
  clientTurnId?: string;
  role: "user" | "assistant";
  content: string;
  images?: CoachMessageImage[];
  createdAt: Date;
  expression?: L2Expression;
  ui?: ChatMessageUi;
  phrasePackOffer?: PhrasePackRequest;
  suggestions?: string[];
};

export type CoachTurn = {
  clientTurnId: string;
  learnerMessage: CoachMessage;
  coachMessage: CoachMessage;
  ordinal: number;
};
