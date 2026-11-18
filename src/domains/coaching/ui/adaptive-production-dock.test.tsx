// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { ProductionAssistanceResult } from "../production-assistance";
import { AdaptiveProductionDock } from "./adaptive-production-dock";
import { RoleplayTurnDock } from "@/domains/roleplay/ui/roleplay-turn-dock";

const { request, readSituation, noop } = vi.hoisted(() => ({ request: vi.fn(), readSituation: vi.fn(), noop: () => {} }));
vi.mock("convex/react", () => ({ useAction: () => readSituation }));
vi.mock("@/domains/roleplay/client/use-roleplay-coach", () => ({ useRoleplayCoach: () => ({ isSending: false, messages: [], sendPrompt: noop }) }));
vi.mock("@/domains/learning-profile/ui/language-context", () => ({ useLanguage: () => ({ language: "it" }) }));
vi.mock("@/domains/coaching/client/use-production-assistance", () => ({ useProductionAssistance: () => request, useProductionTranscription: () => readSituation }));
vi.mock("@/domains/coaching/client/production-assistance-observability", () => ({ captureProductionAssistanceEvent: noop }));
vi.mock("@/platform/sensory/sound-effects", () => ({ useSoundEffects: () => ({ playSound: noop }) }));
vi.mock("@/platform/audio/use-audio-recorder", () => ({
  useAudioRecorder: () => ({ isRecording: false, startRecording: noop, stopRecording: noop, cancelRecording: noop }),
}));
vi.mock("@/platform/sensory/l2-face/l2-face", () => ({ L2Face: () => null }));

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    matches: true, media, addListener: noop, removeListener: noop, addEventListener: noop, removeEventListener: noop,
  }));
});
beforeEach(() => { request.mockReset(); readSituation.mockReset(); });
afterEach(cleanup);

const props: ComponentProps<typeof AdaptiveProductionDock> = {
  learningProfileId: "profile" as ComponentProps<typeof AdaptiveProductionDock>["learningProfileId"],
  surface: "general_chat", expression: "happy", draft: "", isWaiting: false, disabled: false,
  activeTemplate: null, onReplaceDraft: noop, onActiveTemplateChange: noop, onSendBlockedChange: noop,
};
const suggestions: ProductionAssistanceResult = {
  kind: "next_step",
  options: [{
    label: "Share your day", text: "Oggi lavoro", translation: "Today I work",
    insertion: "replace", completion: "ready", slot: null, assistanceDepth: "chunk",
  }],
};
const correction: ProductionAssistanceResult = {
  kind: "check", verdict: "fix", label: "Agreement", title: "Use the singular",
  explanation: "The subject is singular.", replacement: "Sono stanco",
};

function pendingResult() {
  let resolve!: (result: ProductionAssistanceResult) => void;
  const promise = new Promise<ProductionAssistanceResult>((done) => { resolve = done; });
  return { promise, resolve };
}

describe("Writing with production help", () => {
  it("keeps suggestions readable while writing", async () => {
    request.mockResolvedValue(suggestions);
    const { rerender } = render(<AdaptiveProductionDock {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Help me start" }));
    await screen.findByText("Oggi lavoro");

    rerender(<AdaptiveProductionDock {...props} draft="Oggi" />);
    expect(screen.getByText("Oggi lavoro")).toBeTruthy();
    expect(screen.getByText("Today I work")).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Keep me going" }));
    await waitFor(() => expect(screen.queryByText("Oggi lavoro")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Keep me going" }));
    await screen.findByText("Oggi lavoro");
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0].draft).toBe("Oggi");
  });

  it("retains an earlier check without letting it overwrite edits, then refreshes for the current draft", async () => {
    request.mockResolvedValueOnce(correction);
    const replacement = vi.fn();
    const { rerender } = render(<AdaptiveProductionDock {...props} draft="Sono stanchi" onReplaceDraft={replacement} />);
    fireEvent.click(screen.getByRole("button", { name: "Check my words" }));
    await screen.findByRole("button", { name: "Use this" });

    rerender(<AdaptiveProductionDock {...props} draft="Sono stanchissimo" onReplaceDraft={replacement} />);
    expect(screen.getByText("Use the singular")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Use this" })).toBeNull();
    const refresh = pendingResult();
    request.mockReturnValueOnce(refresh.promise);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(screen.getByText("Use the singular")).toBeTruthy();
    expect(screen.getByText("Checking your words")).toBeTruthy();
    expect(request.mock.calls[1][0].draft).toBe("Sono stanchissimo");
    await act(async () => refresh.resolve({ ...correction, verdict: "clear", title: "This works", replacement: null }));
    expect(screen.getByText("This works")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
    expect(replacement).not.toHaveBeenCalled();
  });

  it("discards a response for an edited draft and allows a fresh request without closing the panel", async () => {
    const pending = pendingResult();
    request.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(suggestions);
    const { rerender } = render(<AdaptiveProductionDock {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Help me start" }));
    rerender(<AdaptiveProductionDock {...props} draft="Oggi" />);
    await act(async () => pending.resolve(suggestions));
    expect(screen.queryByText("Oggi lavoro")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("lavoro");
    expect(request.mock.calls[1][0].draft).toBe("Oggi");

    rerender(<AdaptiveProductionDock {...props} draft="Oggi" conversationContext="A different conversation" />);
    await waitFor(() => expect(screen.queryByText("lavoro")).toBeNull());
  });

  it("keeps meaning-help wording visible while the learner writes from it", async () => {
    request.mockResolvedValue({ ...suggestions, kind: "express_meaning" });
    const { rerender } = render(<AdaptiveProductionDock {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask L2 for help saying something" }));
    fireEvent.change(screen.getByRole("textbox", { name: "What do you want to say?" }), { target: { value: "I work today" } });
    fireEvent.click(screen.getByRole("button", { name: "Help me say this" }));
    await screen.findByText("Oggi lavoro");
    rerender(<AdaptiveProductionDock {...props} draft="Oggi" />);
    expect(screen.getByText("Oggi lavoro")).toBeTruthy();
    expect(screen.getByText("Today I work")).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("keeps Roleplay situation guidance visible through draft edits but resets it for a new scene", async () => {
    readSituation.mockResolvedValue("The waiter is waiting for your order.");
    const roleplayProps: ComponentProps<typeof RoleplayTurnDock> = {
      learningProfileId: props.learningProfileId,
      roleplaySessionId: "roleplay" as ComponentProps<typeof RoleplayTurnDock>["roleplaySessionId"],
      currentDraft: "", roleplayContext: "A restaurant", phase: "live", disabled: false,
      expression: "happy", activeTemplate: null, onReplaceDraft: noop,
      onActiveTemplateChange: noop, onSendBlockedChange: noop, onTextSelection: noop,
    };
    const { rerender } = render(<RoleplayTurnDock {...roleplayProps} />);
    fireEvent.click(screen.getByRole("button", { name: "Read the situation" }));
    await screen.findByText("The waiter is waiting for your order.");
    rerender(<RoleplayTurnDock {...roleplayProps} currentDraft="Vorrei" />);
    expect(screen.getByText("The waiter is waiting for your order.")).toBeTruthy();
    expect(readSituation).toHaveBeenCalledTimes(1);
    rerender(<RoleplayTurnDock {...roleplayProps} currentDraft="Vorrei" roleplayContext="At the railway station" />);
    await waitFor(() => expect(screen.queryByText("The waiter is waiting for your order.")).toBeNull());
  });
});
