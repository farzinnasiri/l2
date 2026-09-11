import { Suspense } from "react";
import { CoachWorkspace } from "@/domains/coaching/ui/coach-workspace";

export default function HomePage() {
    return (
        <Suspense>
            <CoachWorkspace />
        </Suspense>
    );
}
