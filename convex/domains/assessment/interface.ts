import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import { emitSuccess } from "../../platform/observability/wide_events";
import { collectLearningPlanState } from "../learning_plan/evidence";
import { calculateLevelReadiness } from "../learning_plan/level_readiness";
import { localDateAt } from "../../platform/time/local_calendar";
import {
  ASSESSMENT_POLICY,
  buildExamReport,
} from "../../../src/domains/assessment/policy";
import { publicTask, selectExamTasks } from "./bank";
import { reviewValidator } from "./validators";
import { resolveCoachEntitlement } from "../coach_access/policy";

type ReadCtx = QueryCtx | MutationCtx;
const examArgs = { examinationId: v.id("examinations") };
const REVIEW_TIMEOUT = 10 * 60_000;

async function owned(ctx: ReadCtx, id: Id<"examinations">) {
  const examination = await ctx.db.get(id);
  if (!examination) throw new ConvexError("Examination not found.");
  const owner = await requireCompletedLearningProfile(
    ctx,
    examination.learningProfileId,
  );
  return { examination, ...owner };
}
async function stored(ctx: ReadCtx, id: Id<"examinations">) {
  const examination = await ctx.db.get(id);
  const learningProfile = examination
    ? await ctx.db.get(examination.learningProfileId)
    : null;
  if (
    !examination ||
    !learningProfile ||
    learningProfile.setupStatus !== "completed"
  )
    throw new ConvexError("Examination not found.");
  return { examination, learningProfile, userId: learningProfile.userId };
}
function editable(examination: Doc<"examinations">, taskId: string) {
  if (examination.status !== "active")
    throw new ConvexError("This examination has already been submitted.");
  const task = examination.tasks.find((item) => item.id === taskId);
  if (!task) throw new ConvexError("Examination question not found.");
  return task;
}
async function responseRow(
  ctx: ReadCtx,
  id: Id<"examinations">,
  taskId: string,
) {
  return await ctx.db
    .query("examinationResponses")
    .withIndex("by_examinationId_and_taskId", (q) =>
      q.eq("examinationId", id).eq("taskId", taskId),
    )
    .unique();
}
async function writeResponse(
  ctx: MutationCtx,
  id: Id<"examinations">,
  taskId: string,
  fields: Partial<Doc<"examinationResponses">>,
) {
  const existing = await responseRow(ctx, id, taskId);
  if (existing) {
    await ctx.db.patch(existing._id, { ...fields, updatedAt: Date.now() });
    return existing._id;
  }
  return await ctx.db.insert("examinationResponses", {
    examinationId: id,
    taskId,
    text: "",
    choices: [],
    playbackCount: 0,
    ...fields,
    updatedAt: Date.now(),
  });
}
async function eligibility(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const latest = await ctx.db
    .query("examinations")
    .withIndex("by_learningProfileId_and_submittedAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .order("desc")
    .first();
  const nextAvailableAt =
    latest?.submittedAt === undefined
      ? 0
      : latest.submittedAt + ASSESSMENT_POLICY.daysBetweenChecks * 86_400_000;
  const active =
    (
      await Promise.all(
        ["active", "reviewing", "review_failed"].map((status) =>
          ctx.db
            .query("examinations")
            .withIndex("by_learningProfileId_and_status", (q) =>
              q
                .eq("learningProfileId", learningProfileId)
                .eq(
                  "status",
                  status as "active" | "reviewing" | "review_failed",
                ),
            )
            .unique(),
        ),
      )
    ).find(Boolean) ?? null;
  return { active, nextAvailableAt };
}

export const availability = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const { active, nextAvailableAt } = await eligibility(
      ctx,
      learningProfile._id,
    );
    return {
      currentLevel: learningProfile.proficiency ?? 1,
      activeExaminationId: active?._id ?? null,
      status: active?.status ?? null,
      nextAvailableAt,
      canStart:
        learningProfile.language === "it" &&
        !active &&
        Date.now() >= nextAvailableAt,
    };
  },
});

