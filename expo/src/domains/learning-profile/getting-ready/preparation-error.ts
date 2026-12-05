// Preparation errors can contain provider billing details, URLs, and stack traces.
// Learner-facing copy is intentionally independent of the raw error.
export function preparationFailureMessage(languageLabel: string) {
    return `L2 couldn’t finish setting up your ${languageLabel} right now. Please try again in a moment.`;
}
