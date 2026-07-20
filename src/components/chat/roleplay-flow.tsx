"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  Check,
  ClipboardList,
  Coffee,
  Dices,
  Heart,
  HeartHandshake,
  Home,
  Loader2,
  Plane,
  Settings2,
  Shuffle,
  Stethoscope,
  Store,
  Type,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAction, useMutation } from "convex/react";
import { Button } from "@/components/ui/button";
import { CONTROL_PILL, SURFACE_CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import type { RoleplayCastMode, RoleplayDifficulty, RoleplayLearningFocus, RoleplayPressure } from "@/types/roleplay";
import type { RoleplayActivityLaunch } from "@/domains/learning-plan/model";
import { customLearningTarget, DEFAULT_LEARNING_TARGET, LEARNING_TARGET_CATEGORIES } from "@/lib/learning-targets/catalog";
import type { LearningTarget } from "@/lib/learning-targets/types";
import {
  pickSituationVariation,
  pickSurpriseSituation,
  type SituationBucketSeed,
} from "@/lib/roleplay/surprise-situations";

type RoleplayFlowProps = {
  chatSessionId: Id<"chatSessions">;
  onExit: () => void;
  onStarted: (roleplaySessionId: Id<"roleplaySessions">) => void;
  preset?: RoleplayActivityLaunch;
  learningActivityId?: Id<"masteryMissions">;
  initialLearningFocus?: LearningTarget;
};

type RoleplayStage = "choose" | "generating";
type RoleplayEntryPath = "situation" | "skill";
type SituationSuggestionAction = "surprise" | "remix" | "shape" | null;

type SituationBucket = SituationBucketSeed & {
  icon: LucideIcon;
};

const skillCategoryIcons: Record<string, LucideIcon> = {
  numbers: Type,
  money: Store,
  time: ClipboardList,
  timeframes: Shuffle,
  description: Wand2,
  interaction: HeartHandshake,
  extended: BriefcaseBusiness,
};

const situationBuckets: SituationBucket[] = [
  {
    id: "errand",
    label: "Errand",
    icon: Store,
    scenes: [
      {
        id: "wrong_counter",
        title: "Wrong Line",
        seed: "Get to the right desk without losing your spot after waiting in the wrong line.",
      },
      {
        id: "return_item",
        title: "Product Return",
        seed: "Explain a defect and navigate the store policy without sounding confused or hostile.",
      },
      {
        id: "closed_service",
        title: "Beat the Clock",
        seed: "Get one crucial answer before the shutters go down and the staff sends you away.",
      },
      {
        id: "ask_availability",
        title: "In Stock?",
        seed: "Find out if they have your item or a valid alternative before you waste the trip.",
      },
      {
        id: "repair_pickup",
        title: "The Delay",
        seed: "Push back when your item is not ready when promised and lock in a new pickup time.",
      },
      {
        id: "payment_problem",
        title: "Card Declined",
        seed: "Calmly handle a terminal error and offer another payment method while the line waits.",
      },
    ],
  },
  {
    id: "food",
    label: "Food",
    icon: Coffee,
    scenes: [
      {
        id: "busy_counter",
        title: "Pivot Order",
        seed: "Your first choice is sold out; pick a fast alternative under counter pressure.",
      },
      {
        id: "market_price",
        title: "The Haggler",
        seed: "Ask about freshness, haggle on quantity, and ask for a taste without annoying the seller.",
      },
      {
        id: "wrong_order",
        title: "Not My Dish",
        seed: "Politely send a plate back to the kitchen without sounding rude or entitled.",
      },
      {
        id: "diet_request",
        title: "Allergy Check",
        seed: "Grill the waiter about hidden ingredients you cannot eat and confirm what is safe.",
      },
      {
        id: "split_bill",
        title: "Math at the Table",
        seed: "Coordinate a complex bill split with a busy waiter and impatient friends.",
      },
      {
        id: "table_wait",
        title: "Get on the List",
        seed: "Negotiate a long wait time, leave your name, and understand when to come back.",
      },
    ],
  },
  {
    id: "work",
    label: "Work",
    icon: BriefcaseBusiness,
    scenes: [
      {
        id: "lunch_table",
        title: "Watercooler Talk",
        seed: "Seamlessly jump into a fast-moving weekend chat with colleagues at lunch.",
      },
      {
        id: "ask_clarification",
        title: "Clarify Chaos",
        seed: "Get a vague manager to give you concrete instructions before you start the wrong task.",
      },
      {
        id: "polite_disagree",
        title: "Diplomatic Pushback",
        seed: "Shoot down an idea in a meeting without making an enemy.",
      },
      {
        id: "late_deadline",
        title: "Buying Time",
        seed: "Deliver the bad news that a project is late and offer a realistic alternative.",
      },
      {
        id: "ask_feedback",
        title: "The Review",
        seed: "Prompt your manager for constructive, actionable criticism instead of vague praise.",
      },
      {
        id: "tech_issue",
        title: "IT Support",
        seed: "Explain a complex software glitch to tech support clearly enough to get help.",
      },
    ],
  },
  {
    id: "social",
    label: "Social",
    icon: HeartHandshake,
    scenes: [
      {
        id: "new_group",
        title: "Breaking Ice",
        seed: "Navigate a dinner with strangers and laugh off a joke you missed.",
      },
      {
        id: "small_talk",
        title: "Elevator Pitch",
        seed: "Keep a casual conversation alive with a neighbor in a confined space.",
      },
      {
        id: "missed_joke",
        title: "Faking It?",
        seed: "Smoothly recover when everyone laughs except you and you missed the point.",
      },
      {
        id: "join_plans",
        title: "The Invite",
        seed: "Ask to tag along on weekend plans without sounding desperate or intrusive.",
      },
      {
        id: "host_gift",
        title: "Arriving Well",
        seed: "Hand over a host gift and open the night with natural warmth.",
      },
      {
        id: "leave_early",
        title: "The Ghost",
        seed: "Slip out of a party early with a clean, polite excuse.",
      },
    ],
  },
  {
    id: "dating",
    label: "Dating",
    icon: Heart,
    scenes: [
      {
        id: "first_date",
        title: "Vibe Check",
        seed: "Keep it warm, catch subtle hints, and smooth over awkward pauses.",
      },
      {
        id: "ask_out",
        title: "The Move",
        seed: "Pitch a casual hang-out clearly without over-complicating it.",
      },
      {
        id: "polite_exit",
        title: "Eject Button",
        seed: "Wrap up a bad date early without hurting their feelings.",
      },
      {
        id: "confirm_plans",
        title: "Lock It In",
        seed: "Text out a final time and place while keeping the energy good.",
      },
      {
        id: "compliment",
        title: "Sincere Praise",
        seed: "Drop a natural, non-creepy compliment that feels earned.",
      },
      {
        id: "mixed_signal",
        title: "Read the Room",
        seed: "Clarify an ambiguous comment without killing the romance.",
      },
    ],
  },
  {
    id: "travel",
    label: "Travel",
    icon: Plane,
    scenes: [
      {
        id: "delayed_flight",
        title: "Stranded",
        seed: "Battle an airline agent for baggage updates and meal vouchers after a delay.",
      },
      {
        id: "lost_way",
        title: "Rapid Fire",
        seed: "Ask a local for help and decode their lightning-fast response.",
      },
      {
        id: "hotel_problem",
        title: "Wrong Room",
        seed: "Fix a booking mix-up at the front desk when they cannot find your name.",
      },
      {
        id: "train_platform",
        title: "Gate Change",
        seed: "Panic-check a sudden platform announcement with station staff.",
      },
      {
        id: "taxi_route",
        title: "The Scenic Route",
        seed: "Correct a driver who seems to be taking the long way around.",
      },
      {
        id: "lost_bag",
        title: "Carousel Empty",
        seed: "File a claim for a missing suitcase with specific details.",
      },
    ],
  },
  {
    id: "housing",
    label: "Housing",
    icon: Home,
    scenes: [
      {
        id: "landlord_call",
        title: "The Leak",
        seed: "Get an impatient landlord to commit to an urgent repair time.",
      },
      {
        id: "neighbor_noise",
        title: "Keep It Down",
        seed: "Ask a neighbor to kill the music without starting a hallway war.",
      },
      {
        id: "view_apartment",
        title: "The Interrogation",
        seed: "Grill an agent on hidden fees, utilities, and deposit paperwork.",
      },
      {
        id: "utility_bill",
        title: "Overcharged",
        seed: "Dispute a confusing bill over the phone and find the true total.",
      },
      {
        id: "roommate_rules",
        title: "Chore War",
        seed: "Confront a roommate about cleaning schedules and shared bills.",
      },
      {
        id: "maintenance_visit",
        title: "The Window",
        seed: "Negotiate a tight arrival window with a building manager.",
      },
    ],
  },
  {
    id: "health",
    label: "Health",
    icon: Stethoscope,
    scenes: [
      {
        id: "doctor_visit",
        title: "The Diagnosis",
        seed: "Explain exactly what is wrong and clarify the dosage instructions.",
      },
      {
        id: "pharmacy",
        title: "Over the Counter",
        seed: "Describe a minor ailment and get the right self-care product.",
      },
      {
        id: "appointment",
        title: "Calendar Slot",
        seed: "Find an opening with a fully booked medical receptionist.",
      },
      {
        id: "explain_pain",
        title: "Scale of 1-10",
        seed: "Describe the type, duration, and severity of physical pain.",
      },
      {
        id: "insurance_card",
        title: "Check-In",
        seed: "Figure out which card the receptionist actually wants from you.",
      },
      {
        id: "side_effects",
        title: "The Warning",
        seed: "Ask a pharmacist what to avoid when taking a new prescription.",
      },
    ],
  },
  {
    id: "bureaucracy",
    label: "Bureaucracy",
    icon: Building2,
    scenes: [
      {
        id: "form_mistake",
        title: "Typo at the Desk",
        seed: "Find out how to fix an error on an official document without being sent in circles.",
      },
      {
        id: "missing_document",
        title: "Come Back Tomorrow",
        seed: "Find out exactly what paper you forgot to bring to the office.",
      },
      {
        id: "number_called",
        title: "Next Up",
        seed: "Figure out which specific window to go to in a chaotic waiting room.",
      },
      {
        id: "reschedule_visit",
        title: "Missed Slot",
        seed: "Deal with the fallout of missing a strict government appointment.",
      },
      {
        id: "address_change",
        title: "Paper Trail",
        seed: "Register your new address and confirm the required proofs.",
      },
      {
        id: "permit_question",
        title: "Red Tape",
        seed: "Deconstruct a complex application process with a desk agent.",
      },
    ],
  },
  {
    id: "conflict",
    label: "Conflict",
    icon: ClipboardList,
    scenes: [
      {
        id: "misunderstanding",
        title: "Clear the Air",
        seed: "Smoothly correct someone who completely misread your intent.",
      },
      {
        id: "complaint",
        title: "Formal Protest",
        seed: "Complain about a terrible service experience while staying professional.",
      },
      {
        id: "say_no",
        title: "Hard Boundary",
        seed: "Turn down an aggressive request without burning the bridge.",
      },
      {
        id: "wrong_charge",
        title: "Check the Math",
        seed: "Challenge an incorrect line item on your bill calmly.",
      },
      {
        id: "set_boundary",
        title: "Pushing Back",
        seed: "Hold your ground against someone who refuses to take no for an answer.",
      },
      {
        id: "late_friend",
        title: "Pattern Behavior",
        seed: "Tell a chronically late friend that you are tired of waiting.",
      },
    ],
  },
];

const difficultyOptions: Array<{ id: RoleplayDifficulty; label: string; detail: string; pressure: RoleplayPressure }> = [
  { id: "simple", label: "Simple", detail: "lighter", pressure: "gentle" },
  { id: "adaptive", label: "Adaptive", detail: "default", pressure: "realistic" },
  { id: "challenge", label: "Challenge", detail: "harder", pressure: "chaotic" },
];

const castOptions: Array<{ id: RoleplayCastMode; label: string; detail: string }> = [
  { id: "one", label: "One person", detail: "solo" },
  { id: "multi", label: "Multiple people", detail: "social" },
  { id: "moving", label: "Moving scene", detail: "sequence" },
];

const sceneBuildingSteps = [
  {
    title: "Placing you in the moment",
    detail: "The setting, stakes, and why this moment matters.",
  },
  {
    title: "Meeting the people in it",
    detail: "Their motives, pace, and way of speaking.",
  },
  {
    title: "Finding the turn in the conversation",
    detail: "A real problem to navigate, not a scripted exercise.",
  },
  {
    title: "Opening the exchange",
    detail: "Your first moment is nearly ready.",
  },
];

function randomCastMode(): RoleplayCastMode {
  return castOptions[Math.floor(Math.random() * castOptions.length)]?.id ?? "multi";
}

export function RoleplayFlow({ chatSessionId, onExit, onStarted, preset, learningActivityId, initialLearningFocus }: RoleplayFlowProps) {
  const generateScenario = useAction(api.roleplayActions.generateScenario);
  const suggestSituation = useAction(api.roleplayActions.suggestSituation);
  const startRoleplay = useMutation(api.roleplay.start);
  const [stage, setStage] = useState<RoleplayStage>("choose");
  const [entryPath, setEntryPath] = useState<RoleplayEntryPath>(initialLearningFocus ? "skill" : "situation");
  const [bucketId, setBucketId] = useState("food");
  const [selectedSceneId, setSelectedSceneId] = useState("busy_counter");
  const [customSituation, setCustomSituation] = useState(preset?.situation ?? "");
  const [skillCategoryId, setSkillCategoryId] = useState(initialLearningFocus?.categoryId ?? DEFAULT_LEARNING_TARGET.categoryId);
  const [skillId, setSkillId] = useState(initialLearningFocus?.id ?? DEFAULT_LEARNING_TARGET.id);
  const [customSkill, setCustomSkill] = useState(initialLearningFocus?.id === "custom" ? initialLearningFocus.label : "");
  const [difficulty, setDifficulty] = useState<RoleplayDifficulty>(preset?.difficulty ?? "adaptive");
  const [randomCast] = useState<RoleplayCastMode>(() => randomCastMode());
  const [explicitCast, setExplicitCast] = useState<RoleplayCastMode | null>(preset?.castMode ?? null);
  const [showAdjust, setShowAdjust] = useState(false);
  const [suggestionAction, setSuggestionAction] = useState<SituationSuggestionAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [sceneBuildingStep, setSceneBuildingStep] = useState(0);

  const selectedBucket = situationBuckets.find((bucket) => bucket.id === bucketId) ?? situationBuckets[1];
  const selectedScene = selectedBucket.scenes.find((scene) => scene.id === selectedSceneId) ?? selectedBucket.scenes[0];
  const selectedDifficulty = difficultyOptions.find((option) => option.id === difficulty) ?? difficultyOptions[1];
  const selectedSkillCategory = LEARNING_TARGET_CATEGORIES.find((category) => category.id === skillCategoryId) ?? LEARNING_TARGET_CATEGORIES[0];
  const selectedSkill = selectedSkillCategory.targets.find((skill) => skill.id === skillId) ?? selectedSkillCategory.targets[0] ?? DEFAULT_LEARNING_TARGET;
  const learningFocus: RoleplayLearningFocus | undefined = entryPath === "skill"
    ? initialLearningFocus && !customSkill.trim() && initialLearningFocus.id === skillId
      ? initialLearningFocus
      : customSkill.trim()
      ? customLearningTarget(customSkill)
      : selectedSkill
    : undefined;
  const castMode = explicitCast ?? randomCast;
  const selectedCast = castOptions.find((option) => option.id === castMode) ?? castOptions[1];
  const trimmedCustomSituation = customSituation.trim();
  const isSuggesting = suggestionAction !== null;
  const situationForGeneration = learningFocus
    ? `Create a realistic situation where the participant needs to ${learningFocus.outcome.toLowerCase()}`
    : trimmedCustomSituation || selectedScene.seed;
  const situationLabel = learningFocus?.label ?? (trimmedCustomSituation || selectedScene.title);
  const setupSummary = `${selectedDifficulty.label} · ${explicitCast ? selectedCast.label : "Auto scene shape"}`;

  useEffect(() => {
    if (stage !== "generating") {
      setSceneBuildingStep(0);
      return;
    }

    const timers = [
      window.setTimeout(() => setSceneBuildingStep(1), 3_000),
      window.setTimeout(() => setSceneBuildingStep(2), 7_500),
      window.setTimeout(() => setSceneBuildingStep(3), 12_500),
    ];

    return () => timers.forEach(window.clearTimeout);
  }, [stage]);

  const handleSelectBucket = (nextBucketId: string) => {
    const nextBucket = situationBuckets.find((bucket) => bucket.id === nextBucketId);
    if (!nextBucket) return;
    setBucketId(nextBucket.id);
    setSelectedSceneId(nextBucket.scenes[0]?.id ?? "");
    setCustomSituation("");
  };

  const handleGenerateAndStart = async () => {
    setSceneBuildingStep(0);
    setStage("generating");
    setError(null);
    try {
      const generated = await generateScenario({
        clientRequestId: crypto.randomUUID(),
        chatSessionId,
        situation: situationForGeneration,
        learningFocus,
        pressure: preset?.pressure ?? selectedDifficulty.pressure,
        difficulty,
        castMode,
        masteryMissionId: learningActivityId,
      });
      if (!generated) throw new Error("Could not create roleplay.");
      const started = await startRoleplay({ roleplaySessionId: generated._id });
      if (!started) throw new Error("Could not start roleplay.");
      onStarted(generated._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Roleplay generation failed.");
      setStage("choose");
    }
  };

  const requestSituation = async (
    action: Exclude<SituationSuggestionAction, null>,
    request: {
      bucket?: string;
      baseSituation: string;
      variation?: { timing: string; socialContext: string; friction: string };
    },
  ) => {
    setSuggestionAction(action);
    setError(null);
    try {
      const suggestion = await suggestSituation({
        clientRequestId: crypto.randomUUID(),
        chatSessionId,
        mode: action,
        bucket: request.bucket,
        baseSituation: request.baseSituation,
        variation: request.variation,
      });
      setCustomSituation(suggestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not shape this roleplay moment.");
    } finally {
      setSuggestionAction(null);
    }
  };

  const handleSurpriseSituation = () => {
    const surprise = pickSurpriseSituation(situationBuckets);
    return requestSituation("surprise", {
      bucket: surprise.bucket.label,
      baseSituation: surprise.scene.seed,
      variation: surprise.variation,
    });
  };

  const handleRemixChallenge = () => {
    return requestSituation("remix", {
      bucket: selectedBucket.label,
      baseSituation: selectedScene.seed,
      variation: pickSituationVariation(),
    });
  };

  const handleShapeCustomSituation = () => {
    if (!trimmedCustomSituation) return;
    return requestSituation("shape", { baseSituation: trimmedCustomSituation });
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
      </div>

      <AnimatePresence mode="wait">
        {stage === "choose" && preset && (
          <motion.section key="prescribed" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={cn(SURFACE_CARD, "p-5")}>
            <h2 className="text-xl font-bold tracking-tight">Your prescribed roleplay</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{preset.situation}</p>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Difficulty</dt><dd className="font-medium capitalize">{preset.difficulty}</dd>
              <dt className="text-muted-foreground">Pressure</dt><dd className="font-medium capitalize">{preset.pressure}</dd>
              <dt className="text-muted-foreground">Cast</dt><dd className="font-medium capitalize">{preset.castMode}</dd>
            </dl>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
            <div className="mt-6 flex gap-2"><Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={onExit}>Back</Button><Button type="button" className="h-11 flex-1 rounded-full" onClick={handleGenerateAndStart}>Start</Button></div>
          </motion.section>
        )}

        {stage === "choose" && !preset && (
          <motion.section
            key="choose"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">
                  {entryPath === "skill" ? "Choose a skill" : "Choose a moment"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {entryPath === "skill"
                    ? "Pick what you want to handle. L2 will turn it into a real scene."
                    : "Pick a real-world challenge. L2 will build the scene."}
                </p>
              </div>
              {entryPath === "situation" && <button
                type="button"
                onClick={handleSurpriseSituation}
                disabled={isSuggesting}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors enabled:hover:bg-primary enabled:hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {suggestionAction === "surprise" ? <Loader2 className="size-3.5 animate-spin" /> : <Dices className="size-3.5" />}
                Surprise me
              </button>}
            </div>

            <div className="mt-5 grid grid-cols-2 rounded-full bg-muted/60 p-1">
              {([
                { id: "situation", label: "Choose a situation" },
                { id: "skill", label: "Train a skill" },
              ] as const).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setEntryPath(option.id)}
                  className={cn(
                    "rounded-full px-3 py-2 text-sm font-semibold transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    entryPath === option.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {entryPath === "situation" ? <>
            <div className="mt-5">
              <CustomSituationField
                value={customSituation}
                selected={trimmedCustomSituation.length > 0}
                onChange={setCustomSituation}
                onClear={() => setCustomSituation("")}
                onShape={handleShapeCustomSituation}
                isShaping={suggestionAction === "shape"}
                disabled={isSuggesting}
              />
            </div>

            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Real Life</p>
              <div className="flex flex-wrap gap-1.5">
                {situationBuckets.map((bucket) => {
                  const Icon = bucket.icon;
                  const selected = bucket.id === bucketId && !trimmedCustomSituation;
                  return (
                    <button
                      key={bucket.id}
                      type="button"
                      onClick={() => handleSelectBucket(bucket.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        selected ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted/60 text-foreground hover:bg-muted",
                      )}
                    >
                      <Icon className="size-3.5" />
                      {bucket.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-muted-foreground">Challenges</p>
                <button
                  type="button"
                  onClick={handleRemixChallenge}
                  disabled={isSuggesting}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors enabled:hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  {suggestionAction === "remix" ? <Loader2 className="size-3.5 animate-spin" /> : <Shuffle className="size-3.5" />}
                  Remix this challenge
                </button>
              </div>
              <div className="grid auto-rows-fr gap-2 sm:grid-cols-3">
                {selectedBucket.scenes.map((scene) => {
                  const selected = !trimmedCustomSituation && scene.id === selectedSceneId;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => {
                        setSelectedSceneId(scene.id);
                        setCustomSituation("");
                      }}
                      className={cn(
                        "flex min-h-40 flex-col rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        selected
                          ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20"
                          : "border-border/60 bg-muted/25 hover:border-border hover:bg-muted/40",
                      )}
                    >
                      <span className="block min-h-10 text-sm font-semibold leading-5">{scene.title}</span>
                      <span className="mt-1 line-clamp-4 block text-xs leading-5 text-muted-foreground">{scene.seed}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            </> : (
              <div className="mt-5 space-y-5">
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Skill family</p>
                  <div className="flex flex-wrap gap-1.5">
                    {LEARNING_TARGET_CATEGORIES.map((category) => {
                      const Icon = skillCategoryIcons[category.id] ?? Wand2;
                      return (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => {
                            setSkillCategoryId(category.id);
                            setSkillId(category.targets[0]?.id ?? "");
                            setCustomSkill("");
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                            category.id === skillCategoryId && !customSkill.trim()
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "bg-muted/60 text-foreground hover:bg-muted",
                          )}
                        >
                          <Icon className="size-3.5" />
                          {category.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">What do you want to handle?</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {selectedSkillCategory.targets.map((skill) => {
                      const selected = skill.id === skillId && !customSkill.trim();
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={() => {
                            setSkillId(skill.id);
                            setCustomSkill("");
                          }}
                          className={cn(
                            "flex min-h-32 flex-col rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                            selected
                              ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20"
                              : "border-border/60 bg-muted/25 hover:border-border hover:bg-muted/40",
                          )}
                        >
                          <span className="text-sm font-semibold leading-5">{skill.label}</span>
                          <span className="mt-1 text-xs leading-5 text-muted-foreground">{skill.outcome}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block rounded-2xl border border-border/60 bg-muted/25 p-3 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15">
                  <span className="text-sm font-semibold">Something specific</span>
                  <textarea
                    value={customSkill}
                    onChange={(event) => setCustomSkill(event.target.value)}
                    rows={2}
                    placeholder="e.g. understand football scores or explain a medical symptom"
                    className="mt-1 block min-h-12 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
                  />
                </label>
              </div>
            )}

            <div className="mt-4">
              <button
                type="button"
                onClick={() => setShowAdjust((value) => !value)}
                className="mx-auto flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground/70 transition-colors hover:bg-muted/40 hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <Settings2 className="size-3.5" />
                Advanced settings
                <span className="text-muted-foreground/45">·</span>
                <span>{setupSummary}</span>
              </button>

              <AnimatePresence initial={false}>
                {showAdjust && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 rounded-2xl border border-border/60 bg-muted/20 p-3">
                      <div className="space-y-4">
                        <div>
                          <p className="mb-2 text-xs font-medium text-muted-foreground">Difficulty</p>
                          <SegmentedControl
                            layoutId="roleplay-difficulty"
                            options={difficultyOptions}
                            value={difficulty}
                            onChange={(value) => setDifficulty(value as RoleplayDifficulty)}
                          />
                        </div>
                        <div>
                          <p className="mb-2 text-xs font-medium text-muted-foreground">Scene shape</p>
                          <SegmentedControl
                            layoutId="roleplay-cast"
                            options={[{ id: "auto", label: "Auto", detail: "random" }, ...castOptions]}
                            value={explicitCast ?? "auto"}
                            onChange={(value) => setExplicitCast(value === "auto" ? null : (value as RoleplayCastMode))}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {error && (
              <p className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={onExit}>
                Back
              </Button>
              <Button type="button" className="h-11 flex-1 rounded-full" onClick={handleGenerateAndStart}>
                Start roleplay
              </Button>
            </div>
          </motion.section>
        )}

        {stage === "generating" && (
          <motion.section
            key="generating"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <div className="flex items-start gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                <ClipboardList className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold">Building your moment</p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">{situationLabel} · {setupSummary}</p>
              </div>
            </div>

            <ul className="mt-6 space-y-4">
              {sceneBuildingSteps.map((step, index) => {
                const isDone = index < sceneBuildingStep;
                const isCurrent = index === sceneBuildingStep;

                return (
                  <li
                    key={step.title}
                    className={cn(
                      "grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 transition-colors",
                      isDone || isCurrent ? "text-foreground" : "text-muted-foreground/40",
                    )}
                  >
                    <span className="mt-0.5 grid size-5 place-items-center">
                      {isDone ? (
                        <Check className="size-3.5 text-primary" strokeWidth={2.5} />
                      ) : isCurrent ? (
                        <span className="size-2 rounded-full bg-primary animate-pulse" />
                      ) : (
                        <span className="size-1.5 rounded-full bg-border" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-5">{step.title}</span>
                      <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">{step.detail}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function CustomSituationField({
  value,
  selected,
  onChange,
  onClear,
  onShape,
  isShaping,
  disabled,
}: {
  value: string;
  selected: boolean;
  onChange: (value: string) => void;
  onClear: () => void;
  onShape: () => void;
  isShaping: boolean;
  disabled: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-3 transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)]",
        selected
          ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20"
          : "border-border/60 bg-muted/25 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border",
            selected ? "border-primary/20 bg-primary text-primary-foreground" : "border-border/60 bg-background text-muted-foreground",
          )}
        >
          {selected ? <Check className="size-4" /> : <Type className="size-4" />}
        </div>

        <label className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Your idea</span>
          <textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            rows={2}
            placeholder="a real situation, place, person, or complication"
            disabled={disabled}
            className="mt-1 block min-h-12 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
          />
        </label>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 pl-12">
        <button
          type="button"
          onClick={onShape}
          disabled={!value.trim() || disabled}
          className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors enabled:bg-primary enabled:text-primary-foreground enabled:hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {isShaping ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
          Shape this idea
        </button>
        <button
          type="button"
          onClick={onClear}
          disabled={!value.trim() || disabled}
          className="rounded-full px-2 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

function SegmentedControl({
  layoutId,
  options,
  value,
  onChange,
}: {
  layoutId: string;
  options: Array<{ id: string; label: string; detail: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  const gridClass = options.length === 4 ? "grid-cols-4" : "grid-cols-3";

  return (
    <div className={cn(CONTROL_PILL, "grid w-full", gridClass)}>
      {options.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className="relative rounded-full px-2 py-2 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            {selected && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-primary shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span className={cn("relative z-10 block text-sm font-medium", selected ? "text-primary-foreground" : "text-muted-foreground")}>
              {option.label}
            </span>
            <span
              className={cn(
                "relative z-10 mt-0.5 block text-[10px] font-medium uppercase tracking-wide",
                selected ? "text-primary-foreground/70" : "text-muted-foreground/70",
              )}
            >
              {option.detail}
            </span>
          </button>
        );
      })}
    </div>
  );
}
