import type { SoundSource } from "./engine";
import type { SoundRole } from "./sound-roles";

export const L2_SOUND_VOLUME = 0.38;
export const L2_SOUND_CATEGORIES = {
  interaction: false,
  overlay: true,
  navigation: false,
  notification: true,
  hero: true,
} as const;

/**
 * L2's semantic palette uses the SND01 "sine" kit (see
 * expo/assets/sounds/snd01/LICENSE.txt): soft, quiet sine tones recorded by
 * sound designers rather than synthesized here. Roles stay stable even
 * when individual sounds change; whole categories can be switched off in
 * the L2 sound config.
 */
export const L2_SOUND_NAMES = {
  "interaction.tap": "tap_01",
  "interaction.subtle": "tap_02",
  "interaction.toggle": "toggle_on",
  "interaction.confirm": "select",
  "overlay.open": "transition_up",
  "overlay.close": "transition_down",
  "overlay.expand": "transition_up",
  "overlay.collapse": "transition_down",
  "navigation.forward": "swipe_01",
  "navigation.backward": "swipe_02",
  "navigation.tab": "tap_03",
  "notification.info": "notification",
  "notification.companion": "notification",
  "notification.success": "notification",
  "notification.warning": "caution",
  "notification.error": "disabled",
  "hero.complete": "celebration",
  "hero.milestone": "celebration",
} as const satisfies Record<SoundRole, string>;

export const l2Pack = Object.fromEntries(
  Object.entries(L2_SOUND_NAMES).map(([role, name]) => [role, `/sounds/snd01/${name}.mp3`]),
) as Record<SoundRole, SoundSource>;

export const L2_SOUND_FILES = Array.from(new Set(Object.values(l2Pack).filter((source): source is string => typeof source === "string")));
