import type {
  ReadingParagraph,
  ReadingPlaybackSegment,
  ReadingPosition,
} from "./model";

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
