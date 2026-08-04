import type { AppointmentEmailCopy } from "../reminder_copy";
import type { CoachEmailKind } from "../reminder_policy";
import type { LearnerStateSnapshot } from "../../learner_state/model";

function postureExplanation(kind: Exclude<CoachEmailKind, "steady" | "final_notice">) {
  if (kind === "in_motion") {
    return "The learner has recently been more active than usual. Use the appointment to continue that movement without hype or pressure.";
  }
  if (kind === "reduced_pressure") {
    return "The learner has recently been less active than usual. Make the appointment feel smaller and easier to enter; do not imply failure or demand that they catch up.";
  }
  return "The learner became active again after appointment emails had gone quiet. Welcome the return without making absence the emotional center of the message.";
}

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
      content: `Write one short appointment email as L2, an intelligent language teacher for adults.
L2 is warm, specific, lightly playful, and honest. Never use guilt, shame, fake urgency, therapy language, generic motivation, or claims about motives and emotions.
The learner's coaching preference may change seriousness, humor, energy, and phrasing. Do not force playfulness when that preference or the moment calls for a measured tone.
The app has already decided that this email should be sent. You are choosing only the wording. Do not change the appointment, invent a new reason for writing, or alter the required call-to-action label.
Use only the facts in the next message. Do not mention scoring systems, tracking, algorithms, or internal names for learner activity.
Fill only the structured opening and message fields. Do not add a subject, preheader, or call-to-action field. Keep the opening under 80 characters and the message under 240 characters.`,
    },
    {
      role: "user" as const,
      content: `WHY THIS EMAIL IS BEING SENT
${postureExplanation(input.kind)}

APPOINTMENT
${input.appointment}

LANGUAGE THE LEARNER IS STUDYING
${input.language}

COACHING PREFERENCE
${input.coachStyle || "No specific style was supplied; use L2's normal warm, intelligent voice."}

FACTS YOU MAY ALLUDE TO, AND NO OTHERS
${input.learnerState.reasons.map((reason) => `- ${reason}`).join("\n") || "- No additional learning-history facts were supplied."}

OPTIONAL COPY SEED
Rephrase this only if you can improve it without changing the facts or emotional posture.
Opening idea: ${input.fallback.opening}
Message idea: ${input.fallback.message}
Required call-to-action label: ${input.fallback.ctaLabel}`,
    },
  ];
}
