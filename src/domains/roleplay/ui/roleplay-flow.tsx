"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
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
  Shuffle,
  Stethoscope,
  Store,
  Target,
  Type,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SURFACE_CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { RoleplayCastMode, RoleplayDifficulty, RoleplayPressure } from "@/domains/roleplay/model";
import type { RoleplayActivityLaunch } from "@/domains/learning-plan/model";
import { LEARNING_TARGET_CATEGORIES } from "@/domains/guided-learning/learning-target-catalog";
import type { LearningTarget } from "@/domains/guided-learning/learning-target";
import type { SituationBucketSeed } from "@/domains/roleplay/surprise-situations";
import { useRoleplaySetup } from "@/domains/roleplay/client/use-roleplay-setup";
import {
  SESSION_SETUP_STAGE_TRANSITION,
  SESSION_SETUP_STAGE_VARIANTS,
  SessionSetupActions,
  SessionSetupChoice,
  SessionSetupProgress,
  SessionSetupSegmentedControl,
  SessionSetupShell,
  useSessionSetupDirection,
} from "@/domains/coaching/ui/session-setup";

type RoleplayFlowProps = {
  coachSessionId: Id<"coachSessions">;
  onExit: () => void;
  onStarted: (roleplaySessionId: Id<"roleplaySessions">, coachSessionId: Id<"coachSessions">) => void;
  preset?: RoleplayActivityLaunch;
  learningActivityId?: Id<"masteryMissions">;
  initialLearningFocus?: LearningTarget;
};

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

