// =============================================================================
// PROMPT TEMPLATE LOADER
// =============================================================================
// Loads prompt templates and injects variables at runtime.
// Templates are stored as TypeScript string constants for serverless compatibility.

import { TUTOR_SYSTEM_TEMPLATE } from './tutor-system';

// =============================================================================
// TEMPLATE REGISTRY
// =============================================================================

const TEMPLATES: Record<string, string> = {
    'tutor-system': TUTOR_SYSTEM_TEMPLATE,
};

// =============================================================================
// TEMPLATE PROCESSING
// =============================================================================

/**
 * Load a prompt template and inject variables.
 * 
 * @param templateName - Name of the template (e.g., 'tutor-system')
 * @param variables - Key-value pairs to inject into the template
 * @returns The processed prompt string
 */
export function loadPromptTemplate(
    templateName: string,
    variables: Record<string, string>
): string {
    const template = TEMPLATES[templateName];

    if (!template) {
        throw new Error(`Unknown prompt template: ${templateName}. Available: ${Object.keys(TEMPLATES).join(', ')}`);
    }

    // Replace all {{variable}} placeholders with values
    let result = template;
    for (const [key, value] of Object.entries(variables)) {
        const placeholder = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        result = result.replace(placeholder, value);
    }

    // Check for any remaining unreplaced placeholders
    const remaining = result.match(/\{\{[^}]+\}\}/g);
    if (remaining) {
        console.warn(`Warning: Unreplaced placeholders in ${templateName}: ${remaining.join(', ')}`);
    }

    return result;
}

// =============================================================================
// VARIABLE BUILDERS
// =============================================================================

/**
 * Build variables object for the tutor system prompt from user context.
 */
export function buildTutorPromptVariables(
    context: {
        displayName: string;
        targetLanguage: string;
        proficiency: number;
        persona: number;
        domains: string[];
        missions: number[];
    },
    personaConfig: {
        name: string;
        tone: string;
        correctionLevel: string;
    },
    proficiencyConfig: {
        level: string;
        vocabulary: string;
        sentenceLength: string;
        features: string;
    },
    languageLabel: string
): Record<string, string> {
    const missionLabels: Record<number, string> = {
        1: 'Social connections',
        2: 'Professional advancement',
        3: 'Travel and exploration',
        4: 'Intellectual growth',
        5: 'Relocation/residency',
    };

    return {
        name: context.displayName,
        language: languageLabel,
        persona_name: personaConfig.name,
        persona_tone: `Your tone is: ${personaConfig.tone}`,
        proficiency_level: proficiencyConfig.level,
        proficiency_vocabulary: proficiencyConfig.vocabulary,
        proficiency_sentence_length: proficiencyConfig.sentenceLength,
        proficiency_features: proficiencyConfig.features,
        domains: context.domains.join(', ') || 'general topics',
        missions: context.missions.map(m => missionLabels[m] || `Mission ${m}`).join(', ') || 'general learning',
        correction_level: personaConfig.correctionLevel,
    };
}
