import { aiModelRoute } from "../access/ai_model_policy";
import type { LiveSessionConfiguration } from "../../platform/ai/live";
import type { SpeakingSessionContext, SpeakingVoice } from "./model";
import { delegatedLanguageSupportInstructions } from "./prompts/delegated-language-support.prompt";
import { liveVoiceInstructions } from "./prompts/live-voice.prompt";

export function speakingLiveSessionConfiguration(
  context: SpeakingSessionContext,
  voice: SpeakingVoice,
): LiveSessionConfiguration {
  const delegationRoute = aiModelRoute("speakingDelegation").primary;
  return {
    model: "gpt-live-1",
    voice,
    instructions: liveVoiceInstructions(context, context.beginnerSupport),
    delegation: {
      model: delegationRoute.model,
      reasoningEffort: delegationRoute.reasoningEffort ?? "medium",
      instructions: delegatedLanguageSupportInstructions(context),
      maxOutputTokens: 2_048,
      serviceTier: "default",
    },
  };
}
