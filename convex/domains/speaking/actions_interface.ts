"use node";

import WebSocket from "ws";
import {
  action,
  env,
  internalAction,
  type ActionCtx,
} from "../../_generated/server";
import { v } from "convex/values";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { speakingHelpIntentValidator } from "../../schemaValidators";
import {
  createLiveSession,
  liveClientEventId,
  liveErrorCode,
  liveEventType,
  liveUsageSeconds,
  LiveSessionCreationError,
  parseBackendUsage,
  parseLiveTranscriptEvent,
} from "../../platform/ai/live";
import type {
  SpeakingSessionContext,
  SpeakingTranscriptFragment,
} from "./model";
import { delegatedSpendRequiresClose } from "./model";
import { speakingLiveSessionConfiguration } from "./live_session_configuration";
import {
  createObserverWorkQueue,
  persistTranscriptPrefix,
  retryObserverOperation,
} from "./observer_work";
import {
  HELP_INSTRUCTIONS,
  openingInstruction,
  RECOMMENDED_TIME_INSTRUCTION,
  WIND_DOWN_INSTRUCTION,
} from "./prompts/live-voice.prompt";

function contextFromJson(value: string): SpeakingSessionContext {
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object")
    throw new Error("Invalid speaking session context");
  const context = parsed as Partial<SpeakingSessionContext>;
  if (
    typeof context.learningLanguage !== "string" ||
    typeof context.clarificationLanguage !== "string" ||
    typeof context.startingLevelDescription !== "string" ||
    typeof context.beginnerSupport !== "boolean" ||
    (context.mode !== "open_conversation" &&
      context.mode !== "planned_practice") ||
    !Array.isArray(context.usefulChunks)
  )
    throw new Error("Invalid speaking session context");
  return context as SpeakingSessionContext;
}

function sidebandUrl(providerSessionId: string) {
  return `wss://api.openai.com/v1/live/sessions/${encodeURIComponent(providerSessionId)}/attach`;
}

async function openSideband(providerSessionId: string) {
  const socket = new WebSocket(sidebandUrl(providerSessionId), {
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
  });
  try {
    await waitForSidebandOpen(socket);
  } catch (error) {
    socket.close();
    throw error;
  }
  return socket;
}

async function waitForSidebandOpen(socket: WebSocket) {
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Sideband attachment timed out"));
    }, 10_000);
    const cleanup = () => {
      clearTimeout(timeout);
      socket.off("open", onOpen);
      socket.off("error", onError);
    };
    const onOpen = () => {
      cleanup();
      resolve();
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    socket.once("open", onOpen);
    socket.once("error", onError);
  });
}

async function openObservedSideband(providerSessionId: string) {
  const socket = new WebSocket(sidebandUrl(providerSessionId), {
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
  });
  const bufferedMessages: WebSocket.RawData[] = [];
  const bufferMessage = (data: WebSocket.RawData) =>
    bufferedMessages.push(data);
  socket.on("message", bufferMessage);
  try {
    await waitForSidebandOpen(socket);
  } catch (error) {
    socket.off("message", bufferMessage);
    socket.close();
    throw error;
  }
  return {
    socket,
    start(handler: (data: WebSocket.RawData) => void) {
      socket.off("message", bufferMessage);
      socket.on("message", handler);
      bufferedMessages.forEach(handler);
    },
  };
}

function sendInstruction(socket: WebSocket, content: string, eventId: string) {
  socket.send(
    JSON.stringify({
      type: "session.instructions.append",
      content,
      event_id: eventId,
      delegation_id: null,
    }),
  );
}

