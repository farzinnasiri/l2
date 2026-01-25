// =============================================================================
// CHAT REPOSITORY - Abstraction layer for chat persistence
// =============================================================================
// This abstraction allows future migration to Convex, Supabase, or other backends.
// Currently implements Firebase Firestore as the storage backend.

import {
    collection,
    doc,
    increment,
    addDoc,
    getDoc,
    getDocs,
    setDoc,
    query,
    orderBy,
    limit as firestoreLimit,
    Timestamp,
    serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ChatMessage, ChatSession } from '@/types/chat';
import { CHAT_CONFIG } from '@/constants/chat-config';

// =============================================================================
// REPOSITORY INTERFACE - Implement this for different backends
// =============================================================================

/**
 * Abstract interface for chat session persistence.
 * Implement this interface to swap storage backends.
 */
export interface ChatRepository {
    /**
     * Create a new chat session for a user
     */
    createSession(userId: string): Promise<ChatSession>;

    /**
     * Get a session by ID
     */
    getSession(userId: string, sessionId: string): Promise<ChatSession | null>;

    /**
     * Add a message to a session
     */
    addMessage(userId: string, sessionId: string, message: Omit<ChatMessage, 'id'>): Promise<ChatMessage>;

    /**
     * Get messages from a session, optionally limited
     */
    getMessages(userId: string, sessionId: string, limit?: number): Promise<ChatMessage[]>;

    /**
     * Get the most recent session for a user (for resuming)
     */
    getMostRecentSession(userId: string): Promise<ChatSession | null>;

    /**
     * Increment the turn count for a session (after successful AI response)
     */
    incrementTurnCount(userId: string, sessionId: string): Promise<number>;
}

// =============================================================================
// FIREBASE IMPLEMENTATION
// =============================================================================

/**
 * Firebase Firestore implementation of ChatRepository.
 * 
 * Collection structure:
 * - users/{uid}/chatSessions/{sessionId}
 *   - messages/{messageId}
 */
export class FirebaseChatRepository implements ChatRepository {
    private getSessionsCollection(userId: string) {
        return collection(db, 'users', userId, CHAT_CONFIG.collections.sessions);
    }

    private getMessagesCollection(userId: string, sessionId: string) {
        return collection(
            db,
            'users',
            userId,
            CHAT_CONFIG.collections.sessions,
            sessionId,
            CHAT_CONFIG.collections.messages
        );
    }

    async createSession(userId: string): Promise<ChatSession> {
        const sessionsRef = this.getSessionsCollection(userId);
        const now = new Date();

        const sessionData = {
            userId,
            turnCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        };

        const docRef = await addDoc(sessionsRef, sessionData);

        return {
            id: docRef.id,
            userId,
            turnCount: 0,
            createdAt: now,
            updatedAt: now,
        };
    }

    async getSession(userId: string, sessionId: string): Promise<ChatSession | null> {
        const sessionRef = doc(
            db,
            'users',
            userId,
            CHAT_CONFIG.collections.sessions,
            sessionId
        );

        const snapshot = await getDoc(sessionRef);
        if (!snapshot.exists()) {
            return null;
        }

        const data = snapshot.data();
        return {
            id: snapshot.id,
            userId: data.userId,
            turnCount: data.turnCount ?? 0,
            createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
            updatedAt: (data.updatedAt as Timestamp)?.toDate() || new Date(),
        };
    }

    async addMessage(
        userId: string,
        sessionId: string,
        message: Omit<ChatMessage, 'id'>
    ): Promise<ChatMessage> {
        const messagesRef = this.getMessagesCollection(userId, sessionId);

        const messageData = {
            role: message.role,
            content: message.content,
            createdAt: Timestamp.fromDate(message.createdAt),
        };

        const docRef = await addDoc(messagesRef, messageData);

        // Update session's updatedAt
        const sessionRef = doc(
            db,
            'users',
            userId,
            CHAT_CONFIG.collections.sessions,
            sessionId
        );
        await setDoc(sessionRef, { updatedAt: serverTimestamp() }, { merge: true });

        return {
            id: docRef.id,
            ...message,
        };
    }

    async getMessages(
        userId: string,
        sessionId: string,
        limit?: number
    ): Promise<ChatMessage[]> {
        const messagesRef = this.getMessagesCollection(userId, sessionId);

        let q = query(messagesRef, orderBy('createdAt', 'asc'));
        if (limit) {
            // To get the LAST N messages, we need to order desc, limit, then reverse
            q = query(messagesRef, orderBy('createdAt', 'desc'), firestoreLimit(limit));
        }

        const snapshot = await getDocs(q);
        const messages: ChatMessage[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
                id: d.id,
                role: data.role,
                content: data.content,
                createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
            };
        });

        // If we limited and ordered desc, reverse to get chronological order
        if (limit) {
            messages.reverse();
        }

        return messages;
    }

    async getMostRecentSession(userId: string): Promise<ChatSession | null> {
        const sessionsRef = this.getSessionsCollection(userId);
        const q = query(sessionsRef, orderBy('updatedAt', 'desc'), firestoreLimit(1));

        const snapshot = await getDocs(q);
        if (snapshot.empty) {
            return null;
        }

        const docSnap = snapshot.docs[0];
        const data = docSnap.data();
        return {
            id: docSnap.id,
            userId: data.userId,
            turnCount: data.turnCount ?? 0,
            createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
            updatedAt: (data.updatedAt as Timestamp)?.toDate() || new Date(),
        };
    }

    async incrementTurnCount(userId: string, sessionId: string): Promise<number> {
        const sessionRef = doc(
            db,
            'users',
            userId,
            CHAT_CONFIG.collections.sessions,
            sessionId
        );

        // Atomically increment the turn count
        await setDoc(
            sessionRef,
            { turnCount: increment(1), updatedAt: serverTimestamp() },
            { merge: true }
        );

        // Read back the updated value
        const snapshot = await getDoc(sessionRef);
        return snapshot.data()?.turnCount ?? 1;
    }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default repository instance using Firebase.
 * Replace this to swap backends.
 */
export const chatRepository: ChatRepository = new FirebaseChatRepository();
