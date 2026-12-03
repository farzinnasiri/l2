import { ConvexError, v, type Infer, type ObjectType } from "convex/values";
import { api } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import { savePhrasePackTerms } from "../vocabulary/interface";
import { FEATURES } from "../../../src/constants/features";
import type { AuthoredChallenge } from "../../../src/domains/challenges/model";
import type {
  ChatMessageCardV2,
  PhrasePack,
} from "../../../src/domains/vocabulary/phrase-pack";
import { assertTimeZone, localDateAt } from "../../platform/time/local_calendar";
import { latestChallenge, startLockIn } from "../learning_plan/lock_in";

type CardFields = Pick<ChatMessageCardV2, "template" | "title" | "subtitle" | "expectedOwnerRevision">;

function card(fields: CardFields, snapshot: object, ownerRef: object): ChatMessageCardV2 {
  return {
    ...fields,
    kind: "card_v2",
    version: 2,
    cardRevision: 1,
    phase: "offered",
    snapshotJson: JSON.stringify(snapshot),
    ownerRefJson: JSON.stringify(ownerRef),
  };
}

export function buildPhrasePackCard(pack: PhrasePack, existing = false): ChatMessageCardV2 {
  const items = pack.phrases.map((phrase, index) => ({ ...phrase, itemKey: String(index + 1) }));
  return {
    ...card({ template: "phrase_pack", title: pack.label, subtitle: pack.place }, {
      place: pack.place, label: pack.label, items,
    }, { label: pack.label }),
    phase: existing ? "ready" : "offered",
  };
}

export type CardLaunch =
  | { kind: "activity"; activityId: Id<"masteryMissions"> }
  | { kind: "roleplay"; channel: "in_person" | "text_messages" | "call"; situation: string; outcomeKey?: string }
  | { kind: "news"; region: string; topic?: string }
  | { kind: "practice" }
  | { kind: "life" };

export function buildSessionLaunchCard(title: string, launch: CardLaunch, subtitle?: string) {
  return card({ template: "session_launch", title, ...(subtitle ? { subtitle } : {}) }, launch, launch);
}

export function buildChallengeCard(challenge: AuthoredChallenge) {
  const { challengeKey, edition, title, outcome, summary, steps, days, dailyMinutes } = challenge;
  return card({ template: "challenge_card", title, subtitle: `${days} days · about ${dailyMinutes} min a day` }, {
    challengeKey, edition, outcome, summary, days, dailyMinutes, steps: steps.map(({ stepKey, title }) => ({ stepKey, title })),
  }, { challengeKey, edition });
}

export function isActiveCard(value: ChatMessageCardV2) {
  return value.phase === "offered" || value.phase === "ready";
}

type PackSnapshot = Omit<PhrasePack, "phrases"> & {
  items: Array<PhrasePack["phrases"][number] & { itemKey: string }>;
};

export function readPackSnapshot(value: ChatMessageCardV2): PackSnapshot {
  return JSON.parse(value.snapshotJson) as PackSnapshot;
}

export const applyCardActionArgs = {
  learningProfileId: v.id("learningProfiles"),
  messageId: v.id("chatMessages"),
  expectedCardRevision: v.number(),
  action: v.union(v.literal("primary"), v.literal("save_selection"), v.literal("dismiss")),
  itemKeys: v.optional(v.array(v.string())),
  submissionId: v.string(),
  /** The device's IANA time zone, so a lock-in started from chat counts days where the learner is. */
  timeZone: v.optional(v.string()),
};

export const cardActionResultValidator = v.union(
  v.object({ status: v.literal("applied"), cardRevision: v.number(), resultJson: v.string() }),
  v.object({ status: v.literal("stale"), currentRevision: v.number() }),
  v.object({ status: v.literal("owner_changed") }),
  v.object({ status: v.literal("unavailable") }),
);
export type CardActionResult = Infer<typeof cardActionResultValidator>;

async function launchFromCard(
  ctx: MutationCtx,
  conversation: Doc<"chatSessions">,
  messageId: Id<"chatMessages">,
  launch: CardLaunch,
) {
  const { learningProfileId } = conversation;
  switch (launch.kind) {
    case "activity": {
      const activity = await ctx.db.get(launch.activityId);
      if (!activity || activity.learningProfileId !== learningProfileId) return null;
      const target = await ctx.runMutation(api.domains.learning_plan.interface.openActivity, {
        learningProfileId, activityId: launch.activityId,
      });
      const path = target.kind === "practice" ? "/practice" : target.kind === "reading" ? "/feed" : "/home";
      return { route: `${path}?activity=${encodeURIComponent(launch.activityId)}`, launch: target };
    }
    case "roleplay":
    case "news":
      if (launch.kind === "roleplay" ? launch.channel === "call" && !FEATURES.PRACTICE_CALLS_ENABLED : !FEATURES.READING_LAB_NEWS_ENABLED) return null;
      // The destination runs the paid, authenticated owner action with this key.
      return {
        route: launch.kind === "roleplay" ? "/home?mode=roleplay" : "/home?mode=reading_lab",
        launch,
        clientRequestId: `chat-card:${messageId}`,
        generalConversationId: conversation._id,
        coachSessionId: conversation.coachSessionId,
      };
    case "practice":
      return { route: "/practice?mode=smart&size=10" };
    case "life":
      return { route: "/life" };
  }
}

