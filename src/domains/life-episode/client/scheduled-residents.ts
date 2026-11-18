import type { EpisodePack } from "../episode-pack";
import { missionFor } from "../episode-pack";
import type { Episode } from "../model";

/** Where each character stands right now. Kept separate from the city so the static world never changes identity. */
export function scheduledResidents(pack: EpisodePack, timeSlot: Episode["timeSlot"], missionId?: string): EpisodePack["world"]["residents"] {
  const mission = missionFor(pack, missionId);
  const residents = Object.entries(pack.cast).flatMap(([role, card]) => {
    const placeId = role === mission?.characterId ? mission.place : card.schedule?.[timeSlot] ?? card.place;
    const place = pack.places.find(p => p.id === placeId);
    const authored = pack.world.residents.find(r => r.role === role);
    if (!place) return authored ? [{ ...authored, visible: "always" as const }] : [];
    if (authored && Math.hypot(authored.x - place.entrance.x, authored.y - place.entrance.y) < 2.5) return [{ ...authored, visible: "always" as const }];
    return [{ role, x: place.entrance.x + 0.65, y: place.entrance.y - 0.65, visible: "always" as const }];
  });
  return residents;
}
