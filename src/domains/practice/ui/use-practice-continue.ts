"use client";

import { useCallback, useRef, useState } from "react";

import type { PracticeTaskEvidence } from "@/domains/practice/logic";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

export function usePracticeContinue(
    evidence: PracticeTaskEvidence | null,
    onComplete: (evidence: PracticeTaskEvidence) => Promise<void>,
) {
    const { playSound } = useSoundEffects();
    const [isContinuing, setIsContinuing] = useState(false);
    const continuingRef = useRef(false);

    const continuePractice = useCallback(async () => {
        if (!evidence || continuingRef.current) return;
        continuingRef.current = true;
        setIsContinuing(true);
        playSound("navigation.forward");
        try {
            await onComplete(evidence);
        } finally {
            continuingRef.current = false;
            setIsContinuing(false);
        }
    }, [evidence, onComplete, playSound]);

    return { continuePractice, isContinuing };
}
