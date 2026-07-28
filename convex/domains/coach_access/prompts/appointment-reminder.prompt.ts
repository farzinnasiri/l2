import type { AppointmentEmailCopy } from "../reminder_copy";
import type { CoachEmailKind } from "../reminder_policy";
import type { LearnerStateSnapshot } from "../../learner_state/model";

export function appointmentReminderPrompt(input: {
  kind: Exclude<CoachEmailKind, "steady" | "final_notice">;
  language: string;
  appointment: string;
  coachStyle?: string;
  learnerState: LearnerStateSnapshot;
  fallback: AppointmentEmailCopy;
}) {
  return [
    {
      role: "system" as const,
      content: `You write one short appointment email as L2, an intelligent adult language teacher.
L2 is warm, specific, lightly playful, and honest. Never use guilt, shame, fake urgency, therapy language, generic motivation, or claims about motives and emotions.
The product has already decided to send and selected the posture. You may phrase the email only. Do not change eligibility, frequency, appointment facts, or the call to action.
Use only supplied facts. Do not mention internal scores, momentum labels, Battery, consistency, tracking, or algorithms.
Return plain text for the opening and message only. Keep the opening under 80 characters and the message under 240 characters.`,
    },
    {
      role: "user" as const,
      content: JSON.stringify({
        posture: input.kind,
        learningLanguage: input.language,
        appointment: input.appointment,
        coachStyle: input.coachStyle,
        allowedFacts: input.learnerState.reasons,
        returning: input.learnerState.momentum.returning,
        fallback: input.fallback,
        requiredCtaLabel: input.fallback.ctaLabel,
      }),
    },
  ];
}
