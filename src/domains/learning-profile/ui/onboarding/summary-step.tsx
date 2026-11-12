"use client";

import { Pencil } from "lucide-react";
import type { LearningProfileSetupDraft } from "@/domains/learning-profile/model";
import { LANGUAGES } from "@/domains/learning-profile/ui/language-context";
import { INTEREST_AREA_LABELS, COACH_STYLES, PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { FEATURES } from "@/constants/features";
import { languageArchetypeFor } from "@/domains/learning-profile/language-archetypes";
import { interestById } from "@/domains/learning-profile/interests";
import { DESIRED_LANGUAGE_SELF_CONTEXTS, DESIRED_LANGUAGE_SELF_QUALITIES } from "@/domains/learning-profile/desired-language-self";
import type { CoachScheduleDraft } from "@/domains/coach-access/model";
import { DAYS } from "@/domains/coach-access/schedule-draft";
import type { OnboardingStep } from "@/domains/learning-profile/onboarding-flow";
import { OnboardingFooter } from "@/domains/learning-profile/ui/onboarding/onboarding-chrome";

interface SummaryStepProps {
    data: Partial<LearningProfileSetupDraft>;
    variant: "first_language" | "additional_language";
    onBack: () => void;
    onContinue: () => void;
    onEdit: (step: OnboardingStep) => void;
    coachSchedule: CoachScheduleDraft;
}

const RHYTHM_LABELS: Record<string, string> = { pulse: "Pulse", flow: "Flow", immersion: "Immersion" };

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

function listOrNone(values: Array<string | undefined>) {
    const present = values.filter((value): value is string => Boolean(value));
    return present.length ? present.join(", ") : "None yet";
}

type SummaryRow = { step: OnboardingStep; label: string; value: string };

/**
 * Reviews the draft before the commitment moment. Nothing here is saved yet;
 * each row returns to its own step and comes straight back.
 */
export function SummaryStep({ data, variant, onBack, onContinue, onEdit, coachSchedule }: SummaryStepProps) {
    const language = LANGUAGES[data.learningLanguage as keyof typeof LANGUAGES];
    const coachStyleTitle = COACH_STYLES.find((style) => style.id === data.coachStyle)?.title;
    const level = PROFICIENCY_LEVELS.find((item) => item.id === data.proficiencyLevel);
    const scheduleDays = DAYS
        .filter((day) => coachSchedule.weeklySlots.some((slot) => slot.weekday === day.value))
        .map((day) => day.short);
    const contexts = (data.desiredLanguageSelf?.contexts ?? [])
        .map((id) => DESIRED_LANGUAGE_SELF_CONTEXTS.find((option) => option.id === id)?.label);
    const qualities = (data.desiredLanguageSelf?.qualities ?? [])
        .map((id) => DESIRED_LANGUAGE_SELF_QUALITIES.find((option) => option.id === id)?.label);
    const isAdditionalLanguage = variant === "additional_language";

    const rows: SummaryRow[] = [
        ...(isAdditionalLanguage ? [] : [
            { step: "name" as const, label: "Name", value: data.displayName || "—" },
            { step: "birthYear" as const, label: "Born", value: data.birthYear ? String(data.birthYear) : "—" },
            { step: "language" as const, label: "Learning", value: language?.label ?? "—" },
        ]),
        { step: "proficiencyLevel", label: "Starting level", value: level ? `${level.band} · ${level.title}` : "—" },
        { step: "interestAreas", label: "Situations", value: listOrNone((data.interestAreas ?? []).map((id) => INTEREST_AREA_LABELS[id]?.label)) },
        { step: "interests", label: "Reading interests", value: listOrNone((data.interests ?? []).map((id) => interestById(id)?.label)) },
        { step: "coachStyle", label: "L2’s voice", value: coachStyleTitle ?? "—" },
        { step: "desiredLanguageSelf", label: "Who you want to be", value: [listOrNone(contexts), listOrNone(qualities)].join(" · ") },
        ...(FEATURES.LANGUAGE_ARCHETYPES_ENABLED ? [{
            step: "languageArchetype" as const,
            label: "Expression",
            value: data.languageArchetype
                ? languageArchetypeFor(data.learningLanguage || "", data.languageArchetype)?.name ?? "—"
                : "Still discovering",
        }] : []),
        { step: "life", label: "Rhythm", value: RHYTHM_LABELS[data.trainingRhythm ?? "flow"] ?? "Flow" },
        {
            step: "coachSchedule",
            label: "Time with L2",
            value: scheduleDays.length
                ? `${scheduleDays.join(", ")} · ${plural(coachSchedule.weeklySlots.length, "time", "times")} a week`
                : "Not set",
        },
    ];

    return (
        <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4">
            <div className="space-y-2 text-center">
                <h2 className="text-3xl font-bold">
                    {isAdditionalLanguage ? `Your ${language?.label ?? "new language"} setup` : "Here’s your setup"}
                </h2>
                <p className="text-muted-foreground">
                    Check your choices before L2 prepares your first week. You can change any of them later in Settings.
                </p>
            </div>

            <dl className="divide-y divide-border/70 rounded-2xl border border-border bg-card">
                {rows.map((row) => (
                    <div key={row.step} className="flex items-start gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                            <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
                            <dd className="mt-0.5 break-words text-sm font-semibold leading-snug">{row.value}</dd>
                        </div>
                        <button
                            type="button"
                            onClick={() => onEdit(row.step)}
                            className="-my-1 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-primary transition-colors hover:bg-primary/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Edit ${row.label.toLowerCase()}`}
                        >
                            <Pencil className="size-3.5" />
                            Edit
                        </button>
                    </div>
                ))}
            </dl>

            <OnboardingFooter onBack={onBack} onPrimary={onContinue} primaryLabel="Looks right" />
        </div>
    );
}
