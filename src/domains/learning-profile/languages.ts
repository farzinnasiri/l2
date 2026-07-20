export const LANGUAGE_CODES = ["it", "de", "es", "fr"] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];
export const DEFAULT_LANGUAGE_CODE: LanguageCode = "it";

export function isLanguageCode(value: string): value is LanguageCode {
    return LANGUAGE_CODES.includes(value as LanguageCode);
}

export const LANGUAGES: Record<
    LanguageCode,
    { label: string; nativeLabel: string; flag: string; gradient: string; primaryColor: string; voiceColor: string }
> = {
    it: {
        label: "Italian",
        nativeLabel: "Italiano",
        flag: "🇮🇹",
        gradient: "from-red-50/80 via-white to-white dark:from-red-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-red-500 text-white hover:bg-red-600",
        voiceColor: "text-red-500"
    },
    de: {
        label: "German",
        nativeLabel: "Deutsch",
        flag: "🇩🇪",
        gradient: "from-amber-50/80 via-white to-white dark:from-amber-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-amber-500 text-white hover:bg-amber-600",
        voiceColor: "text-amber-500"
    },
    es: {
        label: "Spanish",
        nativeLabel: "Español",
        flag: "🇪🇸",
        gradient: "from-orange-50/80 via-white to-white dark:from-orange-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-orange-500 text-white hover:bg-orange-600",
        voiceColor: "text-orange-500"
    },
    fr: {
        label: "French",
        nativeLabel: "Français",
        flag: "🇫🇷",
        gradient: "from-blue-50/80 via-white to-white dark:from-blue-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-blue-500 text-white hover:bg-blue-600",
        voiceColor: "text-blue-500"
    },
};
