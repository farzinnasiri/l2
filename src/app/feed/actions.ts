"use server";

import { generateContentStreaming } from "@/lib/content-service";
import { ContentItem, ContentItemInput } from "@/types/content";
import { UserProfile } from "@/types/user";

export type GenerateFeedContentResult = {
    success: boolean;
    totalGenerated: number;
    items: ContentItemInput[];
    generatedForDate?: string;
    error?: string;
};

export async function generateFeedContentAction(
    uid: string,
    profile: UserProfile,
    collectionName: string,
    forceGenerate: boolean,
): Promise<GenerateFeedContentResult> {
    const items: ContentItemInput[] = [];
    let generatedForDate: string | undefined;

    const result = await generateContentStreaming(
        uid,
        profile,
        () => { },
        collectionName,
        forceGenerate,
        async (input) => {
            items.push(input);
            generatedForDate = input.generatedForDate;
            return {
                id: `generated-${items.length}`,
                uid,
                createdAt: Date.now(),
                wordCount: 0,
                estimatedReadTime: 0,
                status: "unread",
                readProgress: 0,
                currentSentenceIndex: 0,
                isBookmarked: false,
                isDeleted: false,
                lastReadAt: null,
                completedAt: null,
                ...input,
            } satisfies ContentItem;
        },
    );

    return {
        ...result,
        items,
        generatedForDate,
    };
}
