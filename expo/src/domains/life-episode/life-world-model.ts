import { characterVenueAtTime, timeSlotForMinutes, venueOpenAtMinutes } from '@backend/domains/life_episode/clock';
import type { LifeGameState } from '@backend/domains/life_episode/game_model';
import type { LifeCharacter, LifePoint, LifeRect, LifeVenue, LifeWorldPack } from '@backend/domains/life_episode/world_pack';

export type LifeDestination = { venueId: string; characterId?: string; missionId?: string; interact?: boolean };

export function charactersAt(pack: LifeWorldPack, state: LifeGameState, venueId: string) {
  const slot = timeSlotForMinutes(state.dayMinutes);
  return pack.characters.filter(character => characterVenueAtTime(character, slot) === venueId);
}

export function quarterAt(pack: LifeWorldPack, point: LifePoint) {
  return pack.quarters.find(({ bounds: b }) =>
    point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height,
  );
}

export function missionAt(pack: LifeWorldPack, state: LifeGameState, venue: LifeVenue, characterId?: string, missionId?: string) {
  const slot = timeSlotForMinutes(state.dayMinutes);
  if (!venueOpenAtMinutes(venue, state.dayMinutes)) return undefined;
  return pack.missions.find(mission => mission.placeId === venue.id &&
    (!characterId || mission.characterId === characterId) && (!missionId || mission.id === missionId) &&
    (!mission.timeSlots || mission.timeSlots.includes(slot)) &&
    state.board.some(run => run.missionId === mission.id && run.status === 'available') &&
    pack.characters.some(character => character.id === mission.characterId && characterVenueAtTime(character, slot) === venue.id));
}

export const familiarityLabels = { stranger: 'New face', recognized: 'Recognized', regular: 'Regular', friend: 'Friend' };

export function familiarity(state: LifeGameState, character: LifeCharacter, memory?: { familiarity: keyof typeof familiarityLabels }) {
  return familiarityLabels[state.relationships[character.id]?.familiarity ?? memory?.familiarity ?? 'stranger'];
}

export function lifeMoney(pack: LifeWorldPack, cents: number) {
  return new Intl.NumberFormat('en', { style: 'currency', currency: pack.currency }).format(cents / 100);
}

export function regionLabel(character: LifeCharacter) {
  return character.originRegion.replace(/, .*? \((.+)\)$/, ' · $1');
}

export function atlasCrop(sprite: LifeRect | { row: number; column: number }, width: number, height: number, grid?: { columns: number; rows: number }) {
  if ('x' in sprite) return sprite;
  if (!grid) throw new Error('Grid sprite needs atlas dimensions');
  const x = Math.floor(sprite.column * width / grid.columns);
  const y = Math.floor(sprite.row * height / grid.rows);
  return { x, y, width: Math.floor((sprite.column + 1) * width / grid.columns) - x,
    height: Math.floor((sprite.row + 1) * height / grid.rows) - y };
}
