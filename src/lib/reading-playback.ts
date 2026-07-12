import type { ContentParagraph } from "@/types/content";
import type { TTSSegment } from "@/components/tts-context";

export function sentenceSegmentId(paragraphIndex: number, sentenceIndex: number) {
    return `p-${paragraphIndex}-s-${sentenceIndex}`;
}

export function playbackPosition(segmentId: string): { paragraphIndex: number; sentenceIndex: number } | null {
    const match = /^p-(\d+)-s-(\d+)(?:-translation)?$/.exec(segmentId);
    if (match) return { paragraphIndex: Number(match[1]), sentenceIndex: Number(match[2]) };
    const paragraphMatch = /^p-(\d+)-paragraph(?:-translation)?$/.exec(segmentId);
    if (!paragraphMatch) return null;
    return { paragraphIndex: Number(paragraphMatch[1]), sentenceIndex: 0 };
}

export function paragraphPlaybackSegments(
    paragraphs: ContentParagraph[],
    includeTranslation: boolean,
): TTSSegment[] {
    return paragraphs.flatMap((paragraph, paragraphIndex) => {
        const id = `p-${paragraphIndex}-paragraph`;
        const segments: TTSSegment[] = [{ id, text: paragraph.text }];
        if (includeTranslation) {
            segments.push({ id: `${id}-translation`, text: paragraph.translation, language: "English" });
        }
        return segments;
    });
}

export function readingPlaybackSegments(
    paragraphs: ContentParagraph[],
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
                segments.push({ id: `${id}-translation`, text: sentence.translation, language: "English" });
            }
        }
    }
    return segments;
}
