// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import type { Id } from "../../../../convex/_generated/dataModel";
import { ExternalSpeaking } from "./external-speaking";

const server = vi.hoisted(() => ({
  exportPrompt: vi.fn(),
  importConversation: vi.fn(),
  clipboard: vi.fn(),
}));

vi.mock("@/platform/sensory/l2-face/l2-face", () => ({ L2Face: () => <div /> }));
vi.mock("convex/react", () => ({
  useMutation: (ref: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(ref).endsWith(":exportPrompt") ? server.exportPrompt : server.importConversation,
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    if (getFunctionName(ref).endsWith(":get")) return { evidenceStatus: "awarded", externalConclusion: "Abbiamo parlato del pranzo." };
    return [{ fragments: [{ speaker: "learner", eventId: "u1", delta: "Ho preparato il pranzo.", startMs: 0, endMs: 0, receiverSequence: 1 }] }];
  },
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("validates pasted results locally and preserves server-rejected results for correction", async () => {
  const prompt = "Instructions for the learner’s voice conversation.";
  server.exportPrompt.mockResolvedValue({ speakingSessionId: "external", prompt });
  server.clipboard.mockRejectedValue(new Error("Clipboard denied"));
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: server.clipboard } });
  server.importConversation
    .mockResolvedValueOnce({ error: "This result belongs to a different session." })
    .mockResolvedValueOnce({ speakingSessionId: "external", evidenceStatus: "awarded" });
  render(<ExternalSpeaking learningProfileId={"profile" as Id<"learningProfiles">} onBack={vi.fn()} onExit={vi.fn()} />);

  await waitFor(() => expect((screen.getByRole("button", { name: "Copy prompt" }) as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  await screen.findByRole("alert");
  expect((screen.getByRole("textbox", { name: "Exported voice prompt" }) as HTMLTextAreaElement).value).toBe(prompt);

  const input = screen.getByRole("textbox", { name: "Bring the conversation back" });
  fireEvent.change(input, { target: { value: "An incomplete result" } });
  fireEvent.click(screen.getByRole("button", { name: "Save conversation" }));
  expect((screen.getByRole("button", { name: "Save conversation" }) as HTMLButtonElement).disabled).toBe(true);
  expect(server.importConversation).not.toHaveBeenCalled();
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect((input as HTMLTextAreaElement).value).toBe("An incomplete result");
  fireEvent.change(input, { target: { value: JSON.stringify({ turns: [] }) } });
  expect((screen.getByRole("button", { name: "Save conversation" }) as HTMLButtonElement).disabled).toBe(true);
  expect(server.importConversation).not.toHaveBeenCalled();

  const conversation = {
    version: 1, sessionId: "different-session", learningLanguage: "Italian", transcriptComplete: true,
    turns: [{ speaker: "learner", text: "Ho preparato il pranzo." }, { speaker: "l2", text: "Che cosa hai cucinato?" }],
    conclusion: "Abbiamo parlato del pranzo.",
  };
  const rejectedResult = JSON.stringify(conversation);
  fireEvent.change(input, { target: { value: rejectedResult } });
  fireEvent.click(screen.getByRole("button", { name: "Save conversation" }));
  await screen.findByText("This result belongs to a different session.");
  expect((input as HTMLTextAreaElement).value).toBe(rejectedResult);
  expect(screen.queryByText("Speaking transcript")).toBeNull();

  const correctedResult = '```json\n' + JSON.stringify({ ...conversation, sessionId: "external" }) + '\n```';
  fireEvent.change(input, { target: { value: correctedResult } });
  fireEvent.click(screen.getByRole("button", { name: "Save conversation" }));
  await screen.findByText("Speaking transcript");
  expect(server.importConversation).toHaveBeenLastCalledWith({ speakingSessionId: "external", result: correctedResult });
  expect(screen.getByText("Ho preparato il pranzo.")).toBeTruthy();
});
