import { useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { interestById } from "@/domains/learning-profile/interests";
import type { LearningProfile } from "@/domains/learning-profile/model";

const categories = [
  {
    id: "people",
    label: "People",
    ideas: [
      "Join a dinner conversation",
      "Make friends who speak the language",
      "Tell a story without losing everyone",
      "Keep up with jokes",
      "Feel at home with my partner's family",
    ],
  },
  {
    id: "dating",
    label: "Dating",
    ideas: [
      "Flirt without freezing",
      "Enjoy a first date",
      "Message someone I like",
      "Say what I feel",
      "Sound like myself with someone new",
    ],
  },
  {
    id: "work",
    label: "Work",
    ideas: [
      "Speak up in meetings",
      "Handle a job interview",
      "Explain my work to a client",
      "Disagree without sounding rude",
      "Chat with colleagues over lunch",
    ],
  },
  {
    id: "life",
    label: "Everyday life",
    ideas: [
      "Handle an appointment on my own",
      "Explain a problem over the phone",
      "Get through paperwork without help",
      "Find a place to live",
      "Get to know my neighbors",
    ],
  },
  {
    id: "travel",
    label: "Travel",
    ideas: [
      "Travel without someone translating",
      "Ask locals about their city",
      "Handle a change of plans",
      "Take a cooking class abroad",
      "Make friends on a trip",
    ],
  },
  {
    id: "culture",
    label: "Culture",
    ideas: [
      "Watch a film and talk about it",
      "Read a book I care about",
      "Follow a podcast on my favorite topic",
      "Discuss ideas without oversimplifying",
      "Understand the songs I love",
    ],
  },
] as const;

const contextSeeds: Record<string, string> = {
  friendships: "Make friends who speak the language",
  closeness: "Say what I feel",
  work: "Speak up in meetings",
  independence: "Handle an appointment on my own",
  heritage: "Hear family stories in their own words",
  culture: "Discuss ideas without oversimplifying",
};

const MAX_CUSTOM_GOALS = 5;

export function PlanningIdeas({
  profile,
  disabled,
  onSelect,
  selectedIdeas,
  customGoals,
  onAddCustomGoal,
  onRemoveCustomGoal,
}: {
  profile: LearningProfile | null;
  disabled: boolean;
  onSelect: (idea: string) => void;
  selectedIdeas: string[];
  customGoals: string[];
  onAddCustomGoal: (goal: string) => void;
  onRemoveCustomGoal: (goal: string) => void;
}) {
  const [selected, setSelected] = useState("seeds");
  const [customDraft, setCustomDraft] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const seeds = [
    ...(profile?.desiredLanguageSelf.contexts ?? []).map(
      (id) => contextSeeds[id],
    ),
    ...(profile?.interests ?? [])
      .slice(0, 2)
      .map((id) => `Talk about ${interestById(id)?.label ?? id}`),
    "Try something completely different",
    "Help me find a direction",
  ].filter(Boolean);
  const tabs = [{ id: "seeds", label: "For you" }, ...categories];

  function addCustomGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const goal = customDraft.trim().replace(/\s+/g, " ");
    if (!goal || customGoals.length >= MAX_CUSTOM_GOALS) return;
    const normalizedGoal = goal.toLocaleLowerCase();
    if (
      [...selectedIdeas, ...customGoals].some(
        (existing) => existing.toLocaleLowerCase() === normalizedGoal,
      )
    ) {
      setCustomError("That goal is already included.");
      return;
    }
    onAddCustomGoal(goal);
    setCustomDraft("");
    setCustomError(null);
  }

  return (
    <section
      aria-label="Choose or add planning goals"
      className="min-w-0 space-y-4"
    >
      <Tabs
        value={selected}
        onValueChange={setSelected}
        className="min-w-0 gap-3"
      >
        <div className="min-w-0 overflow-x-auto pb-1">
          <TabsList
            aria-label="Idea categories"
            className="w-max justify-start gap-1 bg-transparent p-0"
          >
            {tabs.map(({ id, label }) => (
              <TabsTrigger
                key={id}
                value={id}
                disabled={disabled}
                className="flex-none px-2 text-xs font-normal data-[state=active]:bg-background data-[state=active]:font-medium data-[state=active]:shadow-none data-[state=active]:underline data-[state=active]:underline-offset-8"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {tabs.map(({ id }) => {
          const ideas =
            id === "seeds"
              ? seeds
              : (categories.find((category) => category.id === id)?.ideas ??
                []);
          return (
            <TabsContent key={id} value={id}>
              <div className="flex flex-col">
                {ideas.map((idea) => {
                  const isSelected = selectedIdeas.includes(idea);
                  return (
                    <label
                      key={idea}
                      className={cn(
                        "flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm font-normal leading-5 transition-colors hover:bg-foreground/5",
                        isSelected && "bg-foreground/5",
                        disabled && "pointer-events-none opacity-50",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={disabled}
                        onChange={() => onSelect(idea)}
                        className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                      <span>{idea}</span>
                    </label>
                  );
                })}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
      <div className="space-y-3 border-t border-border/60 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h4 className="text-sm font-medium">Add your own goals</h4>
            <p
              id="custom-goal-help"
              className="mt-0.5 text-xs text-muted-foreground"
            >
              Add anything the suggestions missed.
            </p>
          </div>
          <span
            className="shrink-0 text-xs tabular-nums text-muted-foreground"
            aria-live="polite"
          >
            {customGoals.length} of {MAX_CUSTOM_GOALS}
          </span>
        </div>
        <form onSubmit={addCustomGoal} className="flex items-center gap-2">
          <Input
            value={customDraft}
            maxLength={160}
            disabled={disabled || customGoals.length >= MAX_CUSTOM_GOALS}
            aria-label="Your own goal"
            aria-describedby="custom-goal-help"
            placeholder={
              customGoals.length >= MAX_CUSTOM_GOALS
                ? "You’ve added five goals"
                : "Something else you want to make possible"
            }
            onChange={(event) => {
              setCustomDraft(event.target.value);
              if (customError) setCustomError(null);
            }}
            className="h-10 min-w-0"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="h-10 shrink-0"
            disabled={
              disabled ||
              customGoals.length >= MAX_CUSTOM_GOALS ||
              !customDraft.trim()
            }
          >
            <Plus className="size-4" />
            Add
          </Button>
        </form>
        {customError && (
          <p role="alert" className="text-xs text-destructive">
            {customError}
          </p>
        )}
        <AnimatePresence initial={false}>
          {customGoals.length > 0 && (
            <motion.ul
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.16 }}
              className="space-y-1"
              aria-label="Your added goals"
            >
              {customGoals.map((goal) => (
                <motion.li
                  layout={!reduceMotion}
                  key={goal}
                  initial={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.16 }}
                  className="flex min-h-10 items-center gap-3 rounded-md bg-foreground/5 px-2 py-2 text-sm"
                >
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 leading-5">{goal}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 text-muted-foreground"
                    disabled={disabled}
                    aria-label={`Remove ${goal}`}
                    onClick={() => onRemoveCustomGoal(goal)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
