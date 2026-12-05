import { makeFunctionReference } from 'convex/server';
import type { Id } from '@backend/_generated/dataModel';
import type { LifeAvatar, LifeRelationship } from '@backend/domains/life_episode/game_model';

export type LifeEngagement = {
  activeSeconds: number;
  missionsCompleted: number;
  freeTalkTurns: number;
  batteryGainEstimate: number;
};

type WorldRequest = { learningProfileId: Id<'learningProfiles'>; packId: string; localDate: string; timeZone: string };
type Save = { stateJson: string; version: number };

export const lifeApi = {
  loadState: makeFunctionReference<'query', WorldRequest, {
    save: Save | null;
    memories: Record<string, LifeRelationship & { factsCount: number }>;
    todayEngagement: LifeEngagement;
    canTalk: boolean;
    languageBattery: number;
  }>('domains/life_episode/interface:loadState'),
  initGame: makeFunctionReference<'mutation', WorldRequest & { name: string; avatar: LifeAvatar }, Save>(
    'domains/life_episode/interface:initGame',
  ),
  syncCheckpoint: makeFunctionReference<'mutation', WorldRequest & { version: number; eventsJson: string },
    Save & { todayEngagement: LifeEngagement }>('domains/life_episode/interface:syncCheckpoint'),
  talkTurn: makeFunctionReference<'action', WorldRequest & { version: number; turnId: string; dialogueId: string; utterance: string; greeting: boolean },
    Save & { resultJson: string; latencyMs: number }>('domains/life_episode/actions_interface:talkTurn'),
  savePhrase: makeFunctionReference<'mutation', { learningProfileId: Id<'learningProfiles'>; text: string; translation: string; contextSentence?: string; sourceLabel?: string },
    { termId: Id<'terms'>; created: boolean }>('domains/life_episode/interface:savePhrase'),
};

export function localLifeDate() {
  const now = new Date();
  return {
    localDate: [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-'),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  };
}
