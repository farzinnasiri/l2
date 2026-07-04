"use client";

import { PracticeSession } from "@/components/practice/practice-session";
import { APP_SHELL } from "@/constants/ui";

export default function PracticePage() {
    return (
        <div className={`${APP_SHELL} flex flex-col p-4`}>
            <PracticeSession />
        </div>
    );
}
