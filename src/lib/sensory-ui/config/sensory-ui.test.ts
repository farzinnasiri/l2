import { describe, expect, it } from "vitest";
import { mergeConfig, resolveRole } from "./config";
import { ALL_SOUND_ROLES } from "./sound-roles";
import { l2Pack } from "./l2-pack";
import { aeroPack, crispPack, organicPack, softPack } from "../sounds/packs";

describe("L2 Sensory UI integration", () => {
  const config = mergeConfig({
    theme: "l2",
    categories: {
      interaction: true,
      overlay: true,
      navigation: true,
      notification: true,
      hero: true,
    },
  });

  it("resolves every semantic role to a procedural synthesizer", () => {
    for (const role of ALL_SOUND_ROLES) {
      expect(resolveRole(role, config), role).toBeTypeOf("function");
    }
  });

  it("keeps hero feedback explicitly enabled", () => {
    expect(config.categories.hero).toBe(true);
    expect(resolveRole("hero.complete", config)).toBeTypeOf("function");
    expect(resolveRole("hero.milestone", config)).toBeTypeOf("function");
  });

  it("uses distinct timbres for controls, surfaces, outcomes, and milestones", () => {
    expect(l2Pack["interaction.tap"]).toBe(crispPack["interaction.tap"]);
    expect(l2Pack["overlay.open"]).toBe(aeroPack["overlay.open"]);
    expect(l2Pack["notification.success"]).toBe(organicPack["notification.success"]);
    expect(l2Pack["notification.error"]).toBe(softPack["notification.error"]);
    expect(l2Pack["hero.complete"]).toBe(organicPack["hero.complete"]);
  });
});
