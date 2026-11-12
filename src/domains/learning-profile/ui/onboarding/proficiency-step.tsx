"use client";

import { PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { LANGUAGES } from "@/domains/learning-profile/languages";
import { ChoiceCard, ChoiceGroup } from "@/domains/learning-profile/ui/onboarding/onboarding-choice";

interface ProficiencyStepProps {
    name: string;
    language: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}

export function ProficiencyStep({ name, language, value, onChange }: ProficiencyStepProps) {
    const languageLabel = LANGUAGES[language as keyof typeof LANGUAGES]?.label;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 id="proficiency-heading" className="text-3xl font-bold">
                    What’s your current {languageLabel ? `${languageLabel} ` : ""}level, {name}?
                </h2>
                <p className="text-muted-foreground">Choose what you can do today. This is a starting estimate.</p>
            </div>

            <ChoiceGroup mode="single" labelledBy="proficiency-heading" className="flex flex-col gap-3 w-full">
                {PROFICIENCY_LEVELS.map((level) => (
                    <ChoiceCard
                        key={level.id}
                        mode="single"
                        selected={value === level.id}
                        onSelect={() => onChange(level.id)}
                    >
                        <span className="text-3xl" aria-hidden="true">{level.icon}</span>
                        <span className="flex-1 min-w-0">
                            <span className="block font-bold text-lg">{level.title} <span className="ml-1 text-sm font-normal text-muted-foreground">{level.band}</span></span>
                            <span className="block text-sm text-muted-foreground leading-tight">{level.desc}</span>
                        </span>
                    </ChoiceCard>
                ))}
            </ChoiceGroup>
        </div>
    );
}
