"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LANGUAGES, type LanguageCode, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from "@/domains/learning-profile/onboarding-flow";

export function LanguageProfileSwitcher({ className }: { className?: string }) {
  const router = useRouter();
  const { language, profiles, loading, setLanguage } = useLanguage();

  const selectLanguage = async (nextLanguage: LanguageCode) => {
    try {
      const previousLanguage = language;
      rememberLanguageSetupReturn(previousLanguage);
      const profile = await setLanguage(nextLanguage);
      if (profile?.setupStatus !== "completed") {
        router.push(`/onboarding?returnTo=${previousLanguage}`);
      } else {
        clearLanguageSetupReturn();
      }
    } catch (error) {
      clearLanguageSetupReturn();
      console.error("Could not switch language profile", error);
      toast.error("Could not switch language");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={loading}
          className={cn("rounded-full text-xl", className)}
          aria-label={`Switch language. Current language: ${LANGUAGES[language].label}`}
        >
          <span aria-hidden>{LANGUAGES[language].flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Learning profiles</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => {
          const profile = profiles.find((item) => item.learningLanguage === code);
          return (
            <DropdownMenuItem key={code} onSelect={() => void selectLanguage(code)}>
              <span className="text-base" aria-hidden>{LANGUAGES[code].flag}</span>
              <span className="flex-1">{LANGUAGES[code].label}</span>
              {code === language
                ? <Check className="size-4 text-primary" />
                : profile?.setupStatus !== "completed"
                  ? <span className="text-xs text-muted-foreground">Set up</span>
                  : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
