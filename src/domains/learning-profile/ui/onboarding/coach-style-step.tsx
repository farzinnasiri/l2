"use client";

import { COACH_STYLES } from "@/domains/learning-profile/profile-options";
import { ChoiceCard, ChoiceGroup } from "@/domains/learning-profile/ui/onboarding/onboarding-choice";

interface CoachStyleStepProps {
    name: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}

/**
 * All styles stay visible at once so the learner can compare them without
 * discovering a hidden carousel; choosing one is required.
 */
export function CoachStyleStep({ name, value, onChange }: CoachStyleStepProps) {
    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-2xl mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 id="coach-style-heading" className="text-3xl font-bold">How should L2 talk with you, {name}?</h2>
                <p className="text-muted-foreground">Pick the voice for your readings and conversations. You can change it later.</p>
            </div>

            <ChoiceGroup mode="single" labelledBy="coach-style-heading" className="grid w-full gap-3 sm:grid-cols-2">
                {COACH_STYLES.map((coachStyle) => (
                    <ChoiceCard
                        key={coachStyle.id}
                        mode="single"
                        selected={value === coachStyle.id}
                        onSelect={() => onChange(coachStyle.id)}
                        className="items-start"
                    >
                        <span className="text-3xl leading-none" aria-hidden="true">{coachStyle.icon}</span>
                        <span className="min-w-0 flex-1 space-y-1">
                            <span className="block text-lg font-bold">{coachStyle.title}</span>
                            <span className="block text-sm leading-snug text-muted-foreground">{coachStyle.desc}</span>
                        </span>
                    </ChoiceCard>
                ))}
            </ChoiceGroup>
        </div>
    );
}
