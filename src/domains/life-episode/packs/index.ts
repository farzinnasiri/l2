import type { LifeWorldPack } from "../world-pack";
import { italianWorld } from "./italian-world";

export const LIFE_WORLD_PACKS: readonly LifeWorldPack[] = [italianWorld];

export function lifeWorldPackById(id: string): LifeWorldPack | undefined {
  return LIFE_WORLD_PACKS.find(pack => pack.id === id);
}

export function lifeWorldPackForLanguage(language: string): LifeWorldPack | undefined {
  const locale = language.trim().toLowerCase().replaceAll("_", "-");
  return LIFE_WORLD_PACKS.find(pack => pack.locale.toLowerCase() === locale) ??
    LIFE_WORLD_PACKS.find(pack => pack.language === locale.split("-")[0]);
}
