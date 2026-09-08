import { FEATURES } from "@/constants/features";

export const ONBOARDING_STEPS = [
    "name",
    "birthYear",
    "language",
    "proficiencyLevel",
    "interestAreas",
    "interests",
    "coachStyle",
    "desiredLanguageSelf",
    ...(FEATURES.LANGUAGE_ARCHETYPES_ENABLED ? ["languageArchetype" as const] : []),
    "life",
    "coachSchedule",
    "appearance",
    "voice",
    "summary",
    "commitment",
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const PROFILE_EDIT_SECTIONS = [
    "name",
    "birthYear",
    "language",
    "proficiencyLevel",
    "interestAreas",
    "coachStyle",
    "desiredLanguageSelf",
    ...(FEATURES.LANGUAGE_ARCHETYPES_ENABLED ? ["languageArchetype" as const] : []),
    "life",
    "coachSchedule",
] as const satisfies readonly OnboardingStep[];

export type ProfileEditSection = (typeof PROFILE_EDIT_SECTIONS)[number];

export const PROFILE_EDIT_LABELS: Record<ProfileEditSection, string> = {
    name: "Name",
    birthYear: "Birth year",
    language: "Learning language",
    proficiencyLevel: "Proficiency",
    interestAreas: "Interest areas",
    coachStyle: "Coach style",
    desiredLanguageSelf: "Your language self",
    languageArchetype: "Your expression style",
    life: "Language life",
    coachSchedule: "Coach schedule",
};

export type OnboardingFlow = {
    kind: "first_language" | "additional_language" | "profile_edit";
    steps: readonly OnboardingStep[];
};

export const FIRST_LANGUAGE_FLOW: OnboardingFlow = {
    kind: "first_language",
    steps: ONBOARDING_STEPS,
};

export const ADDITIONAL_LANGUAGE_FLOW: OnboardingFlow = {
    kind: "additional_language",
    steps: [
        "proficiencyLevel",
        "interestAreas",
        "interests",
        "coachStyle",
        "desiredLanguageSelf",
        ...(FEATURES.LANGUAGE_ARCHETYPES_ENABLED ? ["languageArchetype" as const] : []),
        "life",
        "coachSchedule",
        "voice",
        "summary",
        "commitment",
    ],
};

const LANGUAGE_SETUP_RETURN_KEY = "l2-language-setup-return";

export function rememberLanguageSetupReturn(language: string) {
    if (typeof window !== "undefined") {
        window.sessionStorage.setItem(LANGUAGE_SETUP_RETURN_KEY, language);
    }
}

export function languageSetupReturn(): string | null {
    return typeof window === "undefined"
        ? null
        : window.sessionStorage.getItem(LANGUAGE_SETUP_RETURN_KEY);
}

export function clearLanguageSetupReturn() {
    if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(LANGUAGE_SETUP_RETURN_KEY);
    }
}

export function isProfileEditSection(value: string | null): value is ProfileEditSection {
    return value !== null && PROFILE_EDIT_SECTIONS.some((section) => section === value);
}

export function onboardingFlowFor(input: {
    editingSection: ProfileEditSection | null;
    activeSetupStatus: "pending_setup" | "completed" | undefined;
    hasCompletedProfile: boolean;
}): OnboardingFlow | null {
    if (input.editingSection) {
        return { kind: "profile_edit", steps: [input.editingSection] };
    }
    if (input.activeSetupStatus === "completed") return null;
    if (input.activeSetupStatus === "pending_setup" && input.hasCompletedProfile) {
        return ADDITIONAL_LANGUAGE_FLOW;
    }
    return FIRST_LANGUAGE_FLOW;
}
