// @vitest-environment jsdom
import { renderHook, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { ProductionAssistanceServicesContext, useProductionAssistance, useProductionTranscription, type ProductionAssistanceServices } from "./use-production-assistance";

const { liveAction } = vi.hoisted(() => ({ liveAction: vi.fn() }));
vi.mock("convex/react", () => ({ useAction: () => liveAction }));
afterEach(cleanup);

it("keeps assistance and voice inside a mock surface's service boundary", async () => {
  const services: ProductionAssistanceServices = {
    request: vi.fn().mockResolvedValue({ kind: "next_step", options: [] }),
    transcribe: vi.fn().mockResolvedValue("A rehearsal"),
  };
  const wrapper = ({ children }: { children: ReactNode }) => <ProductionAssistanceServicesContext.Provider value={services}>{children}</ProductionAssistanceServicesContext.Provider>;
  const { result } = renderHook(() => ({
    request: useProductionAssistance({ learningProfileId: "profile" as Id<"learningProfiles">, surface: "life_episode" }),
    transcribe: useProductionTranscription(),
  }), { wrapper });
  const request = { intent: "next_step" as const, draft: "", requestId: "rehearsal" };
  const audio = { base64Audio: "audio", mimeType: "audio/webm" };
  await result.current.request(request);
  await result.current.transcribe(audio);
  expect(services.request).toHaveBeenCalledWith(request);
  expect(services.transcribe).toHaveBeenCalledWith(audio);
  expect(liveAction).not.toHaveBeenCalled();
});
