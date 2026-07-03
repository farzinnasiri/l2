export type LanguageCode = "it" | "de" | "es";

export const LANGUAGES: Record<
    LanguageCode,
    { label: string; flag: string; gradient: string; primaryColor: string; voiceColor: string }
> = {
    it: {
        label: "Italian",
        flag: "🇮🇹",
        gradient: "from-red-50/80 via-white to-white dark:from-red-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-red-500 text-white hover:bg-red-600",
        voiceColor: "text-red-500"
    },
    de: {
        label: "German",
        flag: "🇩🇪",
        gradient: "from-amber-50/80 via-white to-white dark:from-amber-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-amber-500 text-white hover:bg-amber-600",
        voiceColor: "text-amber-500"
    },
    es: {
        label: "Spanish",
        flag: "🇪🇸",
        gradient: "from-orange-50/80 via-white to-white dark:from-orange-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-orange-500 text-white hover:bg-orange-600",
        voiceColor: "text-orange-500"
    },
};
