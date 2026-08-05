"use client";

import { PracticeSession } from "@/domains/practice/ui/practice-session";
import { APP_SHELL } from "@/constants/ui";

export default function PracticePage() {
    return (
        <div className={`${APP_SHELL} flex min-h-dvh flex-col p-4`}>
            <PracticeSession />
        </div>
    );
}
