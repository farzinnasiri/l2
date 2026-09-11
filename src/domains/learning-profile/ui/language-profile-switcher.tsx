"use client";

import { useRef, useState } from "react";
import { Check, X } from "lucide-react";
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
import { TriggerMorphDialog } from "@/components/ui/trigger-morph-dialog";
import { DialogTitle } from "@/components/ui/dialog";

export function LanguageProfileSwitcher({ className, morphFromTrigger, showLabel = false }: { className?: string; morphFromTrigger?: boolean; showLabel?: boolean }) {
  const router = useRouter();
  const { language, profiles, loading, setLanguage } = useLanguage();
  const [morphOpen, setMorphOpen] = useState(false);
  const morphTrigger = useRef<HTMLButtonElement>(null);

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

  const trigger = (
    <Button
      ref={morphFromTrigger ? morphTrigger : undefined}
      type="button"
      variant="ghost"
      size={showLabel ? "default" : "icon"}
      disabled={loading}
      className={cn("rounded-full text-xl", className)}
      aria-label={`Switch language. Current language: ${LANGUAGES[language].label}`}
    >
      <span aria-hidden>{LANGUAGES[language].flag}</span>
      {showLabel && <span className="truncate text-xs font-semibold">{LANGUAGES[language].label}</span>}
    </Button>
  );

  if (morphFromTrigger) {
    return (
      <TriggerMorphDialog
        open={morphOpen}
        onOpenChange={setMorphOpen}
        anchor={morphTrigger}
        trigger={trigger}
        align="start"
        className="p-2 sm:w-[min(22rem,calc(100vw-2rem))]"
      >
        <div className="flex items-center justify-between px-2 py-2">
          <DialogTitle className="text-sm font-semibold">Learning profiles</DialogTitle>
          <Button type="button" variant="ghost" size="icon" className="size-8 rounded-full" onClick={() => setMorphOpen(false)}>
            <X className="size-4" />
            <span className="sr-only">Close learning profiles</span>
          </Button>
        </div>
        <div className="border-t border-border/60 pt-1">
          {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => {
            const profile = profiles.find((item) => item.learningLanguage === code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setMorphOpen(false);
                  void selectLanguage(code);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
              >
                <span className="text-base" aria-hidden>{LANGUAGES[code].flag}</span>
                <span className="flex-1 text-left">{LANGUAGES[code].label}</span>
                {code === language
                  ? <Check className="size-4 text-primary" />
                  : profile?.setupStatus !== "completed"
                    ? <span className="text-xs text-muted-foreground">Set up</span>
                    : null}
              </button>
            );
          })}
        </div>
      </TriggerMorphDialog>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent morphFromTrigger={morphFromTrigger} align="end" className={cn("w-52")}>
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
