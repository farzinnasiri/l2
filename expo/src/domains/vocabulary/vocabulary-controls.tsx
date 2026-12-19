import type { ErrorBoundaryProps } from "expo-router";
import type { OmnipresentCoachPrompt } from "@/domains/coaching/surface";
import { Button, Label, Screen } from "@/components/ui";

export const TERM_COACH_PROMPTS = [
  { label: "Explain the nuance", message: "Explain the nuance of this term.", quickAction: "term_nuance" },
  { label: "Help me remember it", message: "Give me a useful way to remember this term.", quickAction: "term_memory" },
  { label: "Use it naturally", message: "Show me how to use this term naturally.", quickAction: "term_use" },
] as const satisfies readonly OmnipresentCoachPrompt[];

export function VocabularyErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Screen title="Library">
      <Label>Couldn’t load your Library.</Label>
      <Button label="Retry" onPress={() => void retry()} />
    </Screen>
  );
}
