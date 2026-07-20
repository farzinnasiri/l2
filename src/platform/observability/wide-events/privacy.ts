import type { WideEvent } from "./types";

const PRIVATE_FIELDS = new Set([
    "content.title",
    "error.message",
    "exception.message",
    "exception.stacktrace",
    "evidence",
    "practice.distractor_generation_error",
    "term.text",
    "text",
    "translation.term",
]);

const PRIVATE_FIELD_SUFFIXES = [".content", ".prompt", ".response", ".transcript"];

export type SafeWideEventProperties = Record<string, string | number | boolean | string[]>;

export function safeWideEventProperties(event: WideEvent): SafeWideEventProperties {
    return Object.fromEntries(
        Object.entries(event).filter(
            (entry): entry is [string, string | number | boolean | string[]] =>
                entry[1] !== undefined &&
                !PRIVATE_FIELDS.has(entry[0]) &&
                !PRIVATE_FIELD_SUFFIXES.some((suffix) => entry[0].endsWith(suffix)),
        ),
    );
}
