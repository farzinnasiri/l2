import { Brain, Clock, Dices, Route, Sparkles } from "lucide-react";
import { PRACTICE_MODES } from "@/domains/practice/config";

export const PRACTICE_MODE_OPTIONS = [
  {
    key: PRACTICE_MODES.SMART,
    mode: PRACTICE_MODES.SMART,
    scope: "all",
    label: "Smart",
    icon: Brain,
    description: "Balances due, new, and neglected terms so your whole library keeps moving",
  },
  {
    key: PRACTICE_MODES.NEWEST,
    mode: PRACTICE_MODES.NEWEST,
    scope: "all",
    label: "Newest",
    icon: Clock,
    description: "Focus on your most recently added terms",
  },
  {
    key: PRACTICE_MODES.HARDEST,
    mode: PRACTICE_MODES.HARDEST,
    scope: "all",
    label: "Hardest",
    icon: Sparkles,
    description: "Target the terms you struggle with most",
  },
  {
    key: PRACTICE_MODES.RANDOM,
    mode: PRACTICE_MODES.RANDOM,
    scope: "all",
    label: "Random",
    icon: Dices,
    description: "A pure shuffle for variety and surprise",
  },
  {
    key: "everyday_1000",
    mode: PRACTICE_MODES.SMART,
    scope: "everyday_1000",
    label: "Everyday 1000",
    icon: Route,
    description: "Practice only the high-frequency Terms in your Journey",
  },
] as const;