export const begin = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), timeZone: v.string() },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    if (learningProfile.language !== "it")
      throw new ConvexError("Level checks are available for Italian.");
    if (args.timeZone.length > 80) throw new ConvexError("Invalid time zone.");
    localDateAt(Date.now(), args.timeZone);
    const { active, nextAvailableAt } = await eligibility(
      ctx,
      learningProfile._id,
    );
    if (active) return active._id;
    if (Date.now() < nextAvailableAt)
      throw new ConvexError(
        "Your next level check is available seven days after your last submission.",
      );
    const recent = await ctx.db
      .query("examinations")
      .withIndex("by_learningProfileId_and_startedAt", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .order("desc")
      .take(4);
    const startingLevel = learningProfile.proficiency ?? 1;
    const tasks = selectExamTasks(
      startingLevel,
      recent.flatMap((row) => row.tasks.map((task) => task.id)),
    );
    const now = Date.now();
    const id = await ctx.db.insert("examinations", {
      learningProfileId: learningProfile._id,
      startingLevel,
      tasks,
      timeZone: args.timeZone,
      policyVersion: ASSESSMENT_POLICY.version,
      status: "active",
      startedAt: now,
      updatedAt: now,
      taskIndex: 0,
      questionIndex: 0,
      reviewRevision: 0,
    });
    await emitSuccess(ctx, "examination", String(userId), {
      "examination.id": String(id),
      "examination.stage": "started",
      "examination.level": startingLevel,
    });
    return id;
  },
});

export const get = query({
  args: examArgs,
  handler: async (ctx, args) => {
    const { examination } = await owned(ctx, args.examinationId);
    const rows = await ctx.db
      .query("examinationResponses")
      .withIndex("by_examinationId_and_taskId", (q) =>
        q.eq("examinationId", examination._id),
      )
      .take(14);
    return {
      id: examination._id,
      startingLevel: examination.startingLevel,
      startedAt: examination.startedAt,
      estimatedMinutes: Math.ceil(
        examination.tasks.reduce(
          (sum, task) => sum + task.estimatedSeconds,
          0,
        ) / 60,
      ),
      tasks: examination.tasks.map(publicTask),
      status: examination.status,
      taskIndex: examination.taskIndex,
      questionIndex: examination.questionIndex,
      report: examination.report ?? null,
      application: examination.application ?? null,
      error: examination.reviewError ?? null,
      responses: await Promise.all(
        rows.map(async (row) => ({
          taskId: row.taskId,
          choices: row.choices,
          text: row.transcript ?? row.text,
          playbackCount: row.playbackCount,
          ...(row.audioStorageId
            ? {
                audioStorageId: row.audioStorageId,
                audioUrl:
                  (await ctx.storage.getUrl(row.audioStorageId)) ?? undefined,
                mimeType: row.mimeType,
                audioSeconds: row.audioSeconds,
              }
            : {}),
          ...(examination.status === "completed" && row.listeningStorageId
            ? {
                listeningAudioUrl:
                  (await ctx.storage.getUrl(row.listeningStorageId)) ??
                  undefined,
              }
            : {}),
        })),
      ),
    };
  },
});

export const history = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const results = await ctx.db
      .query("examinations")
      .withIndex("by_learningProfileId_and_status", (q) =>
        q
          .eq("learningProfileId", args.learningProfileId)
          .eq("status", "completed"),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...results,
      page: results.page.map((row) => ({
        id: row._id,
        completedAt: row.completedAt!,
        startingLevel: row.startingLevel,
        score: row.report?.score ?? null,
        complete: row.report?.complete ?? false,
      })),
    };
  },
});

export const saveResponse = mutation({
  args: {
    ...examArgs,
    taskId: v.string(),
    choices: v.array(v.number()),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const { examination } = await owned(ctx, args.examinationId);
    const task = editable(examination, args.taskId);
    const count =
      task.kind === "comprehension"
        ? task.questions.length
        : task.kind === "choice"
          ? 1
          : 0;
    if (
      args.text.length > (task.kind === "gap" ? 300 : 6000) ||
      args.choices.length > count ||
      args.choices.some(
        (choice, i) =>
          !Number.isInteger(choice) ||
          choice < -1 ||
          choice >=
            (task.kind === "comprehension"
              ? task.questions[i].options.length
              : task.kind === "choice"
                ? task.options.length
                : 0),
      )
    )
      throw new ConvexError("Invalid examination response.");
    await writeResponse(ctx, examination._id, task.id, {
      choices: args.choices,
      text: task.section === "speaking" ? "" : args.text,
    });
  },
});

