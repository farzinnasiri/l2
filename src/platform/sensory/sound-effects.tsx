"use client";

import { createContext, useContext } from "react";
import type { SoundRole } from "@/platform/sensory/sensory-ui/config/sound-roles";

export type SoundEffects = {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  playSound: (role: SoundRole) => void;
};

const SoundEffectsContext = createContext<SoundEffects | undefined>(undefined);

export function SoundEffectsContextProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: SoundEffects;
}) {
  return <SoundEffectsContext.Provider value={value}>{children}</SoundEffectsContext.Provider>;
}

export function useSoundEffects() {
  const context = useContext(SoundEffectsContext);
  if (!context) throw new Error("useSoundEffects must be used within SoundEffectsProvider");
  return context;
}
