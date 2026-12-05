import type { ErrorBoundaryProps } from "expo-router";
import { Pressable } from "react-native";
import { MessageCircle } from "lucide-react-native";
import type { Id } from "@backend/_generated/dataModel";
import type { CoachSurfaceRef, OmnipresentCoachPrompt } from "@backend/domains/coaching/presence/model";
import { Button, Label, Screen, useColors } from "@/components/ui";
import { openCoachSurface } from "@/domains/coaching/surface-handoff";

export const TERM_COACH_PROMPTS = [
  { label: "Explain the nuance", message: "Explain the nuance of this term.", quickAction: "term_nuance" },
  { label: "Help me remember it", message: "Give me a useful way to remember this term.", quickAction: "term_memory" },
  { label: "Use it naturally", message: "Show me how to use this term naturally.", quickAction: "term_use" },
] as const satisfies readonly OmnipresentCoachPrompt[];

export function CoachButton({ learningProfileId, surface, prompt, prompts, contextLabel, label = prompt?.label ?? "Ask L2", disabled, compact, canOpen, placeholder, sendOnOpen }: {
  learningProfileId: Id<"learningProfiles">;
  surface: CoachSurfaceRef;
  prompt?: OmnipresentCoachPrompt;
  prompts?: readonly OmnipresentCoachPrompt[];
  contextLabel?: string;
  label?: string;
  disabled?: boolean;
  compact?: boolean;
  canOpen?: () => boolean;
  placeholder?: string;
  sendOnOpen?: boolean;
}) {
  const p = useColors();
  const open = () => {
    if (canOpen && !canOpen()) return;
    openCoachSurface(learningProfileId, { surface, contextLabel, prompts, placeholder, sendOnOpen, message: prompt?.message, quickAction: prompt?.quickAction });
  };
  if (compact) return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={2} onPress={open}
    style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", opacity: pressed || disabled ? 0.65 : 1, backgroundColor: pressed ? p.mutedSurface : "transparent" })}>
    <MessageCircle size={16} color={p.text} />
  </Pressable>;
  return (
    <Button label={label} variant="ghost" disabled={disabled} onPress={open} />
  );
}

export function VocabularyErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Screen title="Library">
      <Label>Couldn’t load your Library.</Label>
      <Button label="Retry" onPress={() => void retry()} />
    </Screen>
  );
}
