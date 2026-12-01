export type LifePoint = { x: number; y: number };
export type LifeRect = LifePoint & { width: number; height: number };
export type LifeFootprint =
  | (LifeRect & { kind: "rect" })
  | (LifePoint & { kind: "ellipse"; rx: number; ry: number });

export type LifeTimeSlot = "morning" | "afternoon" | "evening" | "night";
export type LifeText = { text: string; translation: string };
export type LifeHelp = { nudge: string; chunks: readonly string[]; reply: string };

export const LIFE_REPAIR_MOVES = [
  "answer_call", "ask_identity", "ask_wait", "ask_slower", "ask_repeat",
  "not_understood", "defer_callback",
] as const;
export type LifeRepairMove = typeof LIFE_REPAIR_MOVES[number];

export type LifeQuarter = {
  id: string;
  name: string;
  region: string;
  bounds: LifeRect;
};

export type LifeItem = { id: string; label: string; grocery?: boolean };

export type LifeVenue = {
  id: string;
  name: string;
  quarterId: string;
  /** Ground-plane position where the learner can interact. */
  entrance: LifePoint;
  /** Local minutes since midnight, start inclusive and end exclusive. Omitted means always open. */
  openingHours?: readonly { opens: number; closes: number }[];
  shop?: readonly { itemId: string; costCents: number }[];
  shift?: { characterId: string; payCents: number };
};

export type LifeCharacter = {
  id: string;
  name: string;
  role: string;
  originRegion: string;
  personality: string;
  speakingStyle: string;
  voiceId: string;
  schedule: Readonly<Record<LifeTimeSlot, string>>;
  wardrobeColor: string;
  spriteKind: "yellow" | "woman" | "white";
  relationships: Readonly<Record<string, string>>;
  greetingByTime: Readonly<Record<LifeTimeSlot, LifeText>>;
  freeTalkStarters: readonly LifeText[];
};

export type LifeWorldAtlasConfig = {
  scenery: Readonly<Record<string, {
    src: string;
    grid?: { columns: number; rows: number };
    sprites: Readonly<Record<string, LifeRect | { row: number; column: number }>>;
  }>>;
  paving: string;
  cast: string;
  players: Readonly<Record<"male" | "female", string>>;
};

type LifeScenery = {
  id: string;
  bounds: LifeRect;
  depth: number;
  footprint?: LifeFootprint;
};

type LifeSprite = { atlasId: string; sprite: string };

export type LifeBuilding = LifeScenery & LifeSprite & { venueId?: string };
export type LifeProp = LifeScenery & (
  | LifeSprite
  | { kind: "laundry"; from: LifePoint; to: LifePoint }
);

export type LifeMissionStage = {
  id: string;
  goal: string;
  opening: LifeText;
  facts: readonly string[];
  requiredFacts: readonly string[];
  outcomes: readonly string[];
  help: LifeHelp;
};

export type LifeMissionDefinition = {
  id: string;
  kind: "story" | "side" | "event";
  title: string;
  goal: string;
  placeId: string;
  characterId: string;
  timeSlots?: readonly LifeTimeSlot[];
  outcomeKey?: string;
  criterionKey?: string;
  variantKey?: string;
  /** Each option supplies the displayed value and may set the purchase price. */
  parameters: Readonly<Record<string, readonly (string | { text: string; costCents: number })[]>>;
  stages: readonly [LifeMissionStage, ...LifeMissionStage[]];
  rewards?: {
    cents?: number;
    items?: readonly { itemId: string; count: number }[];
  };
  result: LifeText;
};

export type LifeWalkingEvent = LifeText & {
  id: string;
  kind: "call";
  missionId: string;
  slots: readonly LifeTimeSlot[];
};

export type LifeWorldPack = {
  id: string;
  language: string;
  locale: string;
  name: string;
  currency: string;
  width: number;
  height: number;
  homeId: string;
  spawn: LifePoint;
  quarters: readonly LifeQuarter[];
  venues: readonly LifeVenue[];
  characters: readonly LifeCharacter[];
  buildings: readonly LifeBuilding[];
  props: readonly LifeProp[];
  atlases: LifeWorldAtlasConfig;
  items: readonly LifeItem[];
  missions: readonly LifeMissionDefinition[];
  walkingEvents: readonly LifeWalkingEvent[];
  rules: {
    initialWalletCents: number;
    callIntervalMs: number;
    callChance: number;
    ringMs: number;
  };
  notices: {
    insufficientFunds: string;
    groceriesUnpacked: string;
    shiftComplete: string;
  };
};
