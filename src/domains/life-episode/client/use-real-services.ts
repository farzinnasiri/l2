"use client";
import { useMemo } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import type { EpisodePack } from "../episode-pack";
import type { Episode, TurnResult } from "../model";
import type { EpisodeServices, TurnRequest } from "./mock-services";

type Identity = { learningProfileId: Id<"learningProfiles">; packId: string };
type Save = { stateJson: string; version: number };
type Adapters = {
  open: (args: Identity) => Promise<Save>;
  checkpoint: (args: Identity & { version: number; eventsJson: string }) => Promise<Save>;
  turn: (args: Identity & { version: number; turnId: string; utterance: string; greeting: boolean }) => Promise<Save & { resultJson: string; latencyMs: number }>;
  transcribe: (args: { base64Audio: string; mimeType: string }) => Promise<string>;
};
/** Serial checkpoints + optimistic versions prevent a stale tab overwriting a newer day. */
function realServices(adapters: Adapters, learningProfileId: Id<"learningProfiles"> | null, packId: string): EpisodeServices {
  let version = 0;
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T,>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work); queue = next.catch(() => undefined); return next;
  };
  const identity = () => {
    if (!learningProfileId) throw new Error("An Italian Learning Profile is required");
    return { learningProfileId, packId };
  };
  const generate = (request: TurnRequest, greeting: boolean) => serial(async () => {
    const response = await adapters.turn({ ...identity(), version, turnId: crypto.randomUUID(), utterance: request.utterance, greeting });
    version = response.version;
    return { ...JSON.parse(response.resultJson) as TurnResult, savedState: JSON.parse(response.stateJson) as Episode };
  });
  return {
    mode: "real", assistance: () => null,
    load: () => serial(async () => { const saved = await adapters.open(identity()); version = saved.version; return JSON.parse(saved.stateJson) as Episode; }),
    checkpoint: events => serial(async () => {
      const saved = await adapters.checkpoint({ ...identity(), version, eventsJson: JSON.stringify(events) });
      version = saved.version;
    }),
    turn: request => generate(request, false), greeting: request => generate(request, true),
    transcribe: async audio => adapters.transcribe({ base64Audio: await convertBlobToBase64(audio), mimeType: audio.type || "audio/webm" }),
  };
}
export function useRealEpisodeServices(learningProfileId: Id<"learningProfiles"> | null, pack: EpisodePack): EpisodeServices {
  const open = useMutation(api.domains.life_episode.interface.openDay);
  const checkpoint = useMutation(api.domains.life_episode.interface.checkpoint);
  const turn = useAction(api.domains.life_episode.mission_actions_interface.turn);
  const transcribe = useAction(api.platform.ai.interface.transcribe);
  return useMemo(() => realServices({ open, checkpoint, turn, transcribe }, learningProfileId, pack.id), [learningProfileId, pack.id, open, checkpoint, turn, transcribe]);
}
