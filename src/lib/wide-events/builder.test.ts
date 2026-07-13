import { describe, expect, it, vi } from "vitest";
import { WideEventBuilder } from "./builder";
import type { WideEventSink } from "./types";

describe("WideEventBuilder", () => {
    it("delivers the same provider-neutral event to every configured sink", async () => {
        const first: WideEventSink = { send: vi.fn() };
        const second: WideEventSink = { send: vi.fn(async () => undefined) };
        const builder = new WideEventBuilder(
            "chat_session_create",
            "l2-test",
            "1.0.0",
            "development",
            [first, second],
        ).setUser("user-1").set("chat.session_id", "chat-1").success();

        const event = await builder.emitAsync();

        expect(first.send).toHaveBeenCalledWith(event);
        expect(second.send).toHaveBeenCalledWith(event);
        expect(event).toMatchObject({
            "event.type": "chat_session_create",
            "service.name": "l2-test",
            "user.id": "user-1",
            "chat.session_id": "chat-1",
            success: true,
        });
    });

    it("creates a stable failure slug without exposing provider concepts", () => {
        const event = new WideEventBuilder(
            "reading_import",
            "l2-test",
            "1.0.0",
            "development",
            [],
        ).failure(new TypeError("private details")).build();

        expect(event["exception.slug"]).toBe("reading-import-failed");
        expect(event["exception.type"]).toBe("TypeError");
        expect(event.success).toBe(false);
    });
});
