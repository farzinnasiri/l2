import { expect, it, vi } from "vitest";
import { api } from "../../_generated/api";
import { requireAiAccess } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { createEverydayJourneyFixture } from "../vocabulary/everyday_journey.fixture";

vi.mock("../../platform/ai/access", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../platform/ai/access")>(),
  requireAiAccess: vi.fn(),
}));
vi.mock("../../platform/ai/service", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../platform/ai/service")>(),
  structuredOutput: vi.fn(),
}));

it("carries the bounded preceding exchange through draft checking to the model", async () => {
  const { t, learningProfileId } = await createEverydayJourneyFixture();
  const user = await t.run(async (ctx) => ctx.db.query("users").unique());
  if (!user) throw new Error("Expected fixture learner");
  vi.mocked(requireAiAccess).mockResolvedValue({
    ...user,
    learningProfileId,
    learningLanguage: "it",
    proficiencyLevel: 2,
    interestAreas: [],
    interests: [],
    coachStyle: 1,
    desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
    accessPlanKey: "standard",
  });
  vi.mocked(structuredOutput).mockResolvedValue({
    kind: "check", verdict: "clear", label: "Clear", title: "Clear in context", explanation: "", replacement: null,
  });
  const context = `Vuoi il latte intero o scremato? ${"x".repeat(1_300)}`;
  await t.action(api.domains.coaching.production_assistance_actions_interface.request, {
    learningProfileId, intent: "check", surface: "general_chat", draft: "Intero, grazie.",
    conversationContext: context, requestId: "context-regression",
  });
  const prompt = vi.mocked(structuredOutput).mock.calls[0][1];
  expect(Array.isArray(prompt)).toBe(true);
  if (!Array.isArray(prompt)) throw new Error("Expected model messages");
  const supplied = JSON.stringify(prompt.filter((message) =>
    typeof message === "object" && "role" in message && message.role === "user"));
  expect(supplied).toContain(context.slice(0, 1_200));
  expect(supplied).not.toContain(context.slice(0, 1_201));
  expect(supplied).toContain("Intero, grazie.");
});