async function waitForInstructionAcknowledgment(
  socket: WebSocket,
  clientEventId: string,
) {
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Live instruction acknowledgment timed out")),
      5_000,
    );
    const cleanup = () => {
      clearTimeout(timeout);
      socket.off("message", onMessage);
      socket.off("close", onClose);
      socket.off("error", onError);
    };
    const onMessage = (data: WebSocket.RawData) => {
      let event: unknown;
      try {
        event = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (liveClientEventId(event) !== clientEventId) return;
      const errorCode = liveErrorCode(event);
      if (errorCode) {
        cleanup();
        reject(new Error(`Live instruction rejected: ${errorCode}`));
      } else if (liveEventType(event) === "session.instructions.appended") {
        cleanup();
        resolve();
      }
    };
    const onClose = () => {
      cleanup();
      reject(
        new Error("Live sideband closed before instruction acknowledgment"),
      );
    };
    const onError = () => {
      cleanup();
      reject(
        new Error("Live sideband failed before instruction acknowledgment"),
      );
    };
    socket.on("message", onMessage);
    socket.once("close", onClose);
    socket.once("error", onError);
  });
}

function closeCommand(socket: WebSocket) {
  if (socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify({ type: "session.close" }));
    } catch {
      socket.close();
    }
  }
}

type ControlEvent = {
  type?: unknown;
  reason?: unknown;
};

type ObservedTerminal =
  | { kind: "confirmed"; finalSeconds: number; reason: string }
  | { kind: "missing_usage"; reason: string }
  | null;

type ObservationTerminal = Exclude<ObservedTerminal, null> | { kind: "handoff" } | null;
const OBSERVER_HANDOFF_MS = 8 * 60_000;

function closeReason(event: ControlEvent) {
  return typeof event.reason === "string" ? event.reason : "closed";
}

