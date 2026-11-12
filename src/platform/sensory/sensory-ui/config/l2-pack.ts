import type { SoundSource } from "./engine";
import type { SoundRole } from "./sound-roles";

const snd = (name: string) => `/sounds/snd01/${name}.mp3`;

/**
 * L2's semantic palette uses the SND01 "sine" kit (see
 * public/sounds/snd01/LICENSE.txt): soft, quiet sine tones recorded by
 * sound designers rather than synthesized here. Roles stay stable even
 * when individual sounds change; whole categories can be switched off in
 * the L2 sound config.
 */
export const l2Pack: Record<SoundRole, SoundSource> = {
  "interaction.tap": snd("tap_01"),
  "interaction.subtle": snd("tap_02"),
  "interaction.toggle": snd("toggle_on"),
  "interaction.confirm": snd("select"),
  "overlay.open": snd("transition_up"),
  "overlay.close": snd("transition_down"),
  "overlay.expand": snd("transition_up"),
  "overlay.collapse": snd("transition_down"),
  "navigation.forward": snd("swipe_01"),
  "navigation.backward": snd("swipe_02"),
  "navigation.tab": snd("tap_03"),
  "notification.info": snd("notification"),
  "notification.companion": snd("notification"),
  "notification.success": snd("notification"),
  "notification.warning": snd("caution"),
  "notification.error": snd("disabled"),
  "hero.complete": snd("celebration"),
  "hero.milestone": snd("celebration"),
};

export const L2_SOUND_FILES = Array.from(new Set(Object.values(l2Pack).filter((source): source is string => typeof source === "string")));
