"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, Coffee, Compass, Feather, Flame, Heart, Hourglass, Lightbulb, MessageCircle, Palette, Search, Shield, Smile, Sparkles, Sun, Target, Users, Waves, type LucideIcon } from "lucide-react";
import type { LanguageCode } from "@/domains/learning-profile/languages";
import {
  SessionSetupActions,
  SessionSetupHeading,
  SessionSetupProgress,
  SessionSetupStage,
  useSessionSetupDirection,
} from "@/domains/coaching/ui/session-setup";
import type {
  PartnerAccessory,
  PartnerContext,
  PartnerExpression,
  PartnerGender,
  PartnerHair,
  PartnerHairColor,
  PartnerKind,
  PartnerLook,
  PartnerAppearance,
} from "@/domains/practice-partners/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { PartnerAccessoryIcon, PartnerPortrait } from "./partner-portrait";
import { PartnerHairIcon } from "./partner-hair";
import styles from "./partners.module.css";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export type MeetingDraft = {
  kind: PartnerKind;
  name: string;
  gender: PartnerGender;
  personality: string;
  context: PartnerContext;
  expression: PartnerExpression;
  look: PartnerLook;
  ringLook: PartnerLook | null;
  innerLook: PartnerLook | null;
  hair: PartnerHair;
  hairColor: PartnerHairColor;
  accessory: PartnerAccessory;
};

type Stage = "type" | "presentation" | "name" | "character" | "context" | "color" | "hair" | "detail";
const STAGES: Stage[] = ["type", "presentation", "name", "character", "context", "color", "hair", "detail"];

const TYPES: Array<{ id: PartnerKind; label: string; look: PartnerLook }> = [
  { id: "buddy", label: "Buddy", look: "sage" },
  { id: "romantic", label: "Romantic", look: "rose" },
  { id: "colleague", label: "Colleague", look: "blue" },
];

const PRESENTATIONS: Array<{ id: PartnerGender; label: string }> = [
  { id: "woman", label: "Female" },
  { id: "man", label: "Male" },
];

const PERSONALITIES: Record<PartnerKind, readonly string[]> = {
  buddy: ["Easygoing", "Curious", "Witty", "Adventurous", "Thoughtful", "Outgoing", "Dry-humored", "Calm"],
  romantic: ["Warm", "Playful", "Witty", "Confident", "Gentle", "Thoughtful", "Bold", "Teasing"],
  colleague: ["Supportive", "Direct", "Sociable", "Ambitious", "Funny", "Patient", "Creative", "Calm"],
};

const TRAIT_ICONS: Record<string, LucideIcon> = {
  Easygoing: Coffee, Curious: Search, Witty: Lightbulb, Adventurous: Compass,
  Thoughtful: Heart, Outgoing: Users, "Dry-humored": Smile, Calm: Waves,
  Warm: Sun, Playful: Sparkles, Confident: Shield, Gentle: Feather,
  Bold: Flame, Teasing: MessageCircle, Supportive: Heart, Direct: ArrowRight,
  Sociable: Users, Ambitious: Target, Funny: Smile, Patient: Hourglass, Creative: Palette,
};

const TRAIT_TONES: Record<string, string> = {
  Easygoing: "sage", Curious: "blue", Witty: "amber", Adventurous: "coral",
  Thoughtful: "cocoa", Outgoing: "plum", "Dry-humored": "rose", Calm: "teal",
  Warm: "sage", Playful: "coral", Confident: "blue", Gentle: "rose",
  Bold: "plum", Teasing: "violet", Supportive: "rose", Direct: "blue",
  Sociable: "amber", Ambitious: "plum", Funny: "coral", Patient: "sage", Creative: "violet",
};