async function requestProviderClose(socket: WebSocket) {
  return await new Promise<ObservedTerminal>((resolve) => {
    let settled = false;
    const finish = (value: ObservedTerminal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(value);
    };
    const timeout = setTimeout(() => finish(null), 15_000);
    socket.on("message", (data) => {
      let event: unknown;
      try {
        event = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (liveEventType(event) !== "session.closed") return;
      const finalSeconds = liveUsageSeconds(event);
      finish(
        finalSeconds === undefined
          ? {
              kind: "missing_usage",
              reason: closeReason(event as ControlEvent),
            }
          : {
              kind: "confirmed",
              finalSeconds,
              reason: closeReason(event as ControlEvent),
            },
      );
    });
    socket.once("close", () => finish(null));
    socket.once("error", () => finish(null));
    closeCommand(socket);
  });
}

async function closeProviderSession(providerSessionId: string) {
  const socket = await openSideband(providerSessionId);
  try {
    return await requestProviderClose(socket);
  } finally {
    if (socket.readyState === WebSocket.OPEN) socket.close();
  }
}

export const observeSession = internalAction({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    continuation: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const continuing = args.continuation === true;
    const continuation = continuing
      ? await ctx.runQuery(
          internal.domains.speaking.interface._forObservationContinuation,
          { speakingSessionId: args.speakingSessionId },
        )
      : null;
    const claimed = continuing
      ? null
      : await ctx.runMutation(
          internal.domains.speaking.interface._claimForCreation,
          { speakingSessionId: args.speakingSessionId },
        );
    const session = continuation?.session ?? claimed;
    if (!session || (!continuing && !session.clientOfferSdp)) return null;
    const context = contextFromJson(session.contextJson);
    let providerSessionId = session.providerSessionId;
    let providerAnswerSdp: string | undefined;
    let persisted: Doc<"speakingSessions"> | null | undefined;
    if (continuing) {
      persisted = session;
    } else {
      const abortController = new AbortController();
      const createTimeout = setTimeout(() => abortController.abort(), 15_000);
      let created;
      let final: ObservedTerminal = null;
      try {
        created = await createLiveSession({
          apiKey: env.OPENAI_API_KEY,
          sdp: session.clientOfferSdp!,
          configuration: speakingLiveSessionConfiguration(context, session.voice),
          signal: abortController.signal,
        });
      } catch (error) {
        const ambiguous = error instanceof LiveSessionCreationError ? error.ambiguous : true;
        await ctx.runMutation(
          ambiguous
            ? internal.domains.speaking.interface._markReconciling
            : internal.domains.speaking.interface._failBeforeProvider,
          {
            speakingSessionId: args.speakingSessionId,
            code: ambiguous
              ? "LIVE_CREATE_AMBIGUOUS"
              : error instanceof LiveSessionCreationError
                ? `LIVE_CREATE_HTTP_${error.status ?? "ERROR"}`
                : "LIVE_CREATE_FAILED",
          },
        );
        return null;
      } finally {
        clearTimeout(createTimeout);
      }
      providerSessionId = created.providerSessionId;
      providerAnswerSdp = created.answerSdp;
      try {
        await retryObserverOperation(async () => {
          persisted = await ctx.runMutation(
            internal.domains.speaking.interface._persistProviderSession,
            {
              speakingSessionId: args.speakingSessionId,
              providerSessionId: created.providerSessionId,
              providerExpiresAt: created.expiresAt,
            },
          );
        });
      } catch {
        try {
          final = await closeProviderSession(created.providerSessionId);
        } catch {
          // The durable watchdog still owns bounded reconciliation.
        }
        if (final?.kind === "confirmed") {
          await ctx.runMutation(internal.domains.speaking.interface._recordProviderTerminal, {
            speakingSessionId: args.speakingSessionId,
            finalSeconds: final.finalSeconds,
            reason: final.reason,
          }).catch(() => null);
        } else if (final?.kind === "missing_usage") {
          await ctx.runMutation(internal.domains.speaking.interface._recordTerminalWithoutUsage, {
            speakingSessionId: args.speakingSessionId,
            reason: final.reason,
            code: "LIVE_TERMINAL_USAGE_MISSING",
          }).catch(() => null);
        } else {
          await ctx.runMutation(internal.domains.speaking.interface._markReconciling, {
            speakingSessionId: args.speakingSessionId,
            code: "LIVE_PROVIDER_SESSION_PERSIST_FAILED",
          }).catch(() => null);
        }
        return null;
      }
    }

    if (!providerSessionId) return null;

    let observedSideband: Awaited<ReturnType<typeof openObservedSideband>>;
    try {
      observedSideband = await openObservedSideband(providerSessionId);
    } catch {
      await ctx.runMutation(
        internal.domains.speaking.interface._markReconciling,
        {
          speakingSessionId: args.speakingSessionId,
          code: "LIVE_SIDEBAND_ATTACH_FAILED",
        },
      );
      return null;
    }
    const { socket } = observedSideband;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let recommendedTimeTimer: ReturnType<typeof setTimeout> | null = null;
    let windDownTimer: ReturnType<typeof setTimeout> | null = null;
    let cutoffTimer: ReturnType<typeof setTimeout> | null = null;
    let emergencyTimer: ReturnType<typeof setTimeout> | null = null;
    let handoffTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      let cancelledBeforeReady = !persisted || persisted.lifecycle === "closing";
      if (!continuing && !cancelledBeforeReady && providerAnswerSdp) {
        const ready = await ctx.runMutation(
          internal.domains.speaking.interface._markObserverReady,
          {
            speakingSessionId: args.speakingSessionId,
            providerAnswerSdp,
          },
        );
        cancelledBeforeReady = !ready;
      }

      let receiverSequence = 0;
      let batchSequence = continuation?.nextBatchSequence ?? 0;
      const pendingFragments: SpeakingTranscriptFragment[] = [];
      let started = continuing && Boolean(session.providerStartedAt);
      let receivedClosed = false;
      let lastUsageSeconds = 0;
      let observedDelegatedSpendUsd = session.delegatedSpendUsd ?? 0;
      let spendCloseSent = Boolean(session.delegatedSpendGuardTriggeredAt);
      let observationGapCode: string | undefined = session.observationGapReason;
      let transcriptGapCode: string | undefined = session.transcriptGapReason;
      const work = createObserverWorkQueue((code) => {
        observationGapCode ??= code;
        if (code.startsWith("LIVE_TRANSCRIPT")) transcriptGapCode ??= code;
      });
      const seenEvents = new Set<string>();
      const pendingInstructions = new Map<string, "opening" | "wind_down">();

      const flushTranscripts = async () => {
        if (!pendingFragments.length) return;
        const sequence = batchSequence;
        const persisted = await persistTranscriptPrefix({
          pending: pendingFragments,
          maximumBatchSize: 100,
          persist: async (fragments) => {
            await ctx.runMutation(
              internal.domains.speaking.interface._recordTranscriptBatch,
              {
                speakingSessionId: args.speakingSessionId,
                batchId: `${providerSessionId}:${sequence}`,
                sequence,
                fragments,
              },
            );
          },
        });
        if (persisted > 0) batchSequence += 1;
      };

      const scheduleFlush = () => {
        if (flushTimer) return;
        flushTimer = setTimeout(() => {
          flushTimer = null;
          work.enqueue("LIVE_TRANSCRIPT_PERSIST_FAILED", flushTranscripts);
        }, 5_000);
      };

      let settleFinal: ((value: ObservationTerminal) => void) | null = null;
      const terminal = new Promise<ObservationTerminal>((resolve) => {
        settleFinal = resolve;
      });

      observedSideband.start((data) => {
        let event: unknown;
        try {
          event = JSON.parse(data.toString());
        } catch {
          return;
        }
        receiverSequence += 1;
        const eventType = liveEventType(event);
        const clientEventId = liveClientEventId(event);
        const instructionKind = clientEventId
          ? pendingInstructions.get(clientEventId)
          : undefined;
        if (
          clientEventId &&
          instructionKind &&
          eventType === "session.instructions.appended"
        ) {
          pendingInstructions.delete(clientEventId);
          work.enqueue("LIVE_INSTRUCTION_ACK_PERSIST_FAILED", async () => {
            await ctx.runMutation(
              internal.domains.speaking.interface._acknowledgeInstruction,
              {
                speakingSessionId: args.speakingSessionId,
                kind: instructionKind,
              },
            );
          });
        }
        const instructionError =
          clientEventId && instructionKind ? liveErrorCode(event) : undefined;
        if (clientEventId && instructionKind && instructionError) {
          pendingInstructions.delete(clientEventId);
          work.enqueue(
            "LIVE_INSTRUCTION_REJECTION_PERSIST_FAILED",
            async () => {
              await ctx.runMutation(
                internal.domains.speaking.interface._rejectInstruction,
                {
                  speakingSessionId: args.speakingSessionId,
                  code: instructionError,
                },
              );
            },
          );
          closeCommand(socket);
        }
        if (
          eventType === "session.input_audio.append" ||
          eventType === "session.output_audio.delta"
        )
          return;
        const fragment = parseLiveTranscriptEvent(event, receiverSequence);
        if (fragment && !seenEvents.has(fragment.eventId)) {
          seenEvents.add(fragment.eventId);
          if (pendingFragments.length < 500) pendingFragments.push(fragment);
          else {
            observationGapCode ??= "LIVE_TRANSCRIPT_BUFFER_LIMIT";
            transcriptGapCode ??= "LIVE_TRANSCRIPT_BUFFER_LIMIT";
          }
          if (pendingFragments.length >= 100) {
            work.enqueue("LIVE_TRANSCRIPT_PERSIST_FAILED", flushTranscripts);
          } else scheduleFlush();
        }
        const usageSeconds = liveUsageSeconds(event);
        if (
          usageSeconds !== undefined &&
          usageSeconds >= lastUsageSeconds + 5
        ) {
          lastUsageSeconds = usageSeconds;
          work.enqueue("LIVE_USAGE_SNAPSHOT_PERSIST_FAILED", async () => {
            await ctx.runMutation(
              internal.domains.speaking.interface._recordUsageSnapshot,
              {
                speakingSessionId: args.speakingSessionId,
                seconds: usageSeconds,
              },
            );
          });
        }
        const backendUsage = parseBackendUsage(event);
        if (backendUsage) {
          observedDelegatedSpendUsd += backendUsage.estimatedCostUsd;
          if (
            !spendCloseSent
            && delegatedSpendRequiresClose(observedDelegatedSpendUsd)
          ) {
            spendCloseSent = true;
            closeCommand(socket);
          }
          work.enqueue("LIVE_BACKEND_USAGE_PERSIST_FAILED", async () => {
            const guard = await ctx.runMutation(
              internal.domains.speaking.interface._recordBackendUsage,
              { speakingSessionId: args.speakingSessionId, ...backendUsage },
            );
            if (guard.shouldClose && !spendCloseSent) {
              spendCloseSent = true;
              closeCommand(socket);
            }
          });
        }
        if (eventType === "session.started" && !started) {
          started = true;
          if (cancelledBeforeReady) {
            closeCommand(socket);
            return;
          }
          work.enqueue("LIVE_START_PERSIST_FAILED", async () => {
            await ctx.runMutation(
              internal.domains.speaking.interface._markProviderStarted,
              args,
            );
            const shouldOpen = await ctx.runMutation(
              internal.domains.speaking.interface._markOpeningSent,
              args,
            );
            if (shouldOpen) {
              const eventId = `l2-opening-${args.speakingSessionId}`;
              pendingInstructions.set(eventId, "opening");
              sendInstruction(socket, openingInstruction(context), eventId);
            }
          });
        }
        if (eventType === "session.closed" && !receivedClosed) {
          receivedClosed = true;
          settleFinal?.(
            usageSeconds === undefined
              ? {
                  kind: "missing_usage",
                  reason: closeReason(event as ControlEvent),
                }
              : {
                  kind: "confirmed",
                  finalSeconds: usageSeconds,
                  reason: closeReason(event as ControlEvent),
                },
          );
        }
      });
      socket.once("close", () => {
        if (!receivedClosed) settleFinal?.(null);
      });
      socket.once("error", () => {
        if (!receivedClosed) settleFinal?.(null);
      });

      const hasExtensionTime = session.hardDeadlineAt - session.conversationCutoffAt >= 60_000;
      const recommendedTimeDelay = Math.max(
        0,
        session.conversationCutoffAt - (hasExtensionTime ? 0 : 30_000) - Date.now(),
      );
      const windDownDelay = Math.max(0, session.hardDeadlineAt - 30_000 - Date.now());
      const closeDelay = Math.max(0, session.hardDeadlineAt - Date.now());
      if (closeDelay > OBSERVER_HANDOFF_MS + 30_000) {
        handoffTimer = setTimeout(
          () => settleFinal?.({ kind: "handoff" }),
          OBSERVER_HANDOFF_MS,
        );
      }
      recommendedTimeTimer = setTimeout(() => {
        if (!started || receivedClosed) return;
        work.enqueue("LIVE_WIND_DOWN_PERSIST_FAILED", async () => {
          const shouldSend = await ctx.runMutation(
            internal.domains.speaking.interface._markWindDownSent,
            args,
          );
          if (shouldSend) {
            const eventId = `l2-wind-down-${args.speakingSessionId}`;
            pendingInstructions.set(eventId, "wind_down");
            sendInstruction(
              socket,
              hasExtensionTime ? RECOMMENDED_TIME_INSTRUCTION : WIND_DOWN_INSTRUCTION,
              eventId,
            );
          }
        });
      }, recommendedTimeDelay);
      windDownTimer = setTimeout(() => {
        if (!started || receivedClosed || !hasExtensionTime) return;
        const eventId = `l2-final-wind-down-${args.speakingSessionId}`;
        pendingInstructions.set(eventId, "wind_down");
        sendInstruction(socket, WIND_DOWN_INSTRUCTION, eventId);
      }, windDownDelay);
      cutoffTimer = setTimeout(() => closeCommand(socket), closeDelay);
      emergencyTimer = setTimeout(
        () => settleFinal?.(null),
        Math.max(0, session.hardDeadlineAt + 15_000 - Date.now()),
      );
      if (cancelledBeforeReady) closeCommand(socket);

      const final = await terminal;
      if (final?.kind === "handoff") {
        await work.drain();
        while (pendingFragments.length) {
          try {
            await retryObserverOperation(flushTranscripts);
          } catch {
            observationGapCode ??= "LIVE_TRANSCRIPT_PERSIST_FAILED";
            transcriptGapCode ??= "LIVE_TRANSCRIPT_PERSIST_FAILED";
            break;
          }
        }
        await ctx.runMutation(
          internal.domains.speaking.interface._recordObservationGaps,
          {
            speakingSessionId: args.speakingSessionId,
            transcriptGapCode,
            observationGapCode,
          },
        );
        await ctx.scheduler.runAfter(
          0,
          internal.domains.speaking.actions_interface.observeSession,
          { speakingSessionId: args.speakingSessionId, continuation: true },
        );
        return null;
      }
      if (final?.kind === "confirmed") {
        try {
          await ctx.runMutation(
            internal.domains.speaking.interface._recordProviderTerminal,
            {
              speakingSessionId: args.speakingSessionId,
              finalSeconds: final.finalSeconds,
              reason: final.reason,
            },
          );
        } catch {
          observationGapCode ??= "LIVE_TERMINAL_PERSIST_FAILED";
        }
      }
      await work.drain();
      while (pendingFragments.length) {
        try {
          await retryObserverOperation(flushTranscripts);
        } catch {
          observationGapCode ??= "LIVE_TRANSCRIPT_PERSIST_FAILED";
          transcriptGapCode ??= "LIVE_TRANSCRIPT_PERSIST_FAILED";
          break;
        }
      }
      if (!final) {
        await ctx.runMutation(
          internal.domains.speaking.interface._markReconciling,
          {
            speakingSessionId: args.speakingSessionId,
            code: observationGapCode ?? "LIVE_FINAL_EVENT_MISSING",
          },
        );
        return null;
      }
      if (final.kind === "missing_usage") {
        await ctx.runMutation(
          internal.domains.speaking.interface._recordTerminalWithoutUsage,
          {
            speakingSessionId: args.speakingSessionId,
            reason: final.reason,
            code: observationGapCode ?? "LIVE_TERMINAL_USAGE_MISSING",
          },
        );
        return null;
      }
      try {
        await ctx.runMutation(
          internal.domains.speaking.interface._completeObservation,
          {
            speakingSessionId: args.speakingSessionId,
            finalSeconds: final.finalSeconds,
            reason: final.reason,
            transcriptGapCode,
            observationGapCode,
          },
        );
      } catch {
        await ctx
          .runMutation(internal.domains.speaking.interface._markReconciling, {
            speakingSessionId: args.speakingSessionId,
            code: observationGapCode ?? "LIVE_OBSERVATION_FINALIZE_FAILED",
          })
          .catch(() => null);
      }
      return null;
    } catch {
      await ctx
        .runMutation(internal.domains.speaking.interface._markReconciling, {
          speakingSessionId: args.speakingSessionId,
          code: "LIVE_OBSERVER_FAILED",
        })
        .catch(() => null);
      return null;
    } finally {
      if (recommendedTimeTimer) clearTimeout(recommendedTimeTimer);
      if (windDownTimer) clearTimeout(windDownTimer);
      if (cutoffTimer) clearTimeout(cutoffTimer);
      if (emergencyTimer) clearTimeout(emergencyTimer);
      if (handoffTimer) clearTimeout(handoffTimer);
      if (flushTimer) clearTimeout(flushTimer);
      if (socket.readyState === WebSocket.OPEN) socket.close();
    }
  },
});

