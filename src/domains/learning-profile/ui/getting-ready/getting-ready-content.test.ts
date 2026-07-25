import { describe, expect, it } from "vitest";
import type { GettingReadyInput } from "./getting-ready-content";
import { buildGettingReadyPlan } from "./getting-ready-content";

function input(overrides: Partial<GettingReadyInput> = {}): GettingReadyInput {
    return {
        displayName: "Ada Lovelace",
        birthYear: 1992,
        learningLanguage: "it",
        proficiencyLevel: 3,
        interestAreas: ["food_dining"],
        interests: ["formula_one", "cooking"],
        coachStyle: 2,
        learningGoals: [2, 4],
        trainingRhythm: "flow",
        exposureChannels: ["media", "work_study"],
        coachDaysPerWeek: 4,
        ...overrides,
    };
}

describe("getting-ready content", () => {
    it.each([
        ["pulse", 25, 1],
        ["flow", 40, 2],
        ["immersion", 60, 3],
    ] as const)("uses the %s rhythm for preparation volume", (trainingRhythm, termCount, readingCount) => {
        const plan = buildGettingReadyPlan(input({ trainingRhythm }));

        expect(plan.termCount).toBe(termCount);
        expect(plan.reading.count).toBe(readingCount);
    });

    it("uses the persisted coach schedule rather than deriving frequency from rhythm", () => {
        const plan = buildGettingReadyPlan(input({
            trainingRhythm: "pulse",
            coachDaysPerWeek: 4,
        }));

        expect(plan.coachDaysLabel).toBe("4 days a week");
        expect(plan.beats.at(-1)?.narrative).toContain("4 days a week");
    });

    it("prioritizes specific reading interests and echoes real exposure context", () => {
        const plan = buildGettingReadyPlan(input());

        expect(plan.reading.topicLabel).toBe("Formula One");
        expect(plan.echoChips).toContainEqual({ emoji: "🌐", label: "Media + work or study" });
        expect(plan.echoChips).toContainEqual({ emoji: "📻", label: "Flow" });
        expect(plan.echoChips).toContainEqual({ emoji: "📚", label: "The Intellectual" });
    });

    it("uses prepared Terms, including their context phrases, when they are available", () => {
        const preparedTerms = [{
            term: "avere",
            meaning: "to have",
            grammaticalContext: "verb",
            contextPhrase: "Hai un minuto?",
            contextTranslation: "Do you have a minute?",
        }];

        const plan = buildGettingReadyPlan(input({ preparedTerms }));

        expect(plan.starterTerms).toEqual(preparedTerms);
    });

    it("keeps every persisted Reading title in the Welcome plan", () => {
        const preparedReadingTitles = [
            "Il primo giorno",
            "Una sera diversa",
        ];

        const plan = buildGettingReadyPlan(input({ preparedReadingTitles }));

        expect(plan.reading.titles).toEqual(preparedReadingTitles);
        expect(plan.reading.title).toBe(preparedReadingTitles[0]);
    });
});
