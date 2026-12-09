import type { LanguageCode } from "../../../../shared/learning-profile/languages";

/**
 * The seam between L2's pronunciation practice and whatever scores it. The product (the Say it sheet, the
 * Convex action, telemetry) only knows these types; an engine is one `PronunciationAssessor`. Today that is
 * the in-house acoustic engine in this folder; a managed scorer (Azure, a phoneme model) would be another.
 */

/** Mono PCM samples in [-1, 1]. */
export type PronunciationAudio = { samples: Float32Array; sampleRate: number };

/** Seconds from the start of the audio it belongs to. */
export type AudioSpan = { start: number; end: number };

export type PronunciationRetryIssue =
  /** Nothing usable was heard. */
  | "too_quiet"
  /** Shorter than the target could possibly be. */
  | "too_short"
  /** Longer than the target could reasonably take, or over the recording limit. */
  | "too_long"
  /** The input level overloaded the microphone. */
  | "clipped"
  /** Speech was there but too noisy or unclear to compare. */
  | "unclear"
  /** The example audio itself was unusable; not the learner's fault. */
  | "reference";

/**
 * A piece of the target the learner can tap: a syllable when the engine can find syllables (Italian, Spanish),
 * otherwise a word, or the whole target. `from`/`to` index into the target text, so the UI can draw the
 * learner's own text with the weak piece marked.
 */
export type PronunciationPart = {
  text: string;
  from: number;
  to: number;
  /** 0-100 on the same scale as the overall score, or null when this part couldn't be judged on its own. */
  score: number | null;
  /** Where this part is in the example the learner heard (the `reference` input), for paired replay. */
  reference: AudioSpan | null;
  /** Where this part is in the learner's take. */
  attempt: AudioSpan | null;
};

/** One concrete thing to try next. The UI turns a kind into words; `part` points at the part it is about. */
export type PronunciationTip = {
  kind:
    /** Hold a double consonant longer (palla, not pala). */
    | "longer_consonant"
    /** A single consonant was held like a double one. */
    | "shorter_consonant"
    /** The sound of this part differs from the example. */
    | "sound"
    /** Noticeably slower or faster than a natural pace. */
    | "pace";
  part: number | null;
};

export type PronunciationAssessment =
  | { status: "retry"; issue: PronunciationRetryIssue }
  | {
      status: "assessed";
      /**
       * Calibrated 0-100. 85 and up: sounds like the native examples. 70-84: clear, with a difference worth
       * working on. 50-69: noticeably different. Below 50: probably a different sound or word.
       */
      score: number;
      parts: PronunciationPart[];
      /** Index into `parts` of the one part most worth another try, or null when nothing stands out. */
      focus: number | null;
      tip: PronunciationTip | null;
      /** Which engine and version produced this, for telemetry and for comparing engines. */
      engine: string;
    };

export type PronunciationRequest = {
  text: string;
  language: LanguageCode;
  /** The example the learner heard and will replay; every reference span points into this audio. */
  reference: PronunciationAudio;
  attempt: PronunciationAudio;
  /**
   * More native readings of the same text in other voices, for engines that calibrate against natural
   * variation. Loaded lazily because an engine that doesn't need them shouldn't pay for them.
   */
  otherReferences: () => Promise<PronunciationAudio[]>;
};

export interface PronunciationAssessor {
  readonly engine: string;
  assess(request: PronunciationRequest): Promise<PronunciationAssessment>;
}

export function pronunciationBand(score: number) {
  return score >= 85 ? "native" : score >= 70 ? "clear" : score >= 50 ? "different" : "off";
}
