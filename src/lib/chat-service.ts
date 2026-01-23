// =============================================================================
// CHAT SERVICE - Core AI chat logic
// =============================================================================
// Handles message sending, system prompt building, and history management.
// NOTE: This file is imported by server actions but is NOT a server action itself.

import { GoogleGenAI } from "@google/genai";
import { ChatMessage, ChatContext, RollingWindowStrategy } from "@/types/chat";
import { CHAT_CONFIG, getPersonaById, getProficiencyById } from "@/constants/chat-config";
import { loadPromptTemplate, buildTutorPromptVariables } from "@/prompts";
import { LANGUAGES } from "@/components/language-context";

// =============================================================================
// API Key Helper
// =============================================================================

const getApiKey = (): string => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing. Check env configuration.");
    return apiKey;
};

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

/**
 * Convert ChatMessage array to Gemini conversation format.
 */
function formatHistoryForGemini(messages: ChatMessage[]): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
    return messages.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
    }));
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
    const ai = new GoogleGenAI({ apiKey: getApiKey() });

    const langConfig = LANGUAGES[context.targetLanguage as keyof typeof LANGUAGES];
    const languageLabel = langConfig?.label || context.targetLanguage;

    // Build system prompt
    const systemPrompt = buildSystemPrompt(context);

    // Debug: Log full system prompt if debug mode is on
    if (CHAT_CONFIG.debugMode) {
        console.log("\n" + "=".repeat(80));
        console.log("🔧 CHAT DEBUG - System Prompt:");
        console.log("=".repeat(80));
        console.log(systemPrompt);
        console.log("=".repeat(80) + "\n");
    }

    // Prepare history (rolling window)
    const preparedHistory = prepareHistory(history);

    // Format history for Gemini
    const geminiHistory = formatHistoryForGemini(preparedHistory);

    // Build contents with system prompt prepended
    // The system prompt is included as the first user message to set context
    const contents = [
        // System prompt as initial context
        { role: 'user' as const, parts: [{ text: systemPrompt }] },
        { role: 'model' as const, parts: [{ text: `Understood. I will strictly follow these instructions, speak primarily in ${languageLabel}, and match ${context.displayName}'s proficiency level.` }] },
        // Conversation history
        ...geminiHistory,
        // Current user message
        { role: 'user' as const, parts: [{ text: userMessage }] },
    ];

    // Create the chat request
    const response = await ai.models.generateContent({
        model: CHAT_CONFIG.model,
        contents,
        config: {
            temperature: 0.9,
            maxOutputTokens: CHAT_CONFIG.maxResponseTokens,
        },
    });

    const responseText = response.text;
    if (!responseText) {
        throw new Error("No response from AI");
    }

    return responseText.trim();
}

