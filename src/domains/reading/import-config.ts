export const READING_IMPORT_LIMITS = {
    maxImages: 5,
    maxPdfPages: 20,
    maxTextCharacters: 50_000,
    maxRequestBytes: 20 * 1024 * 1024,
    maxImageBytes: 5 * 1024 * 1024,
    maxPdfBytes: 15 * 1024 * 1024,
} as const;
