"use server";

// =============================================================================
// CHAT SERVER ACTIONS
// =============================================================================
// Server-side actions for chat functionality.
// These run on the server and have access to API keys.
// Chat persistence is handled by Convex mutations on the client.

import { ChatMessage, ChatContext } from "@/types/chat";
import { sendMessageToAI } from "@/lib/chat-service";
import { createWideEvent } from "@/lib/wide-events";
import { textOutput } from "@/lib/ai-service";

// =============================================================================
// Input Types (Plain objects safe for server actions)
// =============================================================================

/**
 * Simplified user profile for server action.
 */
interface ChatUserProfile {
    displayName: string;
    proficiency: number;
    persona: number;
    domains: string[];
    missions: number[];
}

/**
 * Simplified message for server action (createdAt as string)
 */
interface ChatHistoryMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    createdAt: string;
}

// =============================================================================
// Message Sending
// =============================================================================

/**
 * Send a message to the AI and get a response.
 * The client is responsible for saving messages to Convex.
 * 
 * @param messageContent - The user's message text
 * @param conversationHistory - Recent messages for context (with createdAt as ISO string)
 * @param userProfile - Simplified user profile (no timestamps)
 * @param language - The target language code
 * @returns The AI's response text
 */
export async function sendChatMessageToAI(
    messageContent: string,
    conversationHistory: ChatHistoryMessage[],
    userProfile: ChatUserProfile,
    language: string
): Promise<string> {
    const event = createWideEvent('chat_message_send')
        .setUser(userProfile.displayName, { proficiency: userProfile.proficiency, persona: userProfile.persona })
        .set('message.length', messageContent.length)
        .set('history.count', conversationHistory.length)
        .startTiming('total');

    try {
        // Build context from profile
        const context: ChatContext = {
            displayName: userProfile.displayName,
            targetLanguage: language,
            proficiency: userProfile.proficiency,
            persona: userProfile.persona,
            domains: userProfile.domains || [],
            missions: userProfile.missions || [],
        };

        // Convert history messages back to ChatMessage format
        const history: ChatMessage[] = conversationHistory.map(m => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: new Date(m.createdAt),
        }));

        // Send to AI
        event.startTiming('ai_call');
        const aiResponseText = await sendMessageToAI(
            messageContent,
            history,
            context
        );
        event.endTiming('ai_call');
        event.set('ai_response.length', aiResponseText.length);

        event
            .endTiming('total')
            .success()
            .emit();

        return aiResponseText;
    } catch (error) {
        event
            .endTiming('total')
            .failure(error instanceof Error ? error : 'Unknown error')
            .emit();
        throw error;
    }
}

// =============================================================================
// Translation Action
// =============================================================================

/**
 * Translate a message from the target language to English.
 * Used by the ChatBubble utility footer.
 * 
 * @param text - The text to translate
 * @param language - The source language code
 * @returns The translated text
 */
export async function translateTextAction(
    text: string,
    language: string
): Promise<string> {
    const prompt = `
Translate the following ${language} text into English. 
Provide only the translation, nothing else.

Text: "${text}"
`.trim();

    try {
        const resultText = await textOutput([{ role: "user", content: prompt }], {
            model: "fast",
            temperature: 0.2,
        });
        if (!resultText) throw new Error("No translation response from AI");

        return resultText.trim();
    } catch (error) {
        console.error("Translation failed:", error);
        throw error;
    }
}

// =============================================================================
// Grammar Explanation Action
// =============================================================================

/**
 * Explain the grammar of a message in the target language.
 * Used by the ChatBubble utility footer.
 * 
 * @param text - The text to analyze
 * @param language - The language code
 * @returns Grammar explanation
 */
export async function explainGrammarAction(
    text: string,
    language: string
): Promise<string> {
    const prompt = `
Analyze the grammar of the following ${language} text. 
Provide a brief, learner-friendly explanation of the key grammatical structures used.
Focus on verb tenses, sentence structure, and any notable grammatical patterns.
Keep the explanation concise (2-3 sentences max).
IMPORTANT: Return plain text only. Do NOT use markdown formatting (no asterisks, no bold, no bullets).

Text: "${text}"
`.trim();

    try {
        const resultText = await textOutput([{ role: "user", content: prompt }], {
            model: "fast",
            temperature: 0.3,
        });
        if (!resultText) throw new Error("No grammar response from AI");

        return resultText.trim();
    } catch (error) {
        console.error("Grammar explanation failed:", error);
        throw error;
    }
}
