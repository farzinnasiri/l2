"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowUpRight, MapPin, MessagesSquare, ShoppingBasket } from "lucide-react";

const HOME_ICONS = [MapPin, ShoppingBasket, MessagesSquare];
const HOME_TONES = [
  "border-sky-200/80 bg-sky-50/90 text-sky-950 hover:border-sky-300 hover:bg-sky-100/90 dark:border-sky-800/70 dark:bg-sky-950/45 dark:text-sky-100 dark:hover:bg-sky-900/55 [&_[data-suggestion-icon]]:bg-sky-100 [&_[data-suggestion-icon]]:text-sky-700 dark:[&_[data-suggestion-icon]]:bg-sky-900/70 dark:[&_[data-suggestion-icon]]:text-sky-200",
  "border-amber-200/80 bg-amber-50/90 text-amber-950 hover:border-amber-300 hover:bg-amber-100/90 dark:border-amber-800/70 dark:bg-amber-950/45 dark:text-amber-100 dark:hover:bg-amber-900/55 [&_[data-suggestion-icon]]:bg-amber-100 [&_[data-suggestion-icon]]:text-amber-700 dark:[&_[data-suggestion-icon]]:bg-amber-900/70 dark:[&_[data-suggestion-icon]]:text-amber-200",
  "border-violet-200/80 bg-violet-50/90 text-violet-950 hover:border-violet-300 hover:bg-violet-100/90 dark:border-violet-800/70 dark:bg-violet-950/45 dark:text-violet-100 dark:hover:bg-violet-900/55 [&_[data-suggestion-icon]]:bg-violet-100 [&_[data-suggestion-icon]]:text-violet-700 dark:[&_[data-suggestion-icon]]:bg-violet-900/70 dark:[&_[data-suggestion-icon]]:text-violet-200",
];

export function ChatSuggestions({ suggestions, home = false, disabled, onSelect }: {
  suggestions: readonly string[];
  home?: boolean;
  disabled: boolean;
  onSelect: (message: string, index: number) => void;
}) {
  if (!suggestions.length) return null;
  return (
    <div className={cn("min-w-0", home ? "mb-4" : "mb-3")}>
      <div
        role="group"
        aria-label={home ? "Ideas to start a conversation. Select to send." : "Suggested replies. Select to send."}
        className={cn("flex gap-2 overflow-x-auto px-1 py-1", home ? "sm:grid sm:grid-cols-3 sm:gap-3" : "sm:flex-wrap")}
      >
        {suggestions.map((suggestion, index) => {
          const Icon = home ? HOME_ICONS[index] ?? MessagesSquare : ArrowUpRight;
          return (
          <Button
            key={suggestion}
            type="button"
            variant="outline"
            disabled={disabled}
            title={`Send: ${suggestion}`}
            onClick={() => onSelect(suggestion, index)}
            className={cn(
              "group h-auto min-h-11 shrink-0 justify-start gap-2.5 rounded-2xl border-border/50 bg-card/60 px-3 py-3 text-left text-xs font-medium leading-relaxed text-foreground/80 shadow-none hover:border-primary/25 hover:bg-primary/5 hover:text-foreground",
              home ? "w-[220px] whitespace-normal sm:w-auto" : "max-w-[280px] whitespace-normal",
              home && HOME_TONES[index],
            )}
          >
            <span data-suggestion-icon className={cn("grid shrink-0 place-items-center text-muted-foreground transition-colors group-hover:text-primary", home && "size-8 rounded-xl")}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span>{suggestion}</span>
          </Button>
          );
        })}
      </div>
    </div>
  );
}