export function RoleplayFlow({ coachSessionId, onExit, onStarted, preset, learningActivityId, initialLearningFocus }: RoleplayFlowProps) {
  const {
    stage,
    entryPath,
    setEntryPath,
    bucketId,
    selectedSceneId,
    setSelectedSceneId,
    customSituation,
    setCustomSituation,
    skillCategoryId,
    setSkillCategoryId,
    skillId,
    setSkillId,
    customSkill,
    setCustomSkill,
    difficulty,
    setDifficulty,
    explicitCast,
    setExplicitCast,
    suggestionAction,
    error,
    sceneBuildingStep,
    selectedBucket,
    selectedSkillCategory,
    trimmedCustomSituation,
    isSuggesting,
    situationLabel,
    setupSummary,
    selectBucket: handleSelectBucket,
    start: handleGenerateAndStart,
    surprise: handleSurpriseSituation,
    remix: handleRemixChallenge,
    shapeCustom: handleShapeCustomSituation,
  } = useRoleplaySetup({
    coachSessionId,
    onStarted,
    preset,
    learningActivityId,
    initialLearningFocus,
    situationBuckets,
    difficultyOptions,
    castOptions,
  });
  const [setupStep, setSetupStep] = useState<RoleplayProgressStep>(
    initialLearningFocus ? "skill" : "path",
  );
  const stepOrder = roleplayStepOrder(entryPath);
  const direction = useSessionSetupDirection(setupStep, stepOrder);
  const progressSteps = entryPath === "skill"
    ? ["Family", "Skill", "Difficulty", "People", "Review"]
    : ["Setting", "Moment", "Difficulty", "People", "Review"];
  const progressIndex = Math.max(0, stepOrder.indexOf(setupStep) - 1);

  const handleSetupBack = () => {
    if (stage === "generating") return;
    if (preset || setupStep === "path") return onExit();
    const index = stepOrder.indexOf(setupStep);
    setSetupStep(stepOrder[Math.max(0, index - 1)] ?? "path");
  };

  return (
    <SessionSetupShell onBack={handleSetupBack} backDisabled={stage === "generating"}>
      {!preset && setupStep !== "path" && stage !== "generating" && (
        <SessionSetupProgress steps={progressSteps} activeStep={progressIndex} />
      )}

      <AnimatePresence mode="wait" custom={direction}>
        {stage === "choose" && preset && (
          <motion.section
            key="prescribed"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">Your prescribed roleplay</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{preset.situation}</p>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">Difficulty</dt><dd className="text-right font-medium capitalize">{preset.difficulty}</dd>
              <dt className="text-muted-foreground">Pressure</dt><dd className="text-right font-medium capitalize">{preset.pressure}</dd>
              <dt className="text-muted-foreground">People</dt><dd className="text-right font-medium capitalize">{preset.castMode}</dd>
            </dl>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
            <SessionSetupActions onBack={onExit} onContinue={handleGenerateAndStart} continueLabel="Start roleplay" />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "path" && (
          <motion.section
            key="path"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">New roleplay</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Start from a real moment or a skill you want to use.</p>
            <div className="mt-5 space-y-2">
              <SessionSetupChoice
                emphasis="primary"
                icon={suggestionAction === "surprise" ? <Loader2 className="size-4 animate-spin" /> : <Dices className="size-4" />}
                title={suggestionAction === "surprise" ? "Finding a moment…" : "Surprise me"}
                description="L2 chooses a useful situation"
                disabled={isSuggesting}
                onClick={() => {
                  setEntryPath("situation");
                  void handleSurpriseSituation().then(() => setSetupStep("situation"));
                }}
              />
              <SessionSetupChoice
                icon={<Store className="size-4" />}
                title="Choose a situation"
                description="Pick a setting, then a challenge"
                onClick={() => {
                  setEntryPath("situation");
                  setSetupStep("situation_family");
                }}
              />
              <SessionSetupChoice
                icon={<Target className="size-4" />}
                title="Train a skill"
                description="Choose what you want to handle"
                onClick={() => {
                  setEntryPath("skill");
                  setSetupStep("skill_family");
                }}
              />
            </div>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "situation_family" && (
          <motion.section
            key="situation-family"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">Where are you?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose the kind of real-life setting.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {situationBuckets.map((bucket) => {
                const Icon = bucket.icon;
                const selected = bucket.id === bucketId;
                return (
                  <button
                    key={bucket.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectBucket(bucket.id)}
                    className={cn(
                      "flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
                      selected ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20" : "border-border/60 bg-muted/25 hover:bg-muted/40",
                    )}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", selected ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground")}>
                      <Icon className="size-4" />
                    </span>
                    <span className="text-sm font-semibold">{bucket.label}</span>
                  </button>
                );
              })}
            </div>
            <SessionSetupActions onBack={() => setSetupStep("path")} onContinue={() => setSetupStep("situation")} />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "situation" && (
          <motion.section
            key="situation"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold tracking-tight">What happens?</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">Pick one challenge in {selectedBucket.label.toLowerCase()}, or describe your own.</p>
              </div>
              <button
                type="button"
                onClick={handleRemixChallenge}
                disabled={isSuggesting}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors enabled:hover:bg-muted enabled:hover:text-foreground disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {suggestionAction === "remix" ? <Loader2 className="size-3.5 animate-spin" /> : <Shuffle className="size-3.5" />}
                Remix
              </button>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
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
                      "flex min-h-24 flex-col rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99] sm:min-h-32",
                      selected ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20" : "border-border/60 bg-muted/25 hover:bg-muted/40",
                    )}
                  >
                    <span className="text-sm font-semibold leading-5">{scene.title}</span>
                    <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground sm:line-clamp-3">{scene.seed}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4">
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
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
            <SessionSetupActions onBack={() => setSetupStep("situation_family")} onContinue={() => setSetupStep("difficulty")} />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "skill_family" && (
          <motion.section
            key="skill-family"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">What kind of skill?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose one family. You’ll pick the exact outcome next.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {LEARNING_TARGET_CATEGORIES.map((category) => {
                const Icon = skillCategoryIcons[category.id] ?? Wand2;
                const selected = category.id === skillCategoryId;
                return (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSkillCategoryId(category.id);
                      setSkillId(category.targets[0]?.id ?? "");
                      setCustomSkill("");
                    }}
                    className={cn(
                      "flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
                      selected ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20" : "border-border/60 bg-muted/25 hover:bg-muted/40",
                    )}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", selected ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground")}>
                      <Icon className="size-4" />
                    </span>
                    <span className="text-sm font-semibold">{category.label}</span>
                  </button>
                );
              })}
            </div>
            <SessionSetupActions onBack={() => setSetupStep("path")} onContinue={() => setSetupStep("skill")} />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "skill" && (
          <motion.section
            key="skill"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">What do you want to handle?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose one useful outcome from {selectedSkillCategory.label.toLowerCase()}.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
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
                      "flex min-h-28 flex-col rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
                      selected ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20" : "border-border/60 bg-muted/25 hover:bg-muted/40",
                    )}
                  >
                    <span className="text-sm font-semibold leading-5">{skill.label}</span>
                    <span className="mt-1 text-xs leading-5 text-muted-foreground">{skill.outcome}</span>
                  </button>
                );
              })}
            </div>
            <label className="mt-4 block rounded-2xl border border-border/60 bg-muted/25 p-3 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15">
              <span className="text-sm font-semibold">Something specific</span>
              <textarea
                value={customSkill}
                onChange={(event) => setCustomSkill(event.target.value)}
                rows={2}
                placeholder="e.g. explain a medical symptom"
                className="mt-1 block min-h-12 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
              />
            </label>
            <SessionSetupActions onBack={() => setSetupStep("skill_family")} onContinue={() => setSetupStep("difficulty")} />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "difficulty" && (
          <motion.section
            key="difficulty"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">How demanding?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">This changes the language, pace, and amount of pressure.</p>
            <div className="mt-6">
              <SessionSetupSegmentedControl
                layoutId="roleplay-difficulty"
                options={difficultyOptions}
                value={difficulty}
                onChange={setDifficulty}
              />
            </div>
            <SessionSetupActions
              onBack={() => setSetupStep(entryPath === "skill" ? "skill" : "situation")}
              onContinue={() => setSetupStep("cast")}
            />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "cast" && (
          <motion.section
            key="cast"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">Who is in the scene?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Let L2 decide, or choose the social shape yourself.</p>
            <div className="mt-6">
              <SessionSetupSegmentedControl
                layoutId="roleplay-cast"
                options={[
                  { id: "auto", label: "Auto", detail: "L2 chooses" },
                  ...castOptions,
                ]}
                value={explicitCast ?? "auto"}
                onChange={(value) => setExplicitCast(value === "auto" ? null : value as RoleplayCastMode)}
              />
            </div>
            <SessionSetupActions onBack={() => setSetupStep("difficulty")} onContinue={() => setSetupStep("review")} continueLabel="Review" />
          </motion.section>
        )}

        {stage === "choose" && !preset && setupStep === "review" && (
          <motion.section
            key="review"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">{situationLabel}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">L2 will build a real exchange around this moment.</p>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">Starting point</dt>
              <dd className="truncate text-right font-medium">{entryPath === "skill" ? "Skill" : selectedBucket.label}</dd>
              <dt className="text-muted-foreground">Difficulty</dt>
              <dd className="text-right font-medium capitalize">{difficulty}</dd>
              <dt className="text-muted-foreground">People</dt>
              <dd className="text-right font-medium">{explicitCast ? castOptions.find((option) => option.id === explicitCast)?.label : "L2 chooses"}</dd>
            </dl>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
            <SessionSetupActions onBack={() => setSetupStep("cast")} onContinue={handleGenerateAndStart} continueLabel="Start roleplay" />
          </motion.section>
        )}

        {stage === "generating" && (
          <motion.section
            key="generating"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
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
                      {isDone ? <Check className="size-3.5 text-primary" strokeWidth={2.5} /> : isCurrent ? <span className="size-2 animate-pulse rounded-full bg-primary" /> : <span className="size-1.5 rounded-full bg-border" />}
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
    </SessionSetupShell>
  );
}

type RoleplayProgressStep = "path" | "situation_family" | "situation" | "skill_family" | "skill" | "difficulty" | "cast" | "review";

function roleplayStepOrder(entryPath: "situation" | "skill"): readonly RoleplayProgressStep[] {
  return entryPath === "skill"
    ? ["path", "skill_family", "skill", "difficulty", "cast", "review"]
    : ["path", "situation_family", "situation", "difficulty", "cast", "review"];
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
