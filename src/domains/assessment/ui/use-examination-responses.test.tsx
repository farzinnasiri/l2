// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useExaminationResponses } from "./use-examination-responses";

const { save, recording } = vi.hoisted(() => ({
  save: vi.fn(),
  recording: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useMutation: () => save,
  useAction: () => recording,
}));
const id = "examination" as Id<"examinations">;
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("flushes the latest edit before navigation even when an earlier save is still running", async () => {
  let resolve!: () => void;
  save
    .mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValue(undefined);
  const { result } = renderHook(() => useExaminationResponses(id, []));
  let first!: Promise<void>;
  await act(async () => {
    result.current.change({ taskId: "writing", choices: [], text: "first" });
    first = result.current.flush();
  });
  await act(async () => {
    result.current.change({ taskId: "writing", choices: [], text: "latest" });
    expect(result.current.flush()).toBe(first);
    resolve();
    await first;
  });
  expect(save.mock.calls.map((call) => call[0].text)).toEqual([
    "first",
    "latest",
  ]);
  expect(result.current.dirty).toBe(false);
  await act(async () => {
    await result.current.flush();
    result.current.change({
      taskId: "writing",
      choices: [],
      text: "after empty flush",
    });
    await result.current.flush();
  });
  expect(save.mock.lastCall?.[0].text).toBe("after empty flush");
});

it("keeps an unsaved recording for retry and replaces its local bytes only after storage succeeds", async () => {
  recording
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValue({
      audioStorageId: "stored",
      audioUrl: "https://example.com/recording",
    });
  const { result } = renderHook(() => useExaminationResponses(id, []));
  await act(async () => {
    result.current.change({
      taskId: "speaking",
      choices: [],
      text: "",
      audioBase64: "bytes",
      mimeType: "audio/webm",
      audioSeconds: 12,
    });
    await expect(result.current.flush()).rejects.toThrow("Offline");
  });
  expect(result.current.dirty).toBe(true);
  expect(result.current.responses.speaking.audioBase64).toBe("bytes");
  await act(async () => {
    await result.current.flush();
  });
  expect(result.current.dirty).toBe(false);
  expect(result.current.error).toBeNull();
  expect(result.current.responses.speaking).toMatchObject({
    audioStorageId: "stored",
    audioSeconds: 12,
  });
  expect(result.current.responses.speaking.audioBase64).toBeUndefined();
  expect(save).not.toHaveBeenCalled();
});
