export const LANGUAGE_CODES = ["it", "de", "es", "fr"] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];
export const DEFAULT_LANGUAGE_CODE: LanguageCode = "it";

export function isLanguageCode(value: string): value is LanguageCode {
    return LANGUAGE_CODES.includes(value as LanguageCode);
}

export const LANGUAGES: Record<
    LanguageCode,
    { label: string; nativeLabel: string; flag: string }
> = {
    it: {
        label: "Italian",
        nativeLabel: "Italiano",
        flag: "🇮🇹",
    },
    de: {
        label: "German",
        nativeLabel: "Deutsch",
        flag: "🇩🇪",
    },
    es: {
        label: "Spanish",
        nativeLabel: "Español",
        flag: "🇪🇸",
    },
    fr: {
        label: "French",
        nativeLabel: "Français",
        flag: "🇫🇷",
    },
};
