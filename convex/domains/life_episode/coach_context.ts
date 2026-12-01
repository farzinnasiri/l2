import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import type { CoachSurfaceContextDraft, CoachSurfaceRef } from "../../../src/domains/l2-presence/model";
import { formatGameClock, timeSlotForMinutes, venueOpenAtMinutes } from "../../../src/domains/life-episode/clock";
import { activeMissionFor, characterAtPlace, interpolateLifeText } from "../../../src/domains/life-episode/game-engine";
import { findSave, readSave, requireLifePack } from "./commands";
import { findMemory } from "./memory";

export async function resolveLifeCoachContext(
  ctx: QueryCtx,
  profile: Doc<"learningProfiles">,
  surface: Extract<CoachSurfaceRef, { kind: "life" }>,
): Promise<CoachSurfaceContextDraft> {
  const pack = requireLifePack(surface.packId, profile.language);
  const draft: CoachSurfaceContextDraft = {
    kind: "life", label: pack.name, facts: [`Neighborhood: ${pack.name}`],
    transientState: [], material: [], omissions: [],
  };
  const save = await findSave(ctx, profile._id, pack.id);
  if (!save) {
    draft.omissions.push({ code: "reference_unavailable", message: "The learner has not started this Life world yet." });
    return draft;
  }
  const state = readSave(save);
  const venue = pack.venues.find(entry => entry.id === state.placeId);
  const { x, y } = state.playerPos;
  const quarter = pack.quarters.find(entry => venue ? entry.id === venue.quarterId :
    x >= entry.bounds.x && x <= entry.bounds.x + entry.bounds.width &&
    y >= entry.bounds.y && y <= entry.bounds.y + entry.bounds.height);
  if (quarter) draft.facts.push(`Quarter: ${quarter.name}`);
  if (venue) draft.facts.push(`Near ${venue.name} (${venueOpenAtMinutes(venue, state.dayMinutes) ? "open" : "closed"}).`);
  draft.facts.push(`Day ${state.day}, ${formatGameClock(state.dayMinutes)} (${timeSlotForMinutes(state.dayMinutes)}).`);
  const bag = Object.values(state.bag).slice(0, 10).map(item => `${item.count} × ${item.label}`).join(", ");
  const wallet = new Intl.NumberFormat(pack.locale, { style: "currency", currency: pack.currency }).format(state.walletCents / 100);
  draft.facts.push(`Wallet: ${wallet}. Bag: ${bag || "empty"}.`);

  const dialogue = state.dialogue;
  const mission = activeMissionFor(pack, state);
  if (mission) {
    const active = dialogue?.mode === "mission" ? dialogue : null;
    const run = active?.run ?? state.board.find(entry => entry.missionId === mission.id);
    const stage = mission.stages[active?.stageIndex ?? 0];
    const goal = interpolateLifeText(stage?.goal ?? mission.goal, run?.parameters ?? {}, state.name);
    draft.facts.push(`Mission: ${mission.title} (${run?.status ?? "available"}). Goal: ${goal}`);
    if (run?.status !== "completed" && stage) {
      const missing = stage.requiredFacts.filter(fact => !active?.stageFacts.includes(fact));
      draft.facts.push(`Remaining required details: ${missing.join(", ") || "none"}.`);
    }
  }

  const character = pack.characters.find(entry => dialogue
    ? entry.id === dialogue.characterId
    : entry.id === surface.characterId && characterAtPlace(pack, state, entry.id));
  if (character) {
    const memory = await findMemory(ctx, profile._id, pack.id, character.id);
    draft.facts.push(`NPC: ${character.name}, ${character.role}, from ${character.originRegion}.`);
    draft.facts.push(`Speaking style: ${character.speakingStyle}. Familiarity: ${memory?.familiarity ?? "stranger"} (${memory?.meetings ?? 0} meetings).`);
    if (memory?.facts.length || memory?.openThreads.length) draft.material.push({
      kind: "product_content", label: `${character.name}'s remembered details`,
      text: [...memory.facts.slice(0, 3), ...memory.openThreads.slice(0, 2)].map(fact => fact.text).join("\n"),
    });
  }
  const lines = dialogue?.lines.filter(line => line.speakerId === character?.id).slice(-4) ?? [];
  if (lines.length) draft.material.unshift({
    kind: "product_content", label: "Recent NPC lines",
    text: lines.map(line => `${line.text}\n${line.translation}`).join("\n\n"),
  });
  return draft;
}
