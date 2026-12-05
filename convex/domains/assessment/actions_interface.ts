"use node";

import { ConvexError, v } from "convex/values";
import { z } from "zod";
import { action, internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { requireAiAccess } from "../../platform/ai/access";
import {
  generateSpeechFile,
  structuredOutput,
  transcribeAudio,
} from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { emitFailure } from "../../platform/observability/wide_events";
import type {
  ExamTaskResult,
  ItalianExamTask,
} from "./model";
import { gradeObjectiveTask } from "./objective_grading";
import { ITALIAN_EXAM_REVIEW_PROMPT } from "./prompts/examination.prompt";

const component = z.number().int().min(0).max(4);
const reviewSchema = z.object({
  tasks: z.array(
    z.object({
      taskId: z.string(),
      task: component,
      range: component,
      control: component,
      coherence: component,
      feedback: z.string(),
      evidence: z.string(),
    }),
  ),
  feedback: z.string(),
  strengths: z.array(z.string()).max(2),
  priorities: z.array(z.string()).max(2),
});

export const startExamination = action({
  // Installed apps still send their device time zone; the exam uses the learner's.
  args: { timeZone: v.optional(v.string()) },
  handler: async (ctx): Promise<Id<"examinations">> => {
    const profile = await requireAiAccess(ctx, "examination_start", 30);
    return await ctx.runMutation(internal.domains.assessment.interface.begin, {
      learningProfileId: profile.learningProfileId,
    });
  },
});

export const saveRecording = action({
  args: {
    examinationId: v.id("examinations"),
    taskId: v.string(),
    audioBase64: v.string(),
    mimeType: v.string(),
    audioSeconds: v.number(),
  },
  handler: async (ctx, args) => {
    const { examination } = await ctx.runQuery(
      internal.domains.assessment.interface.readOwned,
      { examinationId: args.examinationId },
    );
    const task = examination.tasks.find((task) => task.id === args.taskId);
    if (
      examination.status !== "active" ||
      task?.section !== "speaking" ||
      task.kind !== "production"
    )
      throw new ConvexError("This question does not accept a recording.");
    if (args.audioBase64.length > 2_000_000)
      throw new ConvexError("The recording is too large.");
    const bytes = Buffer.from(args.audioBase64, "base64");
    const mime = args.mimeType.split(";")[0];
    if (
      !/^(audio\/(webm|mp4|mpeg|ogg|wav|x-wav))$/.test(mime) ||
      !bytes.length ||
      bytes.length > 1_500_000 ||
      args.audioBase64.length > 2_000_000 ||
      !Number.isFinite(args.audioSeconds) ||
      args.audioSeconds < 0 ||
      args.audioSeconds > 120
    )
      throw new ConvexError("Invalid recording. Keep it under two minutes.");
    const storageId = await ctx.storage.store(
      new Blob([new Uint8Array(bytes)], { type: mime }),
    );
    try {
      await ctx.runMutation(
        internal.domains.assessment.interface.attachRecording,
        {
          examinationId: args.examinationId,
          taskId: args.taskId,
          storageId,
          mimeType: args.mimeType,
          audioSeconds: args.audioSeconds,
        },
      );
      return {
        audioStorageId: storageId,
        audioUrl: await ctx.storage.getUrl(storageId),
      };
    } catch (error) {
      await ctx.storage.delete(storageId);
      throw error;
    }
  },
});

export const listeningAudio = action({
  args: { examinationId: v.id("examinations"), taskId: v.string() },
  handler: async (ctx, args): Promise<string> => {
    const { examination, responses, userId } = await ctx.runQuery(
      internal.domains.assessment.interface.readOwned,
      { examinationId: args.examinationId },
    );
    const task = examination.tasks.find((task) => task.id === args.taskId);
    const response = responses.find(
      (response) => response.taskId === args.taskId,
    );
    if (
      examination.status !== "active" ||
      !task ||
      task.section !== "listening" ||
      task.kind !== "comprehension"
    )
      throw new ConvexError("Listening question not found.");
    if ((response?.playbackCount ?? 0) >= 2)
      throw new ConvexError("You have used both listens for this recording.");
    let storedId = response?.listeningStorageId;
    let createdId: Id<"_storage"> | undefined;
    let blob = storedId ? await ctx.storage.get(storedId) : null;
    if (!blob) {
      await requireAiAccess(
        ctx,
        "examination_audio",
        100,
        examination.learningProfileId,
      );
      const bytes = await withL2AiTrace(
        {
          actorId: String(userId),
          contentPolicy: "metadata_only",
          feature: "examination_listening",
          sessionId: String(examination._id),
          properties: {
            "learning_profile.id": String(examination.learningProfileId),
          },
        },
        async () =>
          await generateSpeechFile(task.passage, {
            voiceId: "female-1",
            responseFormat: "mp3",
            instructions:
              "Speak in clear, natural Italian. Read only the supplied script, without introductions or naming punctuation.",
          }),
      );
      blob = new Blob([new Uint8Array(bytes)], { type: "audio/mpeg" });
      createdId = await ctx.storage.store(blob);
      storedId = createdId;
    }
    try {
      await ctx.runMutation(
        internal.domains.assessment.interface.recordListening,
        { ...args, storageId: storedId! },
      );
      return Buffer.from(await blob.arrayBuffer()).toString("base64");
    } catch (error) {
      if (createdId) await ctx.storage.delete(createdId);
      throw error;
    }
  },
});

export const review = internalAction({
  args: { examinationId: v.id("examinations"), revision: v.number() },
  handler: async (ctx, args) => {
    const { examination, responses, userId } = await ctx.runQuery(
      internal.domains.assessment.interface.readPrivate,
      { examinationId: args.examinationId },
    );
    if (
      examination.status !== "reviewing" ||
      examination.reviewRevision !== args.revision
    )
      return;
    const traceContext = {
      actorId: String(userId),
      contentPolicy: "metadata_only" as const,
      sessionId: String(examination._id),
      properties: {
        "learning_profile.id": String(examination.learningProfileId),
      },
    };
    try {
      const results: ExamTaskResult[] = [];
      const production: Array<{ task: ItalianExamTask; response: string }> = [];
      for (const task of examination.tasks) {
        const response = responses.find(
          (response) => response.taskId === task.id,
        ) ?? { taskId: task.id, choices: [], text: "", playbackCount: 0 };
        if (task.kind !== "production") {
          results.push(gradeObjectiveTask(task, response));
          continue;
        }
        let text = response.text;
        if (task.section === "speaking") {
          const recording =
            "audioStorageId" in response && response.audioStorageId
              ? await ctx.storage.get(response.audioStorageId)
              : null;
          if (!recording) text = "";
          else if (
            "transcript" in response &&
            response.transcript !== undefined
          )
            text = response.transcript;
          else {
            text = await withL2AiTrace(
              { ...traceContext, feature: "examination_transcription" },
              async () =>
                await transcribeAudio(
                  Buffer.from(await recording.arrayBuffer()).toString("base64"),
                  "mimeType" in response
                    ? (response.mimeType ?? recording.type)
                    : recording.type,
                  "it",
                ),
            );
            await ctx.runMutation(
              internal.domains.assessment.interface.saveTranscript,
              { ...args, taskId: task.id, transcript: text },
            );
          }
        }
        if (!text.trim())
          results.push({
            taskId: task.id,
            section: task.section,
            level: task.level,
            score: null,
            feedback:
              "No assessable response was provided. More evidence is needed.",
            evidence: "",
            pronunciationAssessed: false,
          });
        else production.push({ task, response: text });
      }
      const assessment = await withL2AiTrace(
        { ...traceContext, feature: "examination_review" },
        async () =>
          await structuredOutput(
            reviewSchema,
            [
              { role: "system", content: ITALIAN_EXAM_REVIEW_PROMPT },
              {
                role: "user",
                content: JSON.stringify({
                  production,
                  objectiveEvidence: results.map(
                    ({ taskId, section, level, score, feedback }) => ({
                      section,
                      level,
                      capability: examination.tasks.find(
                        (task) => task.id === taskId,
                      )?.capability,
                      score,
                      feedback,
                    }),
                  ),
                }),
              },
            ],
            {
              name: "italian_examination_review",
              model: "assessmentReviewer",
              temperature: 0.1,
            },
          ),
      );
      if (
        assessment.tasks.length !== production.length ||
        new Set(assessment.tasks.map((task) => task.taskId)).size !==
          production.length
      )
        throw new Error("The review did not cover all responses.");
      for (const assessed of assessment.tasks) {
        const source = production.find(
          ({ task }) => task.id === assessed.taskId,
        );
        if (
          !source ||
          !assessed.evidence.trim() ||
          !source.response.includes(assessed.evidence)
        )
          throw new Error("The review cited invalid evidence.");
        results.push({
          taskId: source.task.id,
          section: source.task.section,
          level: source.task.level,
          score: Math.round(
            (assessed.task * 40 +
              assessed.range * 20 +
              assessed.control * 25 +
              assessed.coherence * 15) /
              4,
          ),
          feedback: assessed.feedback,
          evidence: assessed.evidence,
          pronunciationAssessed: false,
        });
      }
      await ctx.runMutation(internal.domains.assessment.interface.complete, {
        ...args,
        review: {
          results,
          feedback: assessment.feedback,
          strengths: assessment.strengths,
          priorities: assessment.priorities,
        },
      });
    } catch (error) {
      console.error("Examination review failed", {
        examinationId: String(examination._id),
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      await ctx.runMutation(internal.domains.assessment.interface.failReview, {
        ...args,
        error: "Your answers are saved. The review couldn't finish; try again.",
      });
      await emitFailure(
        ctx,
        "examination",
        String(userId),
        "EXAMINATION_REVIEW_FAILED",
        {
          "examination.id": String(examination._id),
          "examination.stage": "review",
        },
      );
    }
  },
});