export const move = mutation({
  args: { ...examArgs, taskIndex: v.number(), questionIndex: v.number() },
  handler: async (ctx, args) => {
    const { examination } = await owned(ctx, args.examinationId);
    const task = examination.tasks[args.taskIndex];
    if (
      !Number.isInteger(args.taskIndex) ||
      !Number.isInteger(args.questionIndex) ||
      !task ||
      args.questionIndex < 0 ||
      args.questionIndex >=
        (task.kind === "comprehension" ? task.questions.length : 1)
    )
      throw new ConvexError("Invalid question position.");
    editable(examination, task.id);
    await ctx.db.patch(examination._id, {
      taskIndex: args.taskIndex,
      questionIndex: args.questionIndex,
      updatedAt: Date.now(),
    });
  },
});

export const abandon = mutation({
  args: examArgs,
  handler: async (ctx, args) => {
    const { examination } = await owned(ctx, args.examinationId);
    if (examination.status !== "active")
      throw new ConvexError("A submitted examination cannot be restarted.");
    await ctx.db.patch(examination._id, {
      status: "abandoned",
      updatedAt: Date.now(),
    });
  },
});

export const readPrivate = internalQuery({
  args: examArgs,
  handler: async (ctx, args) => {
    const context = await stored(ctx, args.examinationId);
    return {
      ...context,
      responses: await ctx.db
        .query("examinationResponses")
        .withIndex("by_examinationId_and_taskId", (q) =>
          q.eq("examinationId", context.examination._id),
        )
        .take(14),
    };
  },
});
export const readOwned = internalQuery({
  args: examArgs,
  handler: async (ctx, args) => {
    const context = await owned(ctx, args.examinationId);
    return {
      ...context,
      responses: await ctx.db
        .query("examinationResponses")
        .withIndex("by_examinationId_and_taskId", (q) =>
          q.eq("examinationId", context.examination._id),
        )
        .take(14),
    };
  },
});

export const attachRecording = internalMutation({
  args: {
    ...examArgs,
    taskId: v.string(),
    storageId: v.id("_storage"),
    mimeType: v.string(),
    audioSeconds: v.number(),
  },
  handler: async (ctx, args) => {
    const { examination } = await owned(ctx, args.examinationId);
    const task = editable(examination, args.taskId);
    if (task.section !== "speaking" || task.kind !== "production")
      throw new ConvexError("This question does not accept a recording.");
    const meta = await ctx.db.system.get(args.storageId);
    if (
      !meta ||
      meta.size > 1_500_000 ||
      !meta.contentType?.startsWith("audio/") ||
      !Number.isFinite(args.audioSeconds) ||
      args.audioSeconds < 0 ||
      args.audioSeconds > 120
    )
      throw new ConvexError("Invalid recording. Keep it under two minutes.");
    const previous = await responseRow(ctx, examination._id, task.id);
    await writeResponse(ctx, examination._id, task.id, {
      audioStorageId: args.storageId,
      mimeType: args.mimeType,
      audioSeconds: args.audioSeconds,
      transcript: undefined,
    });
    if (previous?.audioStorageId && previous.audioStorageId !== args.storageId)
      await ctx.storage.delete(previous.audioStorageId);
  },
});

export const recordListening = internalMutation({
  args: { ...examArgs, taskId: v.string(), storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const { examination } = await owned(ctx, args.examinationId);
    const task = editable(examination, args.taskId);
    if (task.section !== "listening")
      throw new ConvexError("Listening question not found.");
    const previous = await responseRow(ctx, examination._id, task.id);
    if ((previous?.playbackCount ?? 0) >= 2)
      throw new ConvexError("You have used both listens for this recording.");
    await writeResponse(ctx, examination._id, task.id, {
      listeningStorageId: previous?.listeningStorageId ?? args.storageId,
      playbackCount: (previous?.playbackCount ?? 0) + 1,
    });
    if (
      previous?.listeningStorageId &&
      previous.listeningStorageId !== args.storageId
    )
      await ctx.storage.delete(args.storageId);
  },
});

