import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import type { CoachSurfaceContext, CoachSurfaceRef } from "../../../src/domains/l2-presence/model";
import { finalizeCoachSurfaceContext } from "../../../src/domains/l2-presence/context";
import { resolveChatHomeCoachContext } from "./home_surface_context";
import { resolveLifeCoachContext } from "../life_episode/coach_context";
import { resolvePracticeCoachContext } from "../practice/coach_context";
import {
  resolveReadingCoachContext,
  resolveReadingLabCoachContext,
  resolveReadingLabListCoachContext,
  resolveReadingListCoachContext,
} from "../reading/coach_context";
import {
  resolveTermCoachContext,
  resolveTermLibraryCoachContext,
} from "../vocabulary/coach_context";

export async function resolveCoachSurfaceContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: CoachSurfaceRef,
): Promise<CoachSurfaceContext> {
  let draft;
  switch (surface.kind) {
    case "life":
      draft = await resolveLifeCoachContext(ctx, learningProfile, surface);
      break;
    case "home":
      draft = await resolveChatHomeCoachContext(ctx, learningProfile, surface);
      break;
    case "reading_list":
      draft = await resolveReadingListCoachContext(ctx, learningProfile, surface);
      break;
    case "reading":
      draft = await resolveReadingCoachContext(ctx, learningProfile, surface);
      break;
    case "reading_lab_list":
      draft = await resolveReadingLabListCoachContext(ctx, learningProfile, surface);
      break;
    case "reading_lab":
      draft = await resolveReadingLabCoachContext(ctx, learningProfile, surface);
      break;
    case "practice":
      draft = await resolvePracticeCoachContext(ctx, learningProfile, surface);
      break;
    case "term_library":
      draft = await resolveTermLibraryCoachContext(ctx, learningProfile, surface);
      break;
    case "term":
      draft = await resolveTermCoachContext(ctx, learningProfile, surface);
      break;
    default: {
      const unreachable: never = surface;
      throw new ConvexError(`Unsupported coach surface: ${String(unreachable)}`);
    }
  }
  return finalizeCoachSurfaceContext(draft);
}
