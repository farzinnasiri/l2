import { createWideEvent } from "@/platform/observability/wide-events";
import type { TTSSequenceOptions } from "@/platform/audio/tts-context";

export type ReadingPlaybackAction =
  | "start"
  | "pause"
  | "resume"
  | "collapse"
  | "previous"
  | "next"
  | "speed"
  | "play_from_sentence";

export function captureReadingPlaybackControl(
  action: ReadingPlaybackAction,
  telemetryContext?: TTSSequenceOptions["telemetryContext"],
  segmentId?: string,
) {
  const event = createWideEvent("tts_playback_control")
    .set("event.source", "client")
    .set("tts.action", action)
    .set("surface.kind", telemetryContext?.surface ?? "reading");
  if (telemetryContext?.sessionId) event.set("surface.session_id", telemetryContext.sessionId);
  if (segmentId) event.set("tts.segment_id", segmentId);
  event.success().emit();
}
