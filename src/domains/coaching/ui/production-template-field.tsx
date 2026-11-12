"use client";

import { useEffect, useId, useState, type RefObject } from "react";
import { Check, Lightbulb } from "lucide-react";
import {
  productionTemplateSlotValue,
  type ProductionDraftTemplate,
} from "@/domains/coaching/production-assistance";

export function ProductionTemplateField({
  template,
  draft,
  inputRef,
  disabled,
  onSlotChange,
  onTakeOver,
  onComplete,
  onHintsShown,
  onSend,
}: {
  template: ProductionDraftTemplate;
  draft: string;
  inputRef: RefObject<HTMLInputElement | null>;
  disabled: boolean;
  onSlotChange: (value: string) => void;
  onTakeOver: () => void;
  onComplete: () => void;
  onHintsShown: () => void;
  onSend: () => void;
}) {
  const slotValue = productionTemplateSlotValue(template, draft);
  const [hintsVisible, setHintsVisible] = useState(false);
  const descriptionId = useId();
  const hasLearnerInput = /[\p{L}\p{N}]/u.test(slotValue);

  useEffect(() => {
    setHintsVisible(false);
  }, [template.fixedDraft, template.prompt]);

  const revealHints = () => {
    setHintsVisible(true);
    onHintsShown();
  };

  return (
    <div className="relative min-w-0 flex-1 px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-[16px] leading-6">
        <button
          type="button"
          onClick={onTakeOver}
          disabled={disabled}
          className="max-w-full whitespace-pre-wrap rounded-md text-left text-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/35 disabled:pointer-events-none"
          aria-label="Edit the whole sentence"
          title="Edit the whole sentence"
        >
          {template.fixedDraft}
        </button>

        <div className="relative flex h-10 min-w-[11rem] flex-[1_1_13rem] items-center gap-1 rounded-xl border border-primary/25 bg-primary-soft/35 px-2 shadow-[0_0_0_3px_rgba(0,143,82,0.04)] transition-[background-color,border-color,box-shadow] focus-within:border-primary/50 focus-within:bg-primary-soft/55 focus-within:shadow-[0_0_0_3px_rgba(0,143,82,0.09)] sm:max-w-[30rem]">
          <input
            ref={inputRef}
            type="text"
            value={slotValue}
            disabled={disabled}
            placeholder={template.prompt}
            aria-label={template.prompt}
            aria-describedby={descriptionId}
            autoComplete="off"
            onChange={(event) => onSlotChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                onTakeOver();
                return;
              }
              if (event.key === "Backspace"
                && !slotValue
                && event.currentTarget.selectionStart === 0
                && event.currentTarget.selectionEnd === 0) {
                event.preventDefault();
                onTakeOver();
                return;
              }
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onSend();
              }
            }}
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-[16px] text-foreground outline-none placeholder:text-primary/65 disabled:cursor-not-allowed disabled:opacity-50"
          />

          {template.hints.length > 0 && (
            <button
              type="button"
              onClick={() => hintsVisible ? setHintsVisible(false) : revealHints()}
              disabled={disabled}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-background/80 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/35 disabled:pointer-events-none disabled:opacity-50"
              aria-label={hintsVisible ? "Hide a few words" : "Show a few words"}
              aria-expanded={hintsVisible}
              title={hintsVisible ? "Hide a few words" : "Show a few words"}
            >
              <Lightbulb aria-hidden="true" className="size-3.5" />
            </button>
          )}

          {hasLearnerInput && (
            <button
              type="button"
              onClick={onComplete}
              disabled={disabled}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none transition-[opacity,transform] active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-primary/35 disabled:pointer-events-none disabled:opacity-20"
              aria-label="Finish this part"
              title="Finish this part"
            >
              <Check aria-hidden="true" className="size-3.5" />
            </button>
          )}

          {hintsVisible && (
            <div
              className="absolute bottom-[calc(100%+0.5rem)] left-0 z-20 w-max max-w-[calc(100vw-2rem)] rounded-xl border border-primary/20 bg-background px-3 py-2 shadow-lg sm:max-w-sm"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground">Try</span>
                {template.hints.map((hint) => (
                  <span key={hint} className="pointer-events-none select-none text-xs font-medium text-primary">
                    {hint}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <span id={descriptionId} className="sr-only">
        {template.instruction}
      </span>
    </div>
  );
}
