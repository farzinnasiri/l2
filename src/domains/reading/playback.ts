import type {
  ReadingLabSession,
  ReadingParagraph,
  ReadingPlaybackSegment,
  ReadingPosition,
} from "./model";
import type { TTSSegment } from "@/platform/audio/tts-context";

export type ReadingLabPlaybackSegmentKind = "source" | "translation";

export type ReadingLabPlaybackSegmentId = {
    paragraphIndex: number;
    sentenceIndex: number;
    kind: ReadingLabPlaybackSegmentKind;
};

export function readingLabPlaybackSegmentId(
    paragraphIndex: number,
    sentenceIndex: number,
    kind: ReadingLabPlaybackSegmentKind,
) {
    return `reading-lab-p-${paragraphIndex}-s-${sentenceIndex}-${kind}`;
}

export function parseReadingLabPlaybackSegmentId(segmentId: string): ReadingLabPlaybackSegmentId | null {
    const match = /^reading-lab-p-(\d+)-s-(\d+)-(source|translation)$/.exec(segmentId);
    if (!match) return null;
    return {
        paragraphIndex: Number(match[1]),
        sentenceIndex: Number(match[2]),
        kind: match[3] as ReadingLabPlaybackSegmentKind,
    };
}

export function readingLabPlaybackSegments(
    session: ReadingLabSession,
    includeTranslations: boolean,
): TTSSegment[] {
    return (session.paragraphs ?? []).flatMap((paragraph) =>
        paragraph.sentences.flatMap((sentence) => {
            const source = {
                id: readingLabPlaybackSegmentId(paragraph.index, sentence.index, "source"),
                text: sentence.text,
                language: session.request.language,
            };
            if (!includeTranslations) return [source];
            return [source, {
                id: readingLabPlaybackSegmentId(paragraph.index, sentence.index, "translation"),
                text: sentence.translation,
                language: "English",
            }];
        }),
    );
}

export function sentenceSegmentId(paragraphIndex: number, sentenceIndex: number) {
    return `p-${paragraphIndex}-s-${sentenceIndex}`;
}

export function playbackPosition(segmentId: string): ReadingPosition | null {
    const match = /^p-(\d+)-s-(\d+)(?:-translation)?$/.exec(segmentId);
    if (match) return { paragraphIndex: Number(match[1]), sentenceIndex: Number(match[2]) };
    const paragraphMatch = /^p-(\d+)-paragraph(?:-translation)?$/.exec(segmentId);
    if (!paragraphMatch) return null;
    return { paragraphIndex: Number(paragraphMatch[1]), sentenceIndex: 0 };
}

export function paragraphPlaybackSegments(
    paragraphs: ReadingParagraph[],
    includeTranslation: boolean,
): ReadingPlaybackSegment[] {
    return paragraphs.flatMap((paragraph, paragraphIndex) => {
        const id = `p-${paragraphIndex}-paragraph`;
        const segments: ReadingPlaybackSegment[] = [{ id, text: paragraph.text }];
        if (includeTranslation) {
            segments.push({ id: `${id}-translation`, text: paragraph.translation, language: "English" });
        }
        return segments;
    });
}

export function sentencePlaybackSegments(
    paragraphs: ReadingParagraph[],
    includeTranslation: boolean,
): ReadingPlaybackSegment[] {
    const segments: ReadingPlaybackSegment[] = [];
    for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
        const paragraph = paragraphs[paragraphIndex];
        for (let sentenceIndex = 0; sentenceIndex < paragraph.sentences.length; sentenceIndex += 1) {
            const sentence = paragraph.sentences[sentenceIndex];
            const id = sentenceSegmentId(paragraphIndex, sentenceIndex);
            segments.push({ id, text: sentence.text });
            if (includeTranslation) {
                segments.push({ id: `${id}-translation`, text: sentence.translation, language: "English" });
            }
        }
    }
    return segments;
}