async function closeThroughSideband(
  ctx: ActionCtx,
  speakingSessionId: Id<"speakingSessions">,
) {
  const control = await ctx.runQuery(
    internal.domains.speaking.interface._forControl,
    { speakingSessionId },
  );
  if (!control) return;
  let socket: WebSocket;
  try {
    socket = await openSideband(control.providerSessionId);
  } catch {
    await ctx.runMutation(
      internal.domains.speaking.interface._markReconciling,
      {
        speakingSessionId,
        code: "LIVE_CONTROL_ATTACH_FAILED",
      },
    );
    return;
  }
  const final = await requestProviderClose(socket);
  try {
    if (final?.kind === "confirmed") {
      await ctx.runMutation(
        internal.domains.speaking.interface._recordProviderTerminal,
        {
          speakingSessionId,
          finalSeconds: final.finalSeconds,
          reason: final.reason,
        },
      );
    } else if (final?.kind === "missing_usage") {
      await ctx.runMutation(
        internal.domains.speaking.interface._recordTerminalWithoutUsage,
        {
          speakingSessionId,
          reason: final.reason,
          code: "LIVE_CONTROL_TERMINAL_USAGE_MISSING",
        },
      );
    } else {
      await ctx.runMutation(
        internal.domains.speaking.interface._markReconciling,
        {
          speakingSessionId,
          code: "LIVE_CONTROL_FINAL_EVENT_MISSING",
        },
      );
    }
  } finally {
    if (socket.readyState === WebSocket.OPEN) socket.close();
  }
}

