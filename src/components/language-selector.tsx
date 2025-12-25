"use client";

import { useLanguage, LANGUAGES, LanguageCode } from "@/components/language-context";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export function LanguageSelector() {
    const { language, setLanguage } = useLanguage();

    return (
        <Select value={language} onValueChange={(v) => setLanguage(v as LanguageCode)}>
            <SelectTrigger className="w-[140px] bg-background">
                <SelectValue>
                    <span className="mr-2">{LANGUAGES[language].flag}</span>
                    {LANGUAGES[language].label}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => (
                    <SelectItem key={code} value={code}>
                        <span className="mr-2">{LANGUAGES[code].flag}</span>
                        {LANGUAGES[code].label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