const CONTEXT_OPTIONS: Record<PartnerKind, { heading: string; options: Array<{ id: Exclude<PartnerContext, null>; label: string }> }> = {
  buddy: { heading: "How do you know them?", options: [
    { id: "friends", label: "Through friends" }, { id: "neighborhood", label: "In your neighborhood" },
    { id: "study", label: "In class" }, { id: "online", label: "Online" }, { id: "hobby", label: "Through a shared hobby" },
    { id: "event", label: "At an event" },
  ] },
  romantic: { heading: "How did you meet?", options: [
    { id: "friends", label: "Through friends" }, { id: "online", label: "Online" },
    { id: "cafe", label: "At a café" }, { id: "event", label: "At an event" }, { id: "chance", label: "By chance" },
    { id: "hobby", label: "Through a shared hobby" },
  ] },
  colleague: { heading: "Where do you know them?", options: [
    { id: "work", label: "At work" }, { id: "study", label: "In class" }, { id: "project", label: "On a project" },
    { id: "conference", label: "At a conference" }, { id: "coworking", label: "At a coworking space" },
    { id: "online", label: "Online" },
  ] },
};

const COLORS: Array<{ id: PartnerLook; label: string }> = [
  { id: "sage", label: "Sage" }, { id: "clay", label: "Clay" }, { id: "blue", label: "Blue" }, { id: "plum", label: "Plum" },
  { id: "rose", label: "Rose" }, { id: "amber", label: "Amber" }, { id: "cocoa", label: "Cocoa" }, { id: "night", label: "Night" },
];
const HAIR_STYLES: Record<"man" | "woman", Array<{ id: Exclude<PartnerHair, "none">; label: string }>> = {
  man: [
    { id: "man-textured-crop", label: "Textured crop" }, { id: "man-side-part", label: "Side part" },
    { id: "man-curly-top", label: "Curly top" }, { id: "man-brushed-back", label: "Brushed back" },
    { id: "man-shoulder-layers", label: "Shoulder layers" }, { id: "man-wavy-shag", label: "Wavy shag" },
  ],
  woman: [
    { id: "woman-pixie", label: "Pixie" }, { id: "woman-bob", label: "Bob" },
    { id: "woman-long-waves", label: "Long waves" }, { id: "woman-curls", label: "Curls" },
    { id: "woman-long-straight", label: "Long straight" }, { id: "woman-side-ponytail", label: "Side ponytail" },
  ],
};
const HAIR_COLORS: Array<{ id: PartnerHairColor; label: string }> = [
  { id: "black", label: "Black" }, { id: "brown", label: "Brown" },
  { id: "gray", label: "Grey" }, { id: "blonde", label: "Blond" },
];
const DETAILS: Array<{ id: PartnerAccessory; label: string }> = [
  { id: "none", label: "No accessory" }, { id: "bow", label: "Bow" }, { id: "flower", label: "Flower" },
  { id: "sparkle", label: "Sparkle" }, { id: "glasses", label: "Glasses" }, { id: "beret", label: "Beret" },
  { id: "cap", label: "Cap" }, { id: "moustache", label: "Moustache" }, { id: "earrings", label: "Earrings" }, { id: "necklace", label: "Necklace" },
  { id: "bucket-hat", label: "Bucket hat" }, { id: "beanie", label: "Beanie" }, { id: "beard", label: "Beard" }, { id: "sunglasses", label: "Sunglasses" },
];

