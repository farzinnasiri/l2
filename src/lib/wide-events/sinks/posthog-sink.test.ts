import { describe, expect, it } from "vitest";
import { safeWideEventProperties } from "../privacy";
import { WideEvent } from "../types";

function event(overrides: Partial<WideEvent> = {}): WideEvent {
    return {
        "event.type": "term_add",
        "event.id": "event-1",
        "event.timestamp": "2026-07-13T12:00:00.000Z",
        "main": true,
        "sample_rate": 1,
        "service.name": "l2",
        "service.environment": "development",
        "service.version": "0.1.0",
        ...overrides,
    };
}

describe("safeWideEventProperties", () => {
    it("keeps queryable dimensions and removes raw user content", () => {
        expect(safeWideEventProperties(event({
            "user.id": "user-1",
            "term.id": "term-1",
            "term.text": "private text",
            "content.title": "private title",
            "error.message": "private error details",
            "duration_ms": 42,
        }))).toEqual({
            "event.type": "term_add",
            "event.id": "event-1",
            "event.timestamp": "2026-07-13T12:00:00.000Z",
            "main": true,
            "sample_rate": 1,
            "service.name": "l2",
            "service.environment": "development",
            "service.version": "0.1.0",
            "user.id": "user-1",
            "term.id": "term-1",
            "duration_ms": 42,
        });
    });
});
