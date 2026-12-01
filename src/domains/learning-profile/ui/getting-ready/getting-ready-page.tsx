"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { api } from "../../../../../convex/_generated/api";
import {
    buildGettingReadyPlan,
    type GettingReadyInput,
    type GettingReadyPlan,
} from "./getting-ready-content";
import {
    GettingReadyExperience,
} from "./getting-ready-experience";
import type { TermPreparationState } from "./getting-ready-progress";
import { captureEverydayJourneyFailure } from "@/domains/vocabulary/client/everyday-journey-observability";
import { localDateContext } from "@/platform/local-date";

export default function GettingReadyPage() {
    const { learner, learningProfile, loading } = useOnboarding();
    const router = useRouter();
    const preparationStartedFor = useRef<string | null>(null);
    const [startError, setStartError] = useState<string | null>(null);
    const [presentationNow] = useState(() => Date.now());
    const ensurePreparation = useMutation(
        api.domains.learning_profile.preparation_interface.ensure,
    );
    const completeWelcome = useMutation(
        api.domains.learning_profile.preparation_interface.completeWelcome,
    );
    const activateEverydayJourney = useMutation(
        api.domains.vocabulary.everyday_journey.activate,
    );
    const preparation = useQuery(
        api.domains.learning_profile.preparation_interface.get,
        learningProfile?.setupStatus === "completed"
            ? { learningProfileId: learningProfile.learningProfileId }
            : "skip",
    );
    const coachSchedule = useQuery(
        api.domains.coach_access.availability_interface.getSchedule,
        learningProfile?.setupStatus === "completed"
            ? { learningProfileId: learningProfile.learningProfileId, presentationNow }
            : "skip",
    );

    useEffect(() => {
        if (
            !learningProfile
            || preparation?.status !== "selected"
            || preparationStartedFor.current === learningProfile.learningProfileId
        ) return;
        preparationStartedFor.current = learningProfile.learningProfileId;
        void ensurePreparation({
            learningProfileId: learningProfile.learningProfileId,
        }).catch((error: unknown) => {
            console.error("Learning Profile preparation could not begin:", error);
            setStartError("Could not begin preparation.");
        });
    }, [ensurePreparation, learningProfile, preparation?.status]);

    useEffect(() => {
        if (!loading && learningProfile && preparation === null) {
            router.replace("/home");
        }
    }, [learningProfile, loading, preparation, router]);

    const termPreparation = useMemo<TermPreparationState>(() => {
        if (preparation?.terms.length) {
            return {
                status: "success",
                terms: preparation.terms,
                error: null,
            };
        }
        if (preparation?.status === "failed") {
            return {
                status: "error",
                terms: [],
                error: preparation.error ?? "Term preparation failed.",
            };
        }
        return { status: "loading", terms: [], error: null };
    }, [preparation]);

    const plan = useMemo<GettingReadyPlan | null>(() => {
        if (!learningProfile || coachSchedule === undefined) return null;
        const input: GettingReadyInput = {
            displayName: learner?.displayName ?? "",
            birthYear: learner?.birthYear ?? 0,
            learningLanguage: learningProfile.learningLanguage,
            proficiencyLevel: learningProfile.proficiencyLevel,
            interestAreas: learningProfile.interestAreas,
            interests: learningProfile.interests,
            coachStyle: learningProfile.coachStyle,
            desiredLanguageSelf: learningProfile.desiredLanguageSelf,
            trainingRhythm: learningProfile.trainingRhythm,
            exposureChannels: learningProfile.exposureChannels,
            coachDaysPerWeek: coachSchedule.schedule
                ? new Set(coachSchedule.schedule.weeklySlots.map((slot) => slot.weekday)).size
                : null,
            preparedTerms: termPreparation.terms,
            preparedReadingTitles: preparation?.readings.map((reading) => reading.title),
        };
        return buildGettingReadyPlan(input);
    }, [coachSchedule, learner, learningProfile, preparation, termPreparation.terms]);

    if (loading || !plan || !learningProfile) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-background">
                <L2Face expression="thinking" size="card" className="!w-24" />
            </main>
        );
    }

    return (
        <GettingReadyExperience
            plan={plan}
            termPreparation={termPreparation}
            preparationStatus={startError ? "failed" : preparation?.status ?? null}
            preparationError={startError ?? preparation?.error ?? null}
            onRetryPreparation={() => {
                setStartError(null);
                return ensurePreparation({
                    learningProfileId: learningProfile.learningProfileId,
                    retry: true,
                });
            }}
            onCompleteWelcome={async (startEverydayJourney) => {
                if (startEverydayJourney) {
                    try {
                        await activateEverydayJourney({
                            learningProfileId: learningProfile.learningProfileId,
                            ...localDateContext(),
                        });
                    } catch (error) {
                        captureEverydayJourneyFailure(
                            String(learningProfile.learningProfileId),
                            "activation_failed",
                            error,
                            { "everyday.source": "onboarding" },
                        );
                        throw error;
                    }
                }
                await completeWelcome({
                    learningProfileId: learningProfile.learningProfileId,
                });
            }}
        />
    );
}
