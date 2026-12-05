import { ConvexError, v, type Infer, type ObjectType } from "convex/values";
import { api } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import { savePhrasePackTerms } from "../vocabulary/interface";
import type { SessionLaunch } from "../../../shared/coaching/session_launch";
import type { AuthoredChallenge } from "../../../shared/challenges/model";
import type {
  ChatMessageCardV2,
  PhrasePack,
} from "../../../shared/vocabulary/phrase_pack";
import { beginAgreedChallenge, latestChallenge } from "../learning_plan/lock_in";
import { acceptProposal, declineProposal, proposeChallenge } from "../learning_plan/agreement";
import { advanceLearnerDay } from "../learning_profile/clock";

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

export type CardLaunch = SessionLaunch<Id<"masteryMissions">>;

export function buildSessionLaunchCard(title: string, launch: CardLaunch, subtitle?: string) {
  return card({ template: "session_launch", title, ...(subtitle ? { subtitle } : {}) }, launch, launch);
}

export function buildChallengeCard(challenge: AuthoredChallenge) {
  const { challengeKey, edition, title, outcome, summary, steps, days, dailyMinutes } = challenge;
  return card({ template: "challenge_card", title, subtitle: `${days} days · about ${dailyMinutes} min a day` }, {
    challengeKey, edition, outcome, summary, days, dailyMinutes, steps: steps.map(({ stepKey, title }) => ({ stepKey, title })),
  }, { challengeKey, edition });
}

type ChallengeCardOwner = { challengeKey: string; edition: number; revisionId?: Id<"planAgreementRevisions"> };

async function offeredChallenge(ctx: MutationCtx, learningProfile: Doc<"learningProfiles">, offered: ChatMessageCardV2) {
  const { challengeKey, edition } = JSON.parse(offered.ownerRefJson) as ChallengeCardOwner;
  const challenge = await latestChallenge(ctx, learningProfile, challengeKey);
  if (challenge?.edition !== edition) throw new ConvexError("Challenge is unavailable");
  return challenge;
}

export async function checkOfferedCard(ctx: MutationCtx, learningProfile: Doc<"learningProfiles">, offered: ChatMessageCardV2) {
  if (offered.template === "challenge_card") await offeredChallenge(ctx, learningProfile, offered);
}

export async function proposeChallengeCard(
  ctx: MutationCtx,
  learningProfile: Doc<"learningProfiles">,
  offered: ChatMessageCardV2,
): Promise<ChatMessageCardV2> {
  if (offered.template !== "challenge_card") return offered;
  const owner = JSON.parse(offered.ownerRefJson) as ChallengeCardOwner;
  if (owner.revisionId && (await ctx.db.get(owner.revisionId))?.status === "proposed") return offered;
  const challenge = await offeredChallenge(ctx, learningProfile, offered);
  const now = Date.now();
  const { localDate, timeZone } = await advanceLearnerDay(ctx, learningProfile, now);
  const revisionId = await proposeChallenge(ctx, {
    learningProfileId: learningProfile._id, challenge, proposedBy: "l2", localDate, timeZone, now,
  });
  return { ...offered, ownerRefJson: JSON.stringify({ challengeKey: owner.challengeKey, edition: owner.edition, revisionId }) };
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
    if (current.template === "challenge_card") {
      const { revisionId } = JSON.parse(current.ownerRefJson) as ChallengeCardOwner;
      if (revisionId) await declineProposal(ctx, revisionId, now);
    }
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
        const { challengeKey, edition, revisionId } = JSON.parse(current.ownerRefJson) as ChallengeCardOwner;
        const definition = await latestChallenge(ctx, learningProfile, challengeKey);
        if (definition?.edition !== edition || definition.language !== learningProfile.language) {
          return { status: "owner_changed" };
        }
        const { localDate, timeZone } = await advanceLearnerDay(ctx, learningProfile, now);
        if (!revisionId) return { status: "owner_changed" };
        const proposal = await ctx.db.get(revisionId);
        if (proposal?.status !== "proposed" || proposal.learningProfileId !== learningProfile._id) return { status: "owner_changed" };
        const agreement = await acceptProposal(ctx, { revisionId, challenge: definition, localDate, timeZone, now })
          .catch((error: unknown) => {
            if (error instanceof ConvexError) return null;
            throw error;
          });
        if (!agreement) return { status: "owner_changed" };
        await beginAgreedChallenge(ctx, { learningProfile, challenge: definition, localDate, now });
        result = { agreementId: agreement._id };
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
