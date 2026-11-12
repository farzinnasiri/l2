"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { PhrasePack } from "@/domains/vocabulary/phrase-pack";

export function PhrasePackCard({ pack, messageId }: { pack: PhrasePack; messageId: Id<"chatMessages"> }) {
  const savedTerms = useQuery(api.domains.coaching.interface.phrasePackSaveState, { messageId });
  const save = useMutation(api.domains.coaching.interface.savePhrasePack);
  const [saving, setSaving] = useState(false);
  const kept = new Set(savedTerms ?? []);
  const saveTerms = async (terms?: string[]) => {
    setSaving(true);
    try {
      await save({ messageId, terms });
    } catch {
      toast.error("Couldn’t save these phrases. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {pack.label}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 rounded-full"
          disabled={saving || savedTerms === undefined || kept.size === pack.phrases.length}
          onClick={() => void saveTerms()}
        >
          {saving ? "Saving…" : kept.size === pack.phrases.length ? "Saved" : "Save all"}
        </Button>
      </div>
      <ul className="space-y-2">
        {pack.phrases.map((item) => {
          const saved = kept.has(item.term);
          return (
            <li key={item.term} className="flex items-start justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2">
              <span className="min-w-0">
                <strong className="block text-[15px] leading-tight">{item.term}</strong>
                <span className="block text-xs text-muted-foreground">
                  {(item.meanings?.length ? item.meanings : [{ translation: item.translation }])
                    .map((meaning) => meaning.translation)
                    .join(" · ")}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void saveTerms([item.term])}
                disabled={saving || saved || savedTerms === undefined}
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary"
                aria-label={saved ? `Saved ${item.term}` : `Save ${item.term}`}
              >
                <Bookmark className={`size-4 ${saved ? "fill-primary text-primary" : ""}`} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
