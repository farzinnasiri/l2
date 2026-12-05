export type CommitmentBeatId =
  | "honesty"
  | "messy"
  | "support"
  | "real-talk"
  | "deal"
  | "signature";

export const COMMITMENT_NARRATION_VERSION = 1;
export const COMMITMENT_NARRATION_VOICE = "female-1";

export const COMMITMENT_NARRATION_DIRECTION = `
Speak as L2, a warm, direct language coach in an ongoing relationship with the learner.
Use a natural adult woman's voice. Be grounded, candid, attentive, and gently stubborn—not theatrical, childish, salesy, or overly cheerful.
This is a private promise, not an advertisement. Let the humor land lightly and give emotionally important sentences room to breathe.
Keep a conversational pace with small, natural pauses. Never read punctuation or emoji aloud.
`.trim();

export const COMMITMENT_NARRATION: ReadonlyArray<{
  beatId: CommitmentBeatId;
  text: string;
}> = [
  {
    beatId: "honesty",
    text: "Before we go any further, I want to be straight with you. This only works if we're honest with each other from the start.",
  },
  {
    beatId: "messy",
    text: "Learning a language is messy. Chaotic, some days. Things won't click when you want them to. And then they'll click when you least expect it. That doesn't mean you're bad at this. It means you're learning.",
  },
  {
    beatId: "support",
    text: "I won't pretend it's going to be easy. But I will make sure you're never doing it alone. I'll remember what trips you up. I'll notice the things you keep stepping around. I'll push, gently, when you need pushing—and back off when you don't.",
  },
  {
    beatId: "real-talk",
    text: "Okay, real talk. I know I'm a little green guy with two eyes and no arms. But you learning this language is kind of my whole thing. I take it seriously, even if I look ridiculous doing it.",
  },
  {
    beatId: "deal",
    text: "So here's the deal, and it goes both ways. I promise: I'll show up for the time we set aside together, and I'll always tell you when I'm back. I'll never make a mistake feel like failure. Mistakes are how this works. And I'll meet you where you are, not where a textbook thinks you should be. I need you to promise: show up more than you skip. Let it be uncomfortable sometimes. That's where the language starts becoming yours. And talk to me like the conversation matters. Because it does.",
  },
  {
    beatId: "signature",
    text: "Deal? Sign your name below, and let's begin. I'll bring the patience. You bring the nerve to keep trying.",
  },
];
