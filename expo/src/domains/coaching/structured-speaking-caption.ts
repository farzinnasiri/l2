import type { CaptionFragment } from '@l2/domains/speaking/model';
import type { OpenAILiveBrowserEvent } from '@l2/platform/audio/openai-live-webrtc';

export function speakingCaption(event: OpenAILiveBrowserEvent, receiverSequence: number): CaptionFragment | null {
  const { type, event_id: eventId, delta, start_ms: startMs, end_ms: endMs } = event;
  if (type !== 'session.input_transcript.delta' && type !== 'session.output_transcript.delta') return null;
  if (typeof eventId !== 'string' || typeof delta !== 'string' || typeof startMs !== 'number' || typeof endMs !== 'number') return null;
  return { eventId, delta, startMs, endMs, receiverSequence, speaker: type === 'session.input_transcript.delta' ? 'learner' : 'l2' };
}