const NAMES: Record<LanguageCode, Record<PartnerGender, readonly string[]>> = {
  it: {
    woman: ["Ada", "Giulia", "Sofia", "Elena", "Viola", "Chiara", "Marta", "Bianca", "Alessia", "Greta", "Nina", "Livia"],
    man: ["Nico", "Lorenzo", "Matteo", "Davide", "Leo", "Andrea", "Tommaso", "Pietro", "Edoardo", "Marco", "Elia", "Samuele"],
    nonbinary: ["Andrea", "Luca", "Elia", "Nico", "Gabriele", "Ale", "Sasha", "Michele", "Noa", "Eli", "Alex", "Vale"],
    unspecified: ["Nico", "Ada", "Luca", "Giulia", "Elia", "Sofia", "Andrea", "Viola", "Leo", "Nina", "Marta", "Alex"],
  },
  es: {
    woman: ["Inés", "Lucía", "Clara", "Alba", "Nora", "Valeria", "Irene", "Vera", "Elena", "Carmen", "Luna", "Mara"],
    man: ["Dani", "Mateo", "Leo", "Hugo", "Álex", "Diego", "Pablo", "Nico", "Gael", "Mario", "Iván", "Bruno"],
    nonbinary: ["Álex", "Dani", "Noa", "Cris", "Ariel", "Gael", "Andrea", "Sam", "Leo", "Nico", "Mar", "Eli"],
    unspecified: ["Álex", "Inés", "Dani", "Clara", "Noa", "Mateo", "Lucía", "Leo", "Vera", "Nico", "Mara", "Ariel"],
  },
  fr: {
    woman: ["Lou", "Camille", "Léa", "Chloé", "Alice", "Manon", "Inès", "Jade", "Romane", "Clara", "Emma", "Zoé"],
    man: ["Noé", "Hugo", "Gabriel", "Louis", "Arthur", "Théo", "Maxime", "Jules", "Sacha", "Émile", "Léo", "Nolan"],
    nonbinary: ["Camille", "Sacha", "Lou", "Noa", "Alix", "Charlie", "Alex", "Claude", "Eden", "Morgan", "Maël", "Maxime"],
    unspecified: ["Camille", "Lou", "Noé", "Sacha", "Léa", "Alix", "Hugo", "Charlie", "Jade", "Alex", "Clara", "Maël"],
  },
  de: {
    woman: ["Jana", "Lena", "Mila", "Nora", "Emma", "Clara", "Lea", "Maja", "Lina", "Frida", "Lotta", "Greta"],
    man: ["Leon", "Finn", "Ben", "Jonas", "Paul", "Lukas", "Noah", "Emil", "Theo", "Max", "Felix", "Oskar"],
    nonbinary: ["Mika", "Kim", "Alex", "Robin", "Charlie", "Sascha", "Jona", "Noa", "Toni", "Luca", "Eli", "Jules"],
    unspecified: ["Mika", "Jana", "Leon", "Kim", "Lena", "Finn", "Alex", "Nora", "Robin", "Mila", "Emil", "Noa"],
  },
};

function defaultLook(kind: PartnerKind | null, gender: PartnerGender): PartnerLook {
  if (kind === "romantic") return gender === "man" ? "blue" : "rose";
  if (kind === "colleague") return gender === "woman" ? "plum" : "blue";
  return gender === "man" ? "clay" : "sage";
}

function detailOptions(kind: PartnerKind | null, language: LanguageCode, gender: PartnerGender) {
  const byKind: Record<PartnerKind, PartnerAccessory[]> = {
    buddy: ["cap", "bucket-hat", "sparkle", "glasses"],
    romantic: ["sparkle", "flower", "bow", "sunglasses"],
    colleague: ["glasses", "beret", "cap", "beanie"],
  };
  const byLanguage: Record<LanguageCode, PartnerAccessory[]> = {
    it: ["flower", "necklace"],
    es: ["sparkle", "flower"],
    fr: ["beret", "bow"],
    de: ["glasses", "cap"],
  };
  const byGender: PartnerAccessory[] = gender === "man" ? ["beard", "moustache"] : ["earrings", "bow"];
  const ranked = [...new Set<PartnerAccessory>(["none", ...byKind[kind ?? "buddy"].slice(0, 2), ...byLanguage[language], ...byGender, ...byKind[kind ?? "buddy"]])];
  return ranked.slice(0, 6).map((id) => DETAILS.find((detail) => detail.id === id)!);
}

function ColorChoices({ selected, onSelect }: {
  selected: PartnerLook;
  onSelect: (look: PartnerLook) => void;
}) {
  return <div className={styles.meetingColorOptions}>
    {COLORS.map((option) => <button key={option.id} type="button" className={styles.meetingColorOption} data-look={option.id} aria-pressed={selected === option.id} onClick={() => onSelect(option.id)}><span className={styles.meetingSwatch}>{selected === option.id && <Check size={15} />}</span><span>{option.label}</span></button>)}
  </div>;
}

