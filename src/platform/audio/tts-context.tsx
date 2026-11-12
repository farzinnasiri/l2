"use client";

import { createContext, useContext } from "react";
import type { Speed } from "@/platform/audio/model";

export interface TTSSegment {
  id: string;
  text: string;
  language?: string;
  sourceSegmentId?: string;
}

export type TTSPlayOptions = {
  speedOverride?: Speed;
  languageOverride?: string;
  /** Telephone-band speech for in-world calls. */
  telephone?: boolean;
};

export type TTSSequenceOptions = TTSPlayOptions & {
  startIndex?: number;
  onComplete?: () => void;
  telemetryContext?: {
    surface: string;
    sessionId?: string;
    proficiencyLevel?: number;
    targetLevel?: number;
    difficulty?: string;
  };
};

export type TTSControls = {
  voice: string;
  speed: Speed;
  setVoice: (voice: string) => void;
  setSpeed: (speed: Speed) => void;
  play: (text: string, options?: TTSPlayOptions) => Promise<void>;
  playSequence: (segments: TTSSegment[], options?: TTSSequenceOptions) => Promise<void>;
  prefetch: (text: string, options?: TTSPlayOptions) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => void;
  clearCache: () => Promise<void>;
  getCacheStats: () => Promise<{ count: number; estimatedSize: number }>;
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  currentText: string | null;
  currentSpeed: Speed | null;
  activeSegmentId: string | null;
  activeSourceSegmentId: string | null;
  sequenceIndex: number | null;
};

const TTSContext = createContext<TTSControls | undefined>(undefined);

export function TTSContextProvider({ children, value }: { children: React.ReactNode; value: TTSControls }) {
  return <TTSContext.Provider value={value}>{children}</TTSContext.Provider>;
}

export function useTTS() {
  const context = useContext(TTSContext);
  if (!context) throw new Error("useTTS must be used within a TTSProvider");
  return context;
}
