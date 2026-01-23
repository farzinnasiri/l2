// =============================================================================
// PROMPT TEMPLATE LOADER
// =============================================================================
// Loads markdown prompt templates and injects variables at runtime.

import fs from 'fs';
import path from 'path';

/**
 * Load a prompt template from the prompts directory and inject variables.
 * 
 * @param templateName - Name of the template file (without .md extension)
 * @param variables - Key-value pairs to inject into the template
 * @returns The processed prompt string
 * 
 * @example
 * const prompt = loadPromptTemplate('tutor-system', {
 *   name: 'Marco',
 *   language: 'Italian',
 *   persona_name: 'The Insider',
 *   // ...
 * });
 */
export function loadPromptTemplate(
    templateName: string,
    variables: Record<string, string>
): string {
    const templatePath = path.join(process.cwd(), 'src', 'prompts', `${templateName}.md`);

    // Read the template file
    let template: string;
    try {
        template = fs.readFileSync(templatePath, 'utf-8');
    } catch (error) {
        throw new Error(`Failed to load prompt template: ${templateName}. Error: ${error}`);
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

/**
 * Build variables object for the tutor system prompt from user context.
 * This is a convenience function to map ChatContext to template variables.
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
    // Map mission IDs to labels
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
