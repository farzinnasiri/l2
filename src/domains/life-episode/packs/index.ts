import { italianNeighborhood } from "./italian-neighborhood";
import type { EpisodePack } from "../episode-pack";

const packs: EpisodePack[] = [italianNeighborhood];
export function episodePackById(id: string): EpisodePack | null { return packs.find(pack => pack.id === id) ?? null; }
export function episodePackForLanguage(language: string): EpisodePack | null { return packs.find(pack => pack.language === language) ?? null; }

export { italianNeighborhood as defaultEpisodePack } from "./italian-neighborhood";
