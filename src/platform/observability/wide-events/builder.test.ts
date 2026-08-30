import { describe, expect, it, vi } from "vitest";
import { WideEventBuilder } from "./builder";
import { safeWideEventProperties } from "./privacy";
import type { WideEventSink } from "./types";

describe("wide-event delivery boundary", () => {
  it("delivers one provider-neutral event and isolates sink failures", async () => {
    const failed: WideEventSink = { send: vi.fn(async () => { throw new Error("offline"); }) };
    const delivered: WideEventSink = { send: vi.fn(async () => undefined) };
    const event = await new WideEventBuilder(
      "chat_session_create",
      "l2-test",
      "1.0.0",
      "development",
      [failed, delivered],
    ).setUser("learner-1").set("chat.session_id", "session-1").success().emitAsync();

    expect(delivered.send).toHaveBeenCalledWith(event);
    expect(event).toMatchObject({
      "event.type": "chat_session_create",
      "user.id": "learner-1",
      success: true,
    });
  });

  it("removes raw content before an event crosses the vendor boundary", () => {
    const event = new WideEventBuilder(
      "term_add",
      "l2-test",
      "1.0.0",
      "development",
      [],
    ).setUser("learner-1")
      .set("term.id", "term-1")
      .set("term.text", "private text")
      .set("daily_mood.value", "good")
      .failure(new TypeError("private error details"))
      .build();

    const safe = safeWideEventProperties(event);
    expect(safe).toMatchObject({
      "event.type": "term_add",
      "user.id": "learner-1",
      "term.id": "term-1",
      "daily_mood.value": "good",
      "exception.slug": "term-add-failed",
    });
    expect(safe).not.toHaveProperty("term.text");
    expect(safe).not.toHaveProperty("error.message");
  });
});
