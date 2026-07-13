import { Doc } from "../../convex/_generated/dataModel";
import { Term } from "@/types";
import { ContentItem } from "@/types/content";
import { ChatMessage, ChatSession } from "@/types/chat";
import { RoleplayCoachDisplayMessage, RoleplayDisplayMessage } from "@/types/roleplay";

export function termFromDoc(doc: Doc<"terms">): Term {
    return {
        id: doc._id,
        uid: doc.userId,
        term: doc.term,
        termLower: doc.termLower,
        meanings: doc.meanings,
        notes: doc.notes,
        favorite: doc.favorite,
        status: doc.status,
        reviewCount: doc.reviewCount,
        lastReviewedAt: doc.lastReviewedAt,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}

export function contentItemFromDoc(doc: Doc<"digestItems">): ContentItem {
    return {
        id: doc._id,
        uid: doc.userId,
        title: doc.title,
        topic: doc.topic,
        paragraphs: doc.paragraphs,
        origin: doc.origin,
        importKind: doc.importKind,
        importModel: doc.importModel,
        hook: doc.hook,
        medium: doc.medium,
        sources: doc.sources,
        meta: doc.meta,
        wordCount: doc.wordCount,
        estimatedReadTime: doc.estimatedReadTime,
        status: doc.status,
        readProgress: doc.readProgress,
        currentSentenceIndex: doc.currentSentenceIndex,
        isBookmarked: doc.isBookmarked,
        isDeleted: doc.isDeleted,
        generatedForDate: doc.generatedForDate,
        lastReadAt: doc.lastReadAt,
        completedAt: doc.completedAt,
        createdAt: doc.createdAt,
    };
}

export function chatSessionFromDoc(doc: Doc<"chatSessions">): ChatSession {
    return {
        id: doc._id,
        userId: doc.userId,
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