export const closeSession = internalAction({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) =>
    await closeThroughSideband(ctx, args.speakingSessionId),
});

export const watchdog = internalAction({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args) => {
    const shouldClose = await ctx.runMutation(
      internal.domains.speaking.interface._prepareWatchdog,
      args,
    );
    if (shouldClose) await closeThroughSideband(ctx, args.speakingSessionId);
  },
});

export const finalizeAfterObservation = internalAction({
  args: { speakingSessionId: v.id("speakingSessions") },
  handler: async (ctx, args): Promise<null> => {
    await ctx.runMutation(
      internal.domains.speaking.interface._finalizeAfterObservationDeadline,
      args,
    );
    return null;
  },
});

export const stopAllActive = internalAction({
  args: {},
  handler: async (ctx): Promise<{ stopped: number }> => {
    const sessionIds: Array<Id<"speakingSessions">> = await ctx.runQuery(
      internal.domains.speaking.interface._activeSessionIds,
      {},
    );
    for (const speakingSessionId of sessionIds) {
      const shouldClose = await ctx.runMutation(
        internal.domains.speaking.interface._prepareWatchdog,
        { speakingSessionId },
      );
      if (shouldClose) await closeThroughSideband(ctx, speakingSessionId);
    }
    return { stopped: sessionIds.length };
  },
});

export const sendHelp = action({
  args: {
    speakingSessionId: v.id("speakingSessions"),
    intent: speakingHelpIntentValidator,
  },
  handler: async (ctx, args) => {
    const authorized = await ctx.runMutation(
      internal.domains.speaking.interface._authorizeHelp,
      args,
    );
    if (!authorized.providerSessionId)
      throw new Error("Speaking Session is not active");
    const socket = await openSideband(authorized.providerSessionId);
    const eventId = `l2-help-${args.speakingSessionId}-${Date.now()}`;
    sendInstruction(socket, HELP_INSTRUCTIONS[authorized.intent], eventId);
    try {
      await waitForInstructionAcknowledgment(socket, eventId);
      await ctx.runMutation(
        internal.domains.speaking.interface._acknowledgeInstruction,
        {
          speakingSessionId: args.speakingSessionId,
          kind: "help",
        },
      );
      return null;
    } catch (error) {
      await ctx.runMutation(
        internal.domains.speaking.interface._rejectInstruction,
        {
          speakingSessionId: args.speakingSessionId,
          code: error instanceof Error ? error.message : "LIVE_HELP_REJECTED",
        },
      );
      throw error;
    } finally {
      socket.close();
    }
  },
});
