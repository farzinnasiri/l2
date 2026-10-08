import { Examination } from "@/domains/assessment/ui/examination";
import { Suspense } from "react";

export default function AssessmentPage() {
  return (
    <Suspense>
      <Examination />
    </Suspense>
  );
}
