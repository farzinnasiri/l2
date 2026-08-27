import {
  aeroPack,
  crispPack,
  glassPack,
  organicPack,
  softPack,
} from "../sounds/packs";
import type { SoundSource } from "./engine";
import type { SoundRole } from "./sound-roles";

/**
 * L2's semantic palette: precise controls, airy surfaces, warm progress, and
 * restrained warnings. Roles stay stable even when individual timbres evolve.
 */
export const l2Pack: Record<SoundRole, SoundSource> = {
  "interaction.tap": crispPack["interaction.tap"],
  "interaction.subtle": crispPack["interaction.subtle"],
  "interaction.toggle": crispPack["interaction.toggle"],
  "interaction.confirm": organicPack["interaction.confirm"],
  "overlay.open": aeroPack["overlay.open"],
  "overlay.close": aeroPack["overlay.close"],
  "overlay.expand": aeroPack["overlay.expand"],
  "overlay.collapse": aeroPack["overlay.collapse"],
  "navigation.forward": crispPack["navigation.forward"],
  "navigation.backward": crispPack["navigation.backward"],
  "navigation.tab": crispPack["navigation.tab"],
  "notification.info": glassPack["notification.info"],
  "notification.companion": glassPack["notification.companion"],
  "notification.success": organicPack["notification.success"],
  "notification.warning": softPack["notification.warning"],
  "notification.error": softPack["notification.error"],
  "hero.complete": organicPack["hero.complete"],
  "hero.milestone": organicPack["hero.milestone"],
};