function LayerColorChoices({ label, selected, overall, onSelect, canMatch = false }: {
  label: string;
  selected: PartnerLook | null;
  overall: PartnerLook;
  onSelect: (look: PartnerLook | null) => void;
  canMatch?: boolean;
}) {
  const shownLook = COLORS.find((color) => color.id === (selected ?? overall))?.label;
  return <div className={styles.meetingLayerRow}>
    <div className={styles.meetingLayerLabel}><h3>{label}</h3><span>{selected === null ? `Matches overall · ${shownLook}` : shownLook}</span>{canMatch && selected !== null && <button type="button" className={styles.meetingMatchOverall} onClick={() => onSelect(null)}>Match overall</button>}</div>
    <div className={styles.meetingLayerSwatches} role="group" aria-label={`${label} color`}>
      {COLORS.map((option) => <button key={option.id} type="button" className={`${styles.meetingColorOption} ${styles.meetingLayerSwatch}`} data-look={option.id} aria-label={`${label}: ${option.label}`} title={option.label} aria-pressed={selected === option.id} onClick={() => onSelect(option.id)}><span className={styles.meetingSwatch}>{selected === option.id && <Check size={15} />}</span></button>)}
    </div>
  </div>;
}

function AnimatedDisclosure({ label, id, open, onToggle, children, className, triggerClassName }: {
  label: string;
  id: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
  triggerClassName?: string;
}) {
  const reducedMotion = useReducedMotion();
  return <div className={className}>
    <button type="button" className={triggerClassName ?? styles.meetingAdvancedToggle} aria-expanded={open} aria-controls={id} onClick={onToggle}>{label}<ChevronDown size={16} aria-hidden="true" /></button>
    <div id={id}>
      <AnimatePresence initial={false}>
        {open && <motion.div key="disclosure" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.22, ease: MOTION_EASE_OUT }} className={styles.meetingAdvancedContent}>{children}</motion.div>}
      </AnimatePresence>
    </div>
  </div>;
}

