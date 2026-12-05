import type { RoleplayDisplayMessage, RoleplayScenario } from "@backend/domains/roleplay/model";

type ContextMessage = Pick<
  RoleplayDisplayMessage,
  "role" | "speakerName" | "content" | "sceneIndex"
> & {
  isLoading?: boolean;
  isError?: boolean;
};

export function roleplayProductionAssistanceContext({
  scenario,
  currentSceneIndex,
  messages,
}: {
  scenario?: RoleplayScenario;
  currentSceneIndex: number;
  messages: ContextMessage[];
}) {
  if (!scenario) return undefined;
  const scene = scenario.scenes.find((item) => item.index === currentSceneIndex)
    ?? scenario.scenes[0];
  const transcript = messages
    .filter((message) => !message.isLoading && !message.isError)
    .slice(-10)
    .map((message) => {
      if (message.role === "scene") return `[Scene] ${message.content}`;
      if (message.role === "user") return `[Learner] ${message.content}`;
      return `[${message.speakerName ?? "Character"}] ${message.content}`;
    })
    .join("\n");

  return [
    `Scenario: ${scenario.title}`,
    `Setting: ${scenario.setting}`,
    `Learner objective: ${scenario.objective}`,
    scene ? `Current scene: ${scene.title}\nScene objective: ${scene.objective}\nSetup: ${scene.setup}` : null,
    `Recent transcript:\n${transcript || "(no spoken turns yet)"}`,
  ].filter(Boolean).join("\n\n");
}
