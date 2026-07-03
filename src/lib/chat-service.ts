// =============================================================================
// CHAT SERVICE - Core AI chat logic
// =============================================================================
// Handles message sending, system prompt building, and history management.
// NOTE: This file is imported by server actions but is NOT a server action itself.

import { ChatMessage, ChatContext, RollingWindowStrategy } from "@/types/chat";
import { CHAT_CONFIG, getPersonaById, getProficiencyById } from "@/constants/chat-config";
import { loadPromptTemplate, buildTutorPromptVariables } from "@/prompts";
import { LANGUAGES } from "@/components/language-context";
import { textOutput } from "@/lib/ai-service";

// =============================================================================
// History Processing
// =============================================================================

/**
 * Prepare conversation history for AI context using the configured strategy.
 * Currently uses rolling window; designed for future enhancement.
 * 
 * @param messages - All messages in the session
 * @param limit - Maximum messages to include (default from config)
 * @returns Prepared message array for AI context
 */
function prepareHistory(
    messages: ChatMessage[],
    limit: number = CHAT_CONFIG.maxHistoryMessages
): ChatMessage[] {
    const strategy = new RollingWindowStrategy();
    return strategy.prepare(messages, limit);
}

// =============================================================================
// System Prompt Building
// =============================================================================

/**
 * Build the system prompt for Tutor Mode using the template.
 * 
 * @param context - User context for personalization
 * @returns The complete system prompt string
 */
function buildSystemPrompt(context: ChatContext): string {
    const langConfig = LANGUAGES[context.targetLanguage as keyof typeof LANGUAGES];
    const languageLabel = langConfig?.label || context.targetLanguage;

    const persona = getPersonaById(context.persona);
    const proficiency = getProficiencyById(context.proficiency);

    const personaConfig = {
        name: persona.title,
        tone: persona.tone,
        correctionLevel: persona.correctionLevel,
    };

    const proficiencyConfig = {
        level: proficiency.level,
        vocabulary: proficiency.vocabulary,
        sentenceLength: proficiency.sentenceLength,
        features: proficiency.features,
    };

    const variables = buildTutorPromptVariables(
        context,
        personaConfig,
        proficiencyConfig,
        languageLabel
    );

    return loadPromptTemplate('tutor-system', variables);
}

/**
 * Send a message to the AI and get a response.
 * Non-streaming implementation for simplicity.
 * 
 * @param userMessage - The user's message
 * @param history - Conversation history (will be truncated to rolling window)
 * @param context - User context for personalization
 * @returns The AI's response text
 */
export async function sendMessageToAI(
    userMessage: string,
    history: ChatMessage[],
    context: ChatContext
): Promise<string> {
    const systemPrompt = buildSystemPrompt(context);

    // Debug: Log full system prompt if debug mode is on
    if (CHAT_CONFIG.debugMode) {
        console.log("\n" + "=".repeat(80));
        console.log("🔧 CHAT DEBUG - System Prompt:");
        console.log("=".repeat(80));
        console.log(systemPrompt);
        console.log("=".repeat(80) + "\n");
    }

    const preparedHistory = prepareHistory(history);
    const messages = [
        { role: "system" as const, content: systemPrompt },
        ...preparedHistory.map(msg => ({
            role: msg.role === "assistant" ? "assistant" as const : "user" as const,
            content: msg.content,
        })),
        { role: "user" as const, content: userMessage },
    ];

    const responseText = await textOutput(messages, {
        model: "chat",
        temperature: 0.9,
        maxTokens: CHAT_CONFIG.maxResponseTokens,
    });
    if (!responseText) {
        throw new Error("No response from AI");
    }

    return responseText.trim();
}
