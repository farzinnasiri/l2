"use client";

import { useState } from "react";
import { useAction, useMutation } from "convex/react";
import { Bookmark, CircleDashed, ImagePlus, Languages, Loader2, MessageCircle, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { SURFACE_CARD } from "@/constants/ui";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import type {
  SceneDescriptionReview,
  SceneDescriptionReviewCriterion,
  SceneDescriptionReviewTermCandidate,
} from "@/domains/scene-description/model";
import {
  getReviewScoreBand,
  normalizeReviewScore,
  ReviewScoreGauge,
} from "@/domains/coaching/ui/review-score-gauge";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { cn } from "@/lib/utils";

export function SceneDescriptionReviewCard({
  review,
  failed,
  retrying,
  settling,
  onRetryReview,
  onRetryScene,
  onNewScene,
  onBackToChat,
  onSpeak,
  onStopSpeak,
  currentTTSText,
  isTTSPlaying,
}: {
  review?: SceneDescriptionReview;
  failed: boolean;
  retrying: boolean;
  settling: boolean;
  onRetryReview: () => void;
  onRetryScene: () => void;
  onNewScene: () => void;
  onBackToChat: () => void;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
  currentTTSText: string | null;
  isTTSPlaying: boolean;
}) {
  const { learningProfileId } = useLanguage();
  const { playSound } = useSoundEffects();
  const getTermMeaning = useAction(api.platform.ai.interface.getTermMeaning);
  const addOrAppendMeaning = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const archiveTerm = useMutation(api.domains.vocabulary.interface.archive);
  const [translations, setTranslations] = useState<Set<string>>(new Set());
  const [savedTermIds, setSavedTermIds] = useState<Map<string, Id<"terms"> | "pending">>(new Map());
  const [savingTerm, setSavingTerm] = useState<string | null>(null);

  if (!review) {
    return (
      <div className={cn(SURFACE_CARD, "mx-auto w-full max-w-2xl rounded-[1.5rem] bg-card/85 p-5")}>
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            {failed ? <MessageCircle className="size-5" /> : settling ? <CircleDashed className="size-5" /> : <Loader2 className="size-5 animate-spin" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold">{failed ? "Your review needs another try" : settling ? "Session complete" : "Building your scene review"}</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {failed ? "Your session is safe. Try the review again." : settling ? "Take a moment with that last reply. Your review is on the way." : "Looking at what you noticed, connected, and expressed."}
            </p>
          </div>
          {failed && (
            <Button type="button" variant="outline" className="rounded-full" disabled={retrying} onClick={onRetryReview}>
              {retrying && <Loader2 className="size-4 animate-spin" />}
              Try again
            </Button>
          )}
        </div>
      </div>
    );
  }

  const score = normalizeReviewScore(review.score);
  const scoreBand = getReviewScoreBand(score);
  const toggleTranslation = (key: string) => {
    setTranslations((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const saveTerm = async (candidate: SceneDescriptionReviewTermCandidate) => {
    if (!learningProfileId) return;
    const termKey = candidate.term.toLocaleLowerCase();
    setSavedTermIds((current) => new Map(current).set(termKey, "pending"));
    setSavingTerm(termKey);
    playSound("interaction.confirm");
    toast.success("Term saved to library");
    try {
      const contextSentence = candidate.contextPhrase ?? candidate.term;
      const meaning = await getTermMeaning({ term: candidate.term, contextSentence });
      const result = await addOrAppendMeaning({
        learningProfileId,
        term: meaning.term,
        meaning: {
          translation: meaning.translation,
          grammaticalContext: meaning.grammaticalContext,
          contextPhrase: contextSentence,
          contextTranslation: meaning.contextTranslation,
        },
      });
      setSavedTermIds((current) => new Map(current).set(termKey, result.id));
    } catch (error) {
      console.error("Failed to save Scene Description review term:", error);
      setSavedTermIds((current) => {
        const next = new Map(current);
        next.delete(termKey);
        return next;
      });
      toast.error("The term could not be saved");
    } finally {
      setSavingTerm((current) => current === termKey ? null : current);
    }
  };

  const archiveSavedTerm = async (candidate: SceneDescriptionReviewTermCandidate) => {
    const termKey = candidate.term.toLocaleLowerCase();
    const termId = savedTermIds.get(termKey);
    if (!termId || termId === "pending") return;
    setSavingTerm(termKey);
    try {
      await archiveTerm({ id: termId });
      setSavedTermIds((current) => {
        const next = new Map(current);
        next.delete(termKey);
        return next;
      });
      playSound("interaction.confirm");
    } catch (error) {
      console.error("Failed to archive Scene Description review term:", error);
      toast.error("The term could not be archived");
    } finally {
      setSavingTerm(null);
    }
  };

  return (
    <div className={cn(SURFACE_CARD, "mx-auto w-full max-w-2xl overflow-hidden rounded-[1.5rem] bg-card/90")}>
      <div className="flex flex-col items-center gap-5 border-b border-border/55 p-5 sm:flex-row sm:gap-7 sm:p-7">
        <ReviewScoreGauge score={score} tone={scoreBand.tone} size="lg" />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Scene review</p>
          <h3 className="mt-1 text-2xl font-black tracking-tight">{scoreBand.title}</h3>
          <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{review.summary}</p>
          <InlineReviewActions
            text={review.summary}
            translation={review.summaryTranslation}
            translationOpen={translations.has("summary")}
            speaking={isTTSPlaying && currentTTSText === review.summary}
            onToggleTranslation={() => toggleTranslation("summary")}
            onSpeak={onSpeak}
            onStopSpeak={onStopSpeak}
          />
        </div>
      </div>

      <div className="divide-y divide-border/45">
        {review.criteria.map((criterion) => (
          <SceneCriterion
            key={criterion.id}
            criterion={criterion}
            translationOpen={translations.has(criterion.id)}
            speaking={isTTSPlaying && currentTTSText === criterion.rationale}
            onToggleTranslation={() => toggleTranslation(criterion.id)}
            onSpeak={onSpeak}
            onStopSpeak={onStopSpeak}
          />
        ))}

        <section className="px-5 py-5 sm:px-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary">Next</p>
          <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{review.nextStep}</p>
          <InlineReviewActions
            text={review.nextStep}
            translation={review.nextStepTranslation}
            translationOpen={translations.has("next")}
            speaking={isTTSPlaying && currentTTSText === review.nextStep}
            onToggleTranslation={() => toggleTranslation("next")}
            onSpeak={onSpeak}
            onStopSpeak={onStopSpeak}
          />
        </section>

        <section className="px-5 py-5 sm:px-6">
          <div className="flex items-center gap-3 text-primary">
            <Bookmark className="size-5" />
            <h4 className="text-[12px] font-black uppercase tracking-[0.18em]">From this conversation</h4>
          </div>
          <div className="mt-5 grid gap-4">
            {review.termCandidates.map((candidate) => {
              const termKey = candidate.term.toLocaleLowerCase();
              const saved = savedTermIds.has(termKey);
              const busy = savingTerm === termKey;
              return (
                <div key={termKey} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                  <div className="min-w-0">
                    <p className="text-[15px] font-black leading-5 tracking-tight">{candidate.term}</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">{candidate.meaning}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void (saved ? archiveSavedTerm(candidate) : saveTerm(candidate))}
                    aria-label={saved ? `Archive ${candidate.term}` : `Save ${candidate.term}`}
                    className={cn("grid size-10 place-items-center rounded-full transition-colors hover:bg-muted", saved ? "text-primary" : "text-muted-foreground", busy && "cursor-wait")}
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <Bookmark className={cn("size-4", saved && "fill-current")} />}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-2 p-5 sm:p-6">
          <Button type="button" className="w-full rounded-xl" onClick={onRetryScene} disabled={retrying}>
            {retrying ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
            Try this scene again
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={onNewScene}>
              <ImagePlus className="size-4" />
              New scene
            </Button>
            <Button type="button" variant="outline" className="rounded-xl" onClick={onBackToChat}>
              <MessageCircle className="size-4" />
              Back to chat
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function SceneCriterion({
  criterion,
  translationOpen,
  speaking,
  onToggleTranslation,
  onSpeak,
  onStopSpeak,
}: {
  criterion: SceneDescriptionReviewCriterion;
  translationOpen: boolean;
  speaking: boolean;
  onToggleTranslation: () => void;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
}) {
  const score = normalizeReviewScore(criterion.score);
  return (
    <section className="grid gap-4 px-5 py-5 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-center sm:px-6">
      <ReviewScoreGauge score={score} tone={getReviewScoreBand(score).tone} />
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary">{criterion.label}</p>
        <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{criterion.rationale}</p>
        <InlineReviewActions
          text={criterion.rationale}
          translation={criterion.rationaleTranslation}
          translationOpen={translationOpen}
          speaking={speaking}
          onToggleTranslation={onToggleTranslation}
          onSpeak={onSpeak}
          onStopSpeak={onStopSpeak}
        />
      </div>
    </section>
  );
}

function InlineReviewActions({
  text,
  translation,
  translationOpen,
  speaking,
  onToggleTranslation,
  onSpeak,
  onStopSpeak,
}: {
  text: string;
  translation: string;
  translationOpen: boolean;
  speaking: boolean;
  onToggleTranslation: () => void;
  onSpeak: (text: string) => void;
  onStopSpeak: () => void;
}) {
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        <button type="button" onClick={() => speaking ? onStopSpeak() : onSpeak(text)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
          {speaking ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          {speaking ? "Stop" : "Listen"}
        </button>
        <button type="button" onClick={onToggleTranslation} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
          <Languages className="size-4" />
          {translationOpen ? "Hide translation" : "Translate"}
        </button>
      </div>
      {translationOpen && (
        <div className="mt-2 rounded-xl bg-muted px-3 py-2.5 text-sm leading-relaxed text-foreground">
          {translation}
        </div>
      )}
    </div>
  );
}