export function PartnerMeetingFlow({ language, proposal, initialPartner, availableKinds, onComplete }: {
  language: LanguageCode;
  proposal: { name: string };
  initialPartner?: PartnerAppearance;
  availableKinds?: PartnerKind[];
  onComplete: (draft: MeetingDraft) => void;
}) {
  const { playSound } = useSoundEffects();
  const [stage, setStage] = useState<Stage>(initialPartner ? "presentation" : "type");
  const [kind, setKind] = useState<PartnerKind | null>(initialPartner?.kind ?? null);
  const [gender, setGender] = useState<PartnerGender>(initialPartner?.gender ?? "unspecified");
  const [presentationChosen, setPresentationChosen] = useState(initialPartner?.gender === "woman" || initialPartner?.gender === "man");
  const [name, setName] = useState(initialPartner?.name ?? proposal.name);
  const [nameEdited, setNameEdited] = useState(Boolean(initialPartner));
  const [customNameOpen, setCustomNameOpen] = useState(Boolean(initialPartner && !NAMES[language][initialPartner.gender ?? "unspecified"].slice(0, 8).includes(initialPartner.name)));
  const [traits, setTraits] = useState<string[]>(initialPartner?.personality?.split(" · ").filter(Boolean) ?? []);
  const [context, setContext] = useState<PartnerContext>(initialPartner?.context ?? null);
  const [look, setLook] = useState<PartnerLook>(initialPartner?.look ?? "sage");
  const [lookEdited, setLookEdited] = useState(Boolean(initialPartner));
  const [ringLook, setRingLook] = useState<PartnerLook | null>(initialPartner?.ringLook ?? null);
  const [innerLook, setInnerLook] = useState<PartnerLook | null>(initialPartner?.innerLook ?? null);
  const [hair, setHair] = useState<PartnerHair>(initialPartner?.hair ?? "none");
  const [hairColor, setHairColor] = useState<PartnerHairColor>(initialPartner?.hairColor ?? "brown");
  const [accessory, setAccessory] = useState<PartnerAccessory>(initialPartner?.accessory ?? "none");
  const [showAllDetails, setShowAllDetails] = useState(false);
  const [advancedColorsOpen, setAdvancedColorsOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [reactionKey, setReactionKey] = useState(0);
  const stages = initialPartner ? STAGES.slice(1) : STAGES;
  const direction = useSessionSetupDirection(stage, stages);
  const stageIndex = stages.indexOf(stage);
  const names = NAMES[language][gender];
  const shownNames = names.slice(0, 8);
  const hairStyles = HAIR_STYLES[gender === "woman" ? "woman" : "man"];
  const suggestedDetails = detailOptions(kind, language, gender);
  const selectedDetail = DETAILS.find((detail) => detail.id === accessory);
  const visibleDetails = showAllDetails ? suggestedDetails
    : selectedDetail && !suggestedDetails.includes(selectedDetail) ? [...suggestedDetails.slice(0, -1), selectedDetail]
    : suggestedDetails;
  const extraDetails = DETAILS.filter((detail) => !visibleDetails.includes(detail));
  const expression: PartnerExpression = presentationChosen && gender === "man" ? "playful" : "happy";
  const portrait = { look, ringLook, innerLook, hair, hairColor, accessory, expression, kind: kind ?? undefined };

  function chooseType(next: PartnerKind) {
    if (next === kind) return;
    setKind(next);
    setTraits([]);
    setContext(null);
    if (!lookEdited) setLook(defaultLook(next, gender));
    setAccessory("none");
    setShowAllDetails(false);
  }

  function choosePresentation(next: PartnerGender) {
    if (presentationChosen && next === gender) return;
    setGender(next);
    setPresentationChosen(true);
    if (!nameEdited) setName(NAMES[language][next][0]);
    setLook(defaultLook(kind, next));
    setRingLook(null);
    setInnerLook(null);
    setLookEdited(false);
    setHair("none");
  }

  function toggleTrait(trait: string) {
    setTraits((current) => current.includes(trait) ? current.filter((item) => item !== trait) : current.length < 2 ? [...current, trait] : current);
  }

  function go(step: number) { setStage(stages[step]); }

  function complete() {
    if (!kind || !presentationChosen || !name.trim() || traits.length === 0 || !context) return;
    onComplete({ kind, name: name.trim(), gender, personality: traits.join(" · "), context, expression, look, ringLook, innerLook, hair, hairColor, accessory });
    playSound("interaction.confirm");
  }

  const back = stageIndex > 0 ? () => { playSound("navigation.backward"); go(stageIndex - 1); } : undefined;
  const next = () => { playSound("navigation.forward"); go(stageIndex + 1); };

  return (
    <div className={`${styles.meetingFlow} ${stage === "hair" || stage === "detail" ? styles.meetingSideFlow : ""}`} onClickCapture={(event) => {
      if (event.target instanceof Element && event.target.closest("button,summary")) {
        setReactionKey((current) => current + 1);
        if (!event.target.closest("nav")) playSound("interaction.tap");
      }
    }}>
      <div className={styles.meetingProgressHeader}><strong>Meet a Partner</strong><span>Step {stageIndex + 1} of {stages.length}</span></div>
      <SessionSetupProgress steps={stages} activeStep={stageIndex} />
      {showPreview && <div className={`${styles.meetingPersistentPreview} ${stage === "color" ? styles.meetingPreviewSticky : ""}`} data-partner-preview="">
        <PartnerPortrait {...portrait} size="large" followCursor reactTo={reactionKey} animateCustomization />
        <strong className={stage === "presentation" ? styles.meetingPreviewNameHidden : undefined}>{name.trim()}</strong>
      </div>}
      <AnimatePresence mode="wait" custom={direction} onExitComplete={() => setShowPreview(stage !== "type")}>
        {stage === "type" && <SessionSetupStage key="type" direction={direction} className={styles.meetingStage}>
          <SessionSetupHeading>Who would you like to meet?</SessionSetupHeading>
          <div className={styles.meetingTypeOptions}>{TYPES.filter((option) => !availableKinds || availableKinds.includes(option.id)).map((option) => <button key={option.id} type="button" className={styles.meetingTypeOption} aria-pressed={kind === option.id} onClick={() => chooseType(option.id)}>
            <PartnerPortrait look={option.look} accessory="none" size="medium" expression="happy" kind={option.id} followCursor reactTo={kind === option.id ? reactionKey : undefined} />
            <strong>{option.label}</strong>{kind === option.id && <Check size={18} className={styles.meetingSelectedCheck} />}
          </button>)}</div>
          <SessionSetupActions showBack={false} onContinue={next} continueDisabled={!kind} />
        </SessionSetupStage>}

        {stage === "presentation" && <SessionSetupStage key="presentation" direction={direction} className={styles.meetingStage}>
          <SessionSetupHeading>Choose their gender</SessionSetupHeading>
          <div className={styles.meetingPortraitOptions}>{PRESENTATIONS.map((option) => <button key={option.id} type="button" className={styles.meetingPortraitOption} aria-pressed={presentationChosen && gender === option.id} onClick={() => choosePresentation(option.id)}>
            <span>{option.label}</span>
          </button>)}</div>
          <SessionSetupActions onBack={back} onContinue={next} continueDisabled={!presentationChosen} />
        </SessionSetupStage>}

        {stage === "name" && <SessionSetupStage key="name" direction={direction} className={styles.meetingStage}>
          <SessionSetupHeading>Choose a name</SessionSetupHeading>
          <div className={styles.meetingNames}>{shownNames.map((option) => <button key={option} type="button" className={styles.meetingChoice} aria-pressed={name === option} onClick={() => { setName(option); setNameEdited(true); }}>{option}</button>)}</div>
          <AnimatedDisclosure label="Use a custom name" id="partner-custom-name" open={customNameOpen} onToggle={() => setCustomNameOpen((open) => !open)} className={styles.meetingAdvancedColors}>
            <label className={styles.meetingNameField}>Name<input value={name} maxLength={32} onChange={(event) => { setName(event.target.value); setNameEdited(true); }} /></label>
          </AnimatedDisclosure>
          <SessionSetupActions onBack={back} onContinue={next} continueDisabled={!name.trim()} />
        </SessionSetupStage>}

        {stage === "character" && kind && <SessionSetupStage key="character" direction={direction} className={styles.meetingStage}>
          <SessionSetupHeading>Choose up to two traits</SessionSetupHeading>
          <div className={styles.meetingTraits}>{PERSONALITIES[kind].map((option) => {
            const Icon = TRAIT_ICONS[option];
            const selected = traits.includes(option);
            return <button key={option} type="button" className={`${styles.meetingChoice} ${styles.meetingTraitChoice}`} data-tone={TRAIT_TONES[option]} aria-pressed={selected} disabled={traits.length === 2 && !selected} onClick={() => toggleTrait(option)}><Icon size={18} aria-hidden="true" />{option}</button>;
          })}</div>
          <SessionSetupActions onBack={back} onContinue={next} continueDisabled={traits.length === 0} />
        </SessionSetupStage>}

        {stage === "context" && kind && <SessionSetupStage key="context" direction={direction} className={styles.meetingStage}>
          <SessionSetupHeading>{CONTEXT_OPTIONS[kind].heading}</SessionSetupHeading>
          <div className={styles.meetingContextOptions}>{CONTEXT_OPTIONS[kind].options.map((option) => <button key={option.id} type="button" className={styles.meetingChoice} aria-pressed={context === option.id} onClick={() => setContext(option.id)}>{option.label}</button>)}</div>
          <SessionSetupActions onBack={back} onContinue={next} continueDisabled={!context} />
        </SessionSetupStage>}

        {stage === "color" && <SessionSetupStage key="color" direction={direction} className={styles.meetingStage}>
          <SessionSetupHeading>Choose their color</SessionSetupHeading>
          <ColorChoices selected={look} onSelect={(value) => { setLook(value); setRingLook(null); setInnerLook(null); setLookEdited(true); }} />
          <AnimatedDisclosure label="Advanced color customization" id="partner-color-layers" open={advancedColorsOpen} onToggle={() => setAdvancedColorsOpen((open) => !open)} className={styles.meetingAdvancedColors}>
            <div className={styles.meetingColorLayers}>
              <LayerColorChoices label="Outer ring" selected={look} overall={look} onSelect={(value) => { if (value) { setLook(value); setLookEdited(true); } }} />
              <LayerColorChoices label="Middle ring" selected={ringLook} overall={look} onSelect={setRingLook} canMatch />
              <LayerColorChoices label="Inner circle" selected={innerLook} overall={look} onSelect={setInnerLook} canMatch />
            </div>
          </AnimatedDisclosure>
          <SessionSetupActions onBack={back} onContinue={next} />
        </SessionSetupStage>}

        {stage === "hair" && <SessionSetupStage key="hair" direction={direction} className={`${styles.meetingStage} ${styles.meetingHairStage}`}>
          <div className={styles.meetingHairHeading}><SessionSetupHeading>Choose their hair</SessionSetupHeading><button type="button" className={styles.meetingNoHair} aria-pressed={hair === "none"} onClick={() => setHair("none")}>No hair</button></div>
          <div className={styles.meetingHairOptions}>{hairStyles.map((option) => <button key={option.id} type="button" className={styles.meetingHairOption} aria-pressed={hair === option.id} onClick={() => setHair(option.id)}><PartnerHairIcon hair={option.id} color={hairColor} /><span>{option.label}</span></button>)}</div>
          <fieldset className={styles.meetingHairColors}><legend>Hair color</legend><div>{HAIR_COLORS.map((option) => <button key={option.id} type="button" className={styles.meetingHairColorOption} aria-pressed={hairColor === option.id} onClick={() => setHairColor(option.id)}><span className={styles.meetingHairColorSwatch} data-hair-color={option.id} />{option.label}</button>)}</div></fieldset>
          <SessionSetupActions onBack={back} onContinue={next} />
        </SessionSetupStage>}

        {stage === "detail" && <SessionSetupStage key="detail" direction={direction} className={`${styles.meetingStage} ${styles.meetingDetailStage}`}>
          <SessionSetupHeading>Choose an accessory</SessionSetupHeading>
          <div className={styles.meetingDetailOptions}>{visibleDetails.map((option) => <button key={option.id} type="button" className={styles.meetingExpressionOption} aria-pressed={accessory === option.id} onClick={() => setAccessory(option.id)}><PartnerAccessoryIcon accessory={option.id} /><span>{option.label}</span></button>)}</div>
          <AnimatedDisclosure label={showAllDetails ? "Show suggestions" : "See all accessories"} id="partner-extra-details" open={showAllDetails} onToggle={() => setShowAllDetails((open) => !open)} triggerClassName={styles.meetingMoreNames}>
            <div className={`${styles.meetingDetailOptions} ${styles.meetingExtraDetails}`}>{extraDetails.map((option) => <button key={option.id} type="button" className={styles.meetingExpressionOption} aria-pressed={accessory === option.id} onClick={() => setAccessory(option.id)}><PartnerAccessoryIcon accessory={option.id} /><span>{option.label}</span></button>)}</div>
          </AnimatedDisclosure>
          <SessionSetupActions onBack={back} onContinue={complete} continueLabel={initialPartner ? "Save changes" : `Meet ${name.trim()}`} />
        </SessionSetupStage>}
      </AnimatePresence>
    </div>
  );
}
