import type { L2Expression } from "@shared/sensory/model";
import type { CommitmentBeatId } from "@backend/domains/learning_profile/commitment_narration";

export type { CommitmentBeatId } from "@backend/domains/learning_profile/commitment_narration";

export type CommitmentBeat = {
  id: CommitmentBeatId;
  eyebrow: string;
  title: string;
  expression: L2Expression;
  aside: string;
  action: string;
};

export const COMMITMENT_BEATS: CommitmentBeat[] = [
  {
    id: "honesty",
    eyebrow: "Before we begin",
    title: "I want to be straight with you.",
    expression: "thinking",
    aside: "Can I be honest?",
    action: "Okay",
  },
  {
    id: "messy",
    eyebrow: "The honest part",
    title: "Learning a language is messy.",
    expression: "confused",
    aside: "Messy is normal.",
    action: "I understand",
  },
  {
    id: "support",
    eyebrow: "What I promise",
    title: "You won’t do it alone.",
    expression: "happy",
    aside: "I’ll pay attention.",
    action: "Go on",
  },
  {
    id: "real-talk",
    eyebrow: "Real talk",
    title: "I know how this looks. 👀",
    expression: "playful",
    aside: "No arms. Still serious.",
    action: "Make me a deal",
  },
  {
    id: "deal",
    eyebrow: "It goes both ways",
    title: "Here’s the deal.",
    expression: "winking",
    aside: "I’ll go first.",
    action: "I promise",
  },
  {
    id: "signature",
    eyebrow: "One last thing",
    title: "Deal? 🤝",
    expression: "excited",
    aside: "Your turn.",
    action: "Make the deal",
  },
];

export const L2_PROMISES = [
  "I’ll show up for the time we set aside together—and I’ll always tell you when I’m back.",
  "I’ll never make a mistake feel like failure. Mistakes are how this works.",
  "I’ll meet you where you are, not where a textbook thinks you should be.",
];

export const LEARNER_PROMISES = [
  "Show up more than you skip. 🙏",
  "Let it be uncomfortable sometimes. That’s where the language starts becoming yours.",
  "Talk to me like the conversation matters. Because it does.",
];
