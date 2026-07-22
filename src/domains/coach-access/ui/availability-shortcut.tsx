"use client";

import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { coachAvailabilityHint } from "@/domains/coach-access/availability-presentation";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";

export function AvailabilityShortcut({ onNavigate }: { onNavigate?: () => void }) {
  const { availability } = useCoachAccess();
  const [open, setOpen] = useState(false);
  const revealOnClick = useRef(false);
  const availableNow = availability?.accessMode === "available"
    || availability?.accessMode === "unrestricted";
  const hint = coachAvailabilityHint(availability);

  const prepareTouch = (event: PointerEvent<HTMLAnchorElement>) => {
    revealOnClick.current = event.pointerType === "touch" && !open;
  };

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (revealOnClick.current) {
      revealOnClick.current = false;
      event.preventDefault();
      setOpen(true);
      return;
    }
    onNavigate?.();
  };

  return (
    <TooltipProvider delayDuration={450}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <Button asChild variant="ghost" size="icon" className="relative size-10 rounded-full sm:size-12">
            <Link
              href="/onboarding?edit=coachSchedule"
              aria-label={`Coach availability settings. ${hint}`}
              onPointerDown={prepareTouch}
              onClick={handleClick}
            >
              <CalendarClock className="size-5" />
              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-1.5 top-1.5 size-2 rounded-full ring-2 ring-background sm:right-2 sm:top-2",
                  availableNow ? "bg-success" : "bg-muted-foreground/45",
                )}
              />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end" sideOffset={8}>
          {hint}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