export const saveTranscript = internalMutation({
  args: {
    ...examArgs,
    taskId: v.string(),
    revision: v.number(),
    transcript: v.string(),
  },
  handler: async (ctx, args) => {
    const { examination } = await stored(ctx, args.examinationId);
    if (
      examination.status !== "reviewing" ||
      examination.reviewRevision !== args.revision
    )
      return;
    if (args.transcript.length > 20000)
      throw new ConvexError("The transcript is too long.");
    await writeResponse(ctx, examination._id, args.taskId, {
      transcript: args.transcript,
    });
  },
});

export const submit = mutation({
  args: examArgs,
  handler: async (ctx, args) => {
    const { examination, userId } = await owned(ctx, args.examinationId);
    if (
      examination.status === "completed" ||
      examination.status === "reviewing"
    )
      return;
    if (
      examination.status !== "active" &&
      examination.status !== "review_failed"
    )
      throw new ConvexError("This examination has been closed.");
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const usage = {
      date: new Date().toISOString().slice(0, 10),
      kind: "examination_review",
    };
    if (entitlement.unrestrictedAll)
      await ctx.runMutation(
        internal.domains.coach_access.ai_usage_interface.record,
        usage,
      );
    else
      await ctx.runMutation(
        internal.domains.coach_access.ai_usage_interface.consume,
        { ...usage, limit: 30 },
      );
    const revision = examination.reviewRevision + 1;
    await ctx.db.patch(examination._id, {
      status: "reviewing",
      submittedAt: examination.submittedAt ?? Date.now(),
      reviewRevision: revision,
      reviewError: undefined,
      updatedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(
      0,
      internal.domains.assessment.actions_interface.review,
      { examinationId: examination._id, revision },
    );
    await ctx.scheduler.runAfter(
      REVIEW_TIMEOUT,
      internal.domains.assessment.interface.failReview,
      {
        examinationId: examination._id,
        revision,
        error: "The review took too long. Your answers are saved; try again.",
      },
    );
    await emitSuccess(ctx, "examination", String(userId), {
      "examination.id": String(examination._id),
      "examination.stage": "submitted",
    });
  },
});

export const failReview = internalMutation({
  args: { ...examArgs, revision: v.number(), error: v.string() },
  handler: async (ctx, args) => {
    const examination = await ctx.db.get(args.examinationId);
    if (
      examination?.status === "reviewing" &&
      examination.reviewRevision === args.revision
    )
      await ctx.db.patch(examination._id, {
        status: "review_failed",
        reviewError: args.error.slice(0, 600),
        updatedAt: Date.now(),
      });
  },
});

export const complete = internalMutation({
  args: { ...examArgs, revision: v.number(), review: reviewValidator },
  handler: async (ctx, args) => {
    const { examination, learningProfile, userId } = await stored(
      ctx,
      args.examinationId,
    );
    if (
      examination.status !== "reviewing" ||
      examination.reviewRevision !== args.revision
    )
      return;
    if (
      args.review.results.length !== examination.tasks.length ||
      new Set(args.review.results.map((result) => result.taskId)).size !==
        examination.tasks.length ||
      args.review.results.some((result) => {
        const task = examination.tasks.find(
          (task) => task.id === result.taskId,
        );
        return (
          !task ||
          result.section !== task.section ||
          result.level !== task.level ||
          (result.score !== null &&
            (!Number.isFinite(result.score) ||
              result.score < 0 ||
              result.score > 100))
        );
      })
    )
      throw new ConvexError(
        "The review did not cover the examination correctly.",
      );
    const now = Date.now();
    const state = await collectLearningPlanState(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      timeZone: examination.timeZone,
      localDate: localDateAt(now, examination.timeZone),
      now,
    });
    const currentProgress = calculateLevelReadiness(state).readiness;
    const report = buildExamReport({
      id: String(examination._id),
      startingLevel: examination.startingLevel,
      currentProgress,
      results: args.review.results,
      totalTasks: examination.tasks,
      feedback: args.review.feedback,
      strengths: args.review.strengths,
      priorities: args.review.priorities,
      now,
    });
    report.progression.nextAvailableAt =
      examination.submittedAt! +
      ASSESSMENT_POLICY.daysBetweenChecks * 86_400_000;
    const unchangedLevel =
      learningProfile.proficiency === examination.startingLevel;
    const applied = report.complete && unchangedLevel;
    const level = applied
      ? report.progression.proposedLevel
      : (learningProfile.proficiency ?? 1);
    const progress = applied
      ? report.progression.proposedProgress
      : currentProgress;
    if (applied) {
      const evidenceReadiness = calculateLevelReadiness({
        ...state,
        proficiencyLevel: level,
        examinationProgress: undefined,
      }).readiness;
      await ctx.db.patch(learningProfile._id, {
        proficiency: level as NonNullable<
          Doc<"learningProfiles">["proficiency"]
        >,
        examinationProgress: {
          level,
          readiness: progress,
          evidenceReadiness,
          examinationId: examination._id,
        },
        updatedAt: now,
      });
    }
    const application = {
      applied,
      level,
      progress,
      reason: !unchangedLevel
        ? ("profile_changed" as const)
        : report.complete
          ? ("completed" as const)
          : ("incomplete" as const),
      lowerChoice:
        applied && report.progression.decision === "offer_lower"
          ? ("pending" as const)
          : null,
    };
    await ctx.db.patch(examination._id, {
      status: "completed",
      report,
      application,
      completedAt: now,
      reviewError: undefined,
      updatedAt: now,
    });
    await emitSuccess(ctx, "examination", String(userId), {
      "examination.id": String(examination._id),
      "examination.stage": "completed",
      "examination.complete": report.complete,
      "examination.applied": applied,
      "examination.decision": report.progression.decision,
      "examination.level": level,
      "examination.progress_delta": applied
        ? report.progression.progressDelta
        : 0,
    });
  },
});

export const chooseLower = mutation({
  args: { ...examArgs, accept: v.boolean() },
  handler: async (ctx, args) => {
    const { examination, learningProfile, userId } = await owned(
      ctx,
      args.examinationId,
    );
    if (
      examination.application?.lowerChoice !== "pending" ||
      !examination.report ||
      examination.report.progression.decision !== "offer_lower"
    )
      return;
    if (!args.accept) {
      await ctx.db.patch(examination._id, {
        application: { ...examination.application, lowerChoice: "kept" },
        updatedAt: Date.now(),
      });
      return;
    }
    if (
      learningProfile.proficiency !== examination.startingLevel ||
      learningProfile.examinationProgress?.examinationId !== examination._id
    )
      throw new ConvexError(
        "Your level has changed since this report. This older recommendation cannot change it.",
      );
    const level = examination.report.assessedLevel;
    const now = Date.now();
    const state = await collectLearningPlanState(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      localDate: localDateAt(now, examination.timeZone),
      timeZone: examination.timeZone,
      now,
    });
    const evidenceReadiness = calculateLevelReadiness({
      ...state,
      proficiencyLevel: level,
      examinationProgress: undefined,
    }).readiness;
    await ctx.db.patch(learningProfile._id, {
      proficiency: level as NonNullable<Doc<"learningProfiles">["proficiency"]>,
      examinationProgress: {
        level,
        readiness: 0,
        evidenceReadiness,
        examinationId: examination._id,
      },
      updatedAt: now,
    });
    await ctx.db.patch(examination._id, {
      application: {
        ...examination.application,
        level,
        progress: 0,
        lowerChoice: "lowered",
      },
      updatedAt: now,
    });
    await emitSuccess(ctx, "examination", String(userId), {
      "examination.id": String(examination._id),
      "examination.stage": "lower_level_accepted",
      "examination.level": level,
    });
  },
});
