import { Brain, Clock, Dices, Sparkles } from "lucide-react";
import { PRACTICE_MODES } from "@/domains/practice/config";

export const PRACTICE_MODE_OPTIONS = [
  {
    key: PRACTICE_MODES.SMART,
    label: "Smart",
    icon: Brain,
    description: "Balances due, new, and neglected terms so your whole library keeps moving",
  },
  {
    key: PRACTICE_MODES.NEWEST,
    label: "Newest",
    icon: Clock,
    description: "Focus on your most recently added terms",
  },
  {
    key: PRACTICE_MODES.HARDEST,
    label: "Hardest",
    icon: Sparkles,
    description: "Target the terms you struggle with most",
  },
  {
    key: PRACTICE_MODES.RANDOM,
    label: "Random",
    icon: Dices,
    description: "A pure shuffle for variety and surprise",
  },
] as const;
