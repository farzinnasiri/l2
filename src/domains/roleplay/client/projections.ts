import type { Doc } from "../../../../convex/_generated/dataModel";
import { RoleplayCoachDisplayMessage, RoleplayDisplayMessage } from "@/domains/roleplay/model";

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
