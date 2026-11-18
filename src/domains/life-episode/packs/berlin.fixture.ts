import type { EpisodePack } from "../episode-pack";
import { italianNeighborhood } from "./italian-neighborhood";
import type { NeighborhoodWorld } from "../world";

/** Test-only second city: deliberately flat roofs, a ground-level tram and no skyline. */
export const berlinFixture: NeighborhoodWorld = {
  city: {
    name: "Berlin",
    architecture: { roofStyle: "flat", shutters: "#424b58", groundFloor: 1.2, shopFloor: 1.4, upperFloor: 1.1 },
    colors: { grass: "#8d9c7b", grassAlt: "#849371", paving: "#bdb8b0", warmPaving: "#c9beb0", stone: "#b9b4ac", cream: "#e5e0d7", iron: "#393d45", wood: "#8b705a", terracotta: "#a55d4d", flower: "#ba6682", foliage: "#69825b", foliageLight: "#8ea57c", foliageDark: "#465e3e", glass: "#566978", water: "#728b9b", waterLight: "#bccfd6", fruit: "#d4b565", produce: "#b8624b", yellow: "#e8b356", orange: "#c78a57", paper: "#ddd8cc", soil: "#665143", solar: "#334453", transit: "#dfb74e", sky: "#b8c8d0", horizon: "#e2ddd2", sun: "#ece4cd", sunset: "#dbb888" },
    transit: { kind: "tram", from: { x: 0, y: 7 }, to: { x: 11, y: 7 }, height: 0.1 }, drone: null, landmark: null,
  },
  tiles: Array.from({ length: 9 }, () => "=".repeat(12)), spawn: { x: 1, y: 6 },
  districts: [{ id: "kiez", name: "Spreeviertel", bounds: { x: 0, y: 0, width: 12, depth: 9 }, arrival: { x: 5, y: 4 } }],
  landmarks: [{ id: "pergola", kind: "solarPergola", x: 1, y: 5, width: 3, depth: 2, height: 2.8 }],
  transitRoutes: [{ id: "spree-pod", kind: "pod", points: [{ x: 0, y: 8, height: 0 }, { x: 11, y: 8, height: 0 }], speed: 1.8, dwell: 4 }],
  player: { skin: "#bd937b", hair: "#403630", shirt: "#656b89", trousers: "#45454d" },
  buildings: [
    { id: "wohnung", kind: "house", x: 0, y: 0, width: 3, depth: 3, floors: 4, wall: "#bcb5aa", roof: "#777775", sign: "Zuhause" },
    { id: "laden", kind: "shop", x: 4, y: 0, width: 3, depth: 3, floors: 2, wall: "#d2b6a1", roof: "#777775", sign: "Markt", hologram: true, place: "market" },
    { id: "cafe", kind: "restaurant", x: 8, y: 0, width: 3, depth: 3, floors: 3, wall: "#d1c9ae", roof: "#777775", sign: "Kaffee", rooftopGarden: true },
  ],
  props: [{ kind: "tree", x: 10, y: 6, blocks: true }],
  residents: [{ role: "merchant", x: 5, y: 4, visible: "always" }], walkers: [],
};

/** A pack with different ids and language exercises the referee without any Rome policy. */
export const berlinEpisodeFixture: EpisodePack = {
  ...italianNeighborhood, id: "berlin-fixture", language: "de", languageName: "German", world: berlinFixture,
  places: [{ id: "wohnung", name: "Zuhause", entrance: { x: 1, y: 6 } }, { id: "laden", name: "Markt", entrance: { x: 5, y: 4 } }],
  cast: { anja: { name: "Anja", role: "Verkäuferin", look: berlinFixture.player, place: "laden", schedule: { morning: "laden", afternoon: "laden", evening: "wohnung" }, speakingStyle: "Friendly Berlin German", personality: "Practical", wants: "Sell bread", relationships: {}, voiceId: "Kore" } },
  game: { home: "wohnung", initialWalletCents: 1000, moods: ["calm"], events: [], eventCooldownMs: 120000, eventChance: 0,
    missions: [{ id: "brot", title: "Ein Brot", goal: "Buy bread", kind: "story", place: "laden", characterId: "anja", minDay: 1, bands: ["low", "mid", "high"], parameters: { price: ["2.50"] }, complications: [{ id: "last", text: "Only one loaf remains", opening: "Das letzte Brot!", translation: "The last loaf!" }], maxTurns: 4, priceParameter: "price", rewards: [{ item: "bread", label: "Brot" }], result: { text: "Danke!", translation: "Thank you!" },
      stages: [{ id: "kaufen", goal: "Ask for bread and agree price", opening: { text: "Was darf es sein?", translation: "What would you like?" }, facts: ["brot", "preis"], requiredFacts: ["brot", "preis"], outcomes: ["bezahlt"], help: { nudge: "Ask for bread", chunks: ["Ein Brot"], reply: "Ein Brot, bitte. 2,50 Euro, ja." } }] }] },
};
