import { describe, expect, it } from "vitest";
import type { ReadingParagraph } from "./model";
import {
    readingLabPlaybackSegments,
    playbackNavigationPosition,
    playbackPosition,
    sentencePlaybackSegments,
} from "./playback";
import type { ReadingLabSession } from "./model";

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
    it("assigns the learning language to source audio and English to translations", () => {
        const session = {
            request: { language: "Italian" },
            paragraphs: [{
                index: 0,
                sentences: [{ index: 0, text: "Buongiorno.", translation: "Good morning." }],
            }],
        } as ReadingLabSession;

        expect(readingLabPlaybackSegments(session, true)).toEqual([
            { id: "reading-lab-p-0-s-0-source", text: "Buongiorno.", language: "Italian" },
            {
                id: "reading-lab-p-0-s-0-translation",
                text: "Good morning.",
                language: "English",
                sourceSegmentId: "reading-lab-p-0-s-0-source",
            },
        ]);
    });

    it("keeps target and translation adjacent in both reading modes", () => {
        expect(sentencePlaybackSegments(paragraphs, true)).toEqual([
            { id: "p-0-s-0", text: "Uno." },
            { id: "p-0-s-0-translation", text: "One.", language: "English", sourceSegmentId: "p-0-s-0" },
            { id: "p-0-s-1", text: "Due." },
            { id: "p-0-s-1-translation", text: "Two.", language: "English", sourceSegmentId: "p-0-s-1" },
            { id: "p-1-s-0", text: "Tre." },
            { id: "p-1-s-0-translation", text: "Three.", language: "English", sourceSegmentId: "p-1-s-0" },
        ]);
    });

    it("maps a spoken segment back to one visible reading position", () => {
        expect(playbackPosition("p-2-s-4")).toEqual({ paragraphIndex: 2, sentenceIndex: 4 });
        expect(playbackPosition("p-2-s-4-translation")).toEqual({ paragraphIndex: 2, sentenceIndex: 4 });
        expect(playbackPosition("unrelated-segment")).toBeNull();
    });

    it("navigates visible source sentences while translations stay adjacent", () => {
        const segments = sentencePlaybackSegments(paragraphs, true);

        expect(playbackNavigationPosition(segments, "p-0-s-0")).toMatchObject({
            currentPosition: 0,
            previousIndex: null,
            nextIndex: 2,
        });
        expect(playbackNavigationPosition(segments, "p-0-s-1")).toMatchObject({
            currentPosition: 1,
            previousIndex: 0,
            nextIndex: 4,
        });
        expect(playbackNavigationPosition(segments, null, 4)).toMatchObject({
            currentPosition: 2,
            previousIndex: 2,
            nextIndex: null,
        });
    });

});