export async function applyCardActionImpl(
  ctx: MutationCtx,
  args: ObjectType<typeof applyCardActionArgs>,
): Promise<CardActionResult> {
  const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
  const keys = args.itemKeys ? [...new Set(args.itemKeys)].sort() : undefined;
  if (!args.submissionId.trim() || args.submissionId.length > 256
    || (args.itemKeys?.length ?? 0) > 32
    || (args.action === "save_selection" && !keys?.length)
    || (args.action === "dismiss" && keys)) throw new ConvexError("Invalid card action");

  const fingerprint = JSON.stringify([args.messageId, args.expectedCardRevision, args.action, keys ?? null]);
  const previous = await ctx.db.query("chatActionReceipts")
    .withIndex("by_learningProfileId_and_submissionId", (q) =>
      q.eq("learningProfileId", args.learningProfileId).eq("submissionId", args.submissionId))
    .unique();
  if (previous) {
    if (previous.fingerprint !== fingerprint) throw new ConvexError("Submission ID already used");
    if (previous.status === "completed" && previous.resultJson) {
      return JSON.parse(previous.resultJson) as CardActionResult;
    }
    return { status: "unavailable" };
  }

  const message = await ctx.db.get(args.messageId);
  const current = message?.ui;
  if (!message || message.role !== "assistant" || current?.kind !== "card_v2") {
    throw new ConvexError("Card not found");
  }
  const conversation = await ctx.db.get(message.sessionId);
  if (!conversation || conversation.learningProfileId !== learningProfile._id) {
    throw new ConvexError("Card not found");
  }

  if (args.action === "primary") {
    const applied = await ctx.db.query("chatActionReceipts")
      .withIndex("by_messageId_and_cardRevision_and_action", (q) =>
        q.eq("messageId", message._id).eq("cardRevision", args.expectedCardRevision).eq("action", "primary"))
      .first();
    if (applied?.status === "completed" && applied.resultJson && applied.fingerprint === fingerprint) {
      // Bind the second device's submission ID too, so all retries have the same semantics.
      const now = Date.now();
      await ctx.db.insert("chatActionReceipts", {
        learningProfileId: learningProfile._id, conversationId: conversation._id, messageId: message._id,
        submissionId: args.submissionId, cardRevision: args.expectedCardRevision, action: "primary_replay",
        fingerprint, status: "completed", resultJson: applied.resultJson, createdAt: now, updatedAt: now,
      });
      return JSON.parse(applied.resultJson) as CardActionResult;
    }
  }
  if (current.cardRevision !== args.expectedCardRevision) {
    return { status: "stale", currentRevision: current.cardRevision };
  }
  if (args.action === "dismiss" ? current.phase === "withdrawn" || current.phase === "applied" : !isActiveCard(current)) {
    return { status: "unavailable" };
  }

  const now = Date.now();
  let phase: ChatMessageCardV2["phase"] = "applied";
  let result: object;
  if (args.action === "dismiss") {
    phase = "withdrawn";
    result = { dismissed: true };
  } else {
    if (current.template !== "phrase_pack" && (args.action !== "primary" || keys)) {
      throw new ConvexError("This card does not support phrase selection");
    }
    switch (current.template) {
      case "phrase_pack": {
        const { place, label, items } = readPackSnapshot(current);
        const selected = keys ? new Set(keys) : null;
        const phrases = items.filter(({ itemKey }) => !selected || selected.has(itemKey));
        if (!phrases.length || (selected && phrases.length !== selected.size)) {
          throw new ConvexError("Select phrases from this card");
        }
        const { savedItemKeys = [] } = JSON.parse(current.lastResultJson ?? "{}") as { savedItemKeys?: string[] };
        const alreadySaved = new Set(savedItemKeys);
        const saved = await savePhrasePackTerms(ctx, {
          learningProfileId: learningProfile._id, place, label,
          phrases: phrases.filter(({ itemKey }) => !alreadySaved.has(itemKey)),
        });
        result = { ...saved, savedItemKeys: [...new Set([...savedItemKeys, ...phrases.map(({ itemKey }) => itemKey)])] };
        phase = "ready";
        break;
      }
      // Cards from the retired planning flow stay in chat history but can't act.
      case "plan_proposal":
      case "attempt_receipt":
        return { status: "unavailable" };
      case "challenge_card": {
        const { challengeKey, edition } = JSON.parse(current.ownerRefJson) as { challengeKey: string; edition: number };
        const definition = await latestChallenge(ctx, learningProfile, challengeKey);
        if (!FEATURES.REAL_WORLD_CHALLENGES_ENABLED) return { status: "unavailable" };
        if (definition?.edition !== edition || definition.language !== learningProfile.language) {
          return { status: "owner_changed" };
        }
        const timeZone = args.timeZone ? assertTimeZone(args.timeZone)
          : (await ctx.db.query("masteryPlans")
            .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", learningProfile._id))
            .order("desc").first())?.timeZone ?? learningProfile.budgetTimeZone ?? "UTC";
        const started = await startLockIn(ctx, {
          learningProfile, challengeKey, localDate: localDateAt(now, timeZone), timeZone, now,
        });
        result = { enrollmentId: started.enrollmentId };
        break;
      }
      case "session_launch": {
        const launched = await launchFromCard(ctx, conversation, message._id, JSON.parse(current.ownerRefJson) as CardLaunch);
        if (!launched) return { status: "unavailable" };
        result = launched;
        break;
      }
    }
  }
  const resultJson = JSON.stringify(result);
  const cardRevision = current.cardRevision + 1;
  const response = { status: "applied", cardRevision, resultJson } as const;
  await ctx.db.patch(message._id, { ui: { ...current, phase, cardRevision, lastResultJson: resultJson } });
  await ctx.db.insert("chatActionReceipts", {
    learningProfileId: learningProfile._id, conversationId: conversation._id, messageId: message._id,
    submissionId: args.submissionId, cardRevision: current.cardRevision, action: args.action, fingerprint,
    status: "completed", resultJson: JSON.stringify(response), createdAt: now, updatedAt: now,
  });
  return response;
}
