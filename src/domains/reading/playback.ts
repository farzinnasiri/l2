import type {
  ReadingLabSession,
  ReadingParagraph,
  ReadingPosition,
} from "./model";
import type { TTSSegment } from "@/platform/audio/tts-context";

export type ReadingLabPlaybackSegmentKind = "source" | "translation";

export function readingLabPlaybackSegmentId(
    paragraphIndex: number,
    sentenceIndex: number,
    kind: ReadingLabPlaybackSegmentKind,
) {
    return `reading-lab-p-${paragraphIndex}-s-${sentenceIndex}-${kind}`;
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
                sourceSegmentId: source.id,
            }];
        }),
    );
}

export function sentenceSegmentId(paragraphIndex: number, sentenceIndex: number) {
    return `p-${paragraphIndex}-s-${sentenceIndex}`;
}

export function playbackNavigationIndexes(segments: TTSSegment[]): number[] {
    return segments.flatMap((segment, index) =>
        segment.sourceSegmentId ? [] : [index],
    );
}

export function playbackNavigationPosition(
    segments: TTSSegment[],
    activeSourceSegmentId: string | null,
    fallbackIndex = 0,
) {
    const navigationIndexes = playbackNavigationIndexes(segments);
    if (navigationIndexes.length === 0) {
        return {
            navigationIndexes,
            currentIndex: 0,
            currentPosition: 0,
            previousIndex: null,
            nextIndex: null,
        };
    }

    const activeIndex = activeSourceSegmentId === null
        ? -1
        : segments.findIndex((segment) => segment.id === activeSourceSegmentId);
    const currentIndex = activeIndex >= 0
        ? activeIndex
        : Math.min(Math.max(fallbackIndex, 0), segments.length - 1);
    const sourcePosition = navigationIndexes.findLastIndex((index) => index <= currentIndex);
    const currentPosition = sourcePosition >= 0 ? sourcePosition : 0;

    return {
        navigationIndexes,
        currentIndex,
        currentPosition,
        previousIndex: currentPosition > 0 ? navigationIndexes[currentPosition - 1] : null,
        nextIndex: currentPosition < navigationIndexes.length - 1
            ? navigationIndexes[currentPosition + 1]
            : null,
    };
}

export function playbackPosition(segmentId: string): ReadingPosition | null {
    const match = /^p-(\d+)-s-(\d+)(?:-translation)?$/.exec(segmentId);
    return match
        ? { paragraphIndex: Number(match[1]), sentenceIndex: Number(match[2]) }
        : null;
}

export function sentencePlaybackSegments(
    paragraphs: ReadingParagraph[],
    includeTranslation: boolean,
): TTSSegment[] {
    const segments: TTSSegment[] = [];
    for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
        const paragraph = paragraphs[paragraphIndex];
        for (let sentenceIndex = 0; sentenceIndex < paragraph.sentences.length; sentenceIndex += 1) {
            const sentence = paragraph.sentences[sentenceIndex];
            const id = sentenceSegmentId(paragraphIndex, sentenceIndex);
            segments.push({ id, text: sentence.text });
            if (includeTranslation) {
                segments.push({
                    id: `${id}-translation`,
                    text: sentence.translation,
                    language: "English",
                    sourceSegmentId: id,
                });
            }
        }
    }
    return segments;
}
