import { describe, expect, it } from "vitest";
import type { ReadingParagraph } from "./model";
import {
  paragraphPlaybackSegments,
  playbackPosition,
  sentencePlaybackSegments,
} from "./playback";

const paragraphs: ReadingParagraph[] = [
    {
        text: "Uno. Due.",
        translation: "One. Two.",
        index: 0,
        sentences: [
            { text: "Uno.", translation: "One.", index: 0 },
            { text: "Due.", translation: "Two.", index: 1 },
        ],
    },
    {
        text: "Tre.",
        translation: "Three.",
        index: 1,
        sentences: [{ text: "Tre.", translation: "Three.", index: 0 }],
    },
];

describe("reading playback", () => {
    it("keeps target and translation adjacent in both reading modes", () => {
        expect(sentencePlaybackSegments(paragraphs, true)).toEqual([
            { id: "p-0-s-0", text: "Uno." },
            { id: "p-0-s-0-translation", text: "One.", language: "English" },
            { id: "p-0-s-1", text: "Due." },
            { id: "p-0-s-1-translation", text: "Two.", language: "English" },
            { id: "p-1-s-0", text: "Tre." },
            { id: "p-1-s-0-translation", text: "Three.", language: "English" },
        ]);
        expect(paragraphPlaybackSegments(paragraphs, true)).toEqual([
            { id: "p-0-paragraph", text: "Uno. Due." },
            { id: "p-0-paragraph-translation", text: "One. Two.", language: "English" },
            { id: "p-1-paragraph", text: "Tre." },
            { id: "p-1-paragraph-translation", text: "Three.", language: "English" },
        ]);
    });

    it("maps a spoken segment back to one visible reading position", () => {
        expect(playbackPosition("p-2-s-4")).toEqual({ paragraphIndex: 2, sentenceIndex: 4 });
        expect(playbackPosition("p-2-s-4-translation")).toEqual({ paragraphIndex: 2, sentenceIndex: 4 });
        expect(playbackPosition("p-2-paragraph-translation")).toEqual({ paragraphIndex: 2, sentenceIndex: 0 });
    });
});
