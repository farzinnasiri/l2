import { Doc } from "../../convex/_generated/dataModel";
import { ChatMessage, ChatSession } from "@/types/chat";
import { RoleplayCoachDisplayMessage, RoleplayDisplayMessage } from "@/types/roleplay";

export function chatSessionFromDoc(doc: Doc<"chatSessions">): ChatSession {
    return {
        id: doc._id,
        learningProfileId: doc.learningProfileId,
        turnCount: doc.turnCount,
        createdAt: new Date(doc.createdAt),
        updatedAt: new Date(doc.updatedAt),
    };
}

export function chatMessageFromDoc(doc: Doc<"chatMessages">): ChatMessage {
    return {
        id: doc._id,
        role: doc.role,
        content: doc.content,
        expression: doc.expression,
        createdAt: new Date(doc.createdAt),
    };
}

export function roleplayMessageFromDoc(doc: Doc<"roleplayMessages">): RoleplayDisplayMessage {
    return {
        id: doc._id,
        role: doc.role,
        speakerName: doc.speakerName,
        content: doc.content,
        translation: doc.translation,
        sceneIndex: doc.sceneIndex,
        turnIndex: doc.turnIndex,
        paceTargetMs: doc.paceTargetMs,
        responseTiming: doc.responseTiming,
        createdAt: new Date(doc.createdAt),
    };
}

export function roleplayCoachMessageFromDoc(doc: Doc<"roleplayCoachMessages">): RoleplayCoachDisplayMessage {
    return {
        id: doc._id,
        role: doc.role,
        content: doc.content,
        toolType: doc.toolType,
        helpedBeforeTurnIndex: doc.helpedBeforeTurnIndex,
        createdAt: new Date(doc.createdAt),
    };
}
