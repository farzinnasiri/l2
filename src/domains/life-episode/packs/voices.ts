/** Content-owned voice casting, keyed by pack and speaker rather than by city in the player. */
export const episodeVoices: Record<string, Readonly<Record<string, string>>> = {
  "italian-neighborhood": {
    merchant: "Sulafat", // Rita: warm.
    courier: "Fenrir", // Davide: brisk and energetic.
    host: "Charon", // Nino: measured and informative.
    colleague: "Leda", // Chiara: youthful and friendly.
    stationkeeper: "Schedar",
    pharmacist: "Kore",
    barista: "Zephyr",
    neighbor: "Puck",
    bruno: "Schedar",
    giulia: "Zephyr",
    marco: "Puck",
  },
};
