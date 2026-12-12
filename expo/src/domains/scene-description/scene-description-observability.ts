"use client";

import { createWideEvent } from "@shared/observability/wide-events";

export type SceneDescriptionInteraction =
  | "beside_hidden"
  | "beside_shown"
  | "lens_collapsed"
  | "lens_restored"
  | "lens_shown"
  | "viewer_closed"
  | "viewer_opened";

export function captureSceneDescriptionInteraction(
  action: SceneDescriptionInteraction,
  sceneDescriptionSessionId: string,
) {
  createWideEvent("scene_description_interaction")
    .set("event.source", "client")
    .set("scene.action", action)
    .set("scene.id", sceneDescriptionSessionId)
    .set("scene.reference_layout", window.innerWidth >= 1280 ? "sidecar" : "shelf")
    .success()
    .emit();
}
