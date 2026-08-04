import {
  L2_SURFACE_LIMITS,
  type CoachSurfaceContext,
  type CoachSurfaceContextDraft,
  type CoachSurfaceOmission,
} from "@/domains/l2-presence/model";

function boundText(value: string, limit: number) {
  const normalized = value.trim();
  return normalized.length <= limit
    ? { value: normalized, truncated: false }
    : { value: `${normalized.slice(0, limit).trimEnd()}…`, truncated: true };
}

export function finalizeCoachSurfaceContext(draft: CoachSurfaceContextDraft): CoachSurfaceContext {
  const omissions: CoachSurfaceOmission[] = [...draft.omissions];
  const appendOmission = (omission: CoachSurfaceOmission) => {
    if (!omissions.some((current) => current.code === omission.code && current.message === omission.message)) {
      omissions.push(omission);
    }
  };

  const facts = draft.facts.slice(0, L2_SURFACE_LIMITS.maxFacts).map((fact) => {
    const bounded = boundText(fact, L2_SURFACE_LIMITS.maxFactChars);
    if (bounded.truncated) appendOmission({
      code: "content_truncated",
      message: "A long product fact was shortened to fit the coach context budget.",
    });
    return bounded.value;
  });
  if (draft.facts.length > facts.length) appendOmission({
    code: "collection_truncated",
    message: `${draft.facts.length - facts.length} additional product fact(s) were omitted.`,
  });

  const transientState = draft.transientState
    .slice(0, L2_SURFACE_LIMITS.maxTransientStateItems)
    .map((item) => {
      const bounded = boundText(item, L2_SURFACE_LIMITS.maxTransientStateChars);
      if (bounded.truncated) appendOmission({
        code: "input_truncated",
        message: "Temporary interface state was shortened to fit the coach context budget.",
      });
      return bounded.value;
    });
  if (draft.transientState.length > transientState.length) appendOmission({
    code: "collection_truncated",
    message: `${draft.transientState.length - transientState.length} temporary interface state item(s) were omitted.`,
  });

  let usedCharacters = facts.reduce((total, value) => total + value.length, 0)
    + transientState.reduce((total, value) => total + value.length, 0);
  const material = [] as CoachSurfaceContext["material"];
  for (const item of draft.material.slice(0, L2_SURFACE_LIMITS.maxMaterialItems)) {
    const remaining = Math.max(0, L2_SURFACE_LIMITS.maxContextChars - usedCharacters);
    if (remaining === 0) {
      appendOmission({ code: "content_truncated", message: "Additional page material was omitted by the total context budget." });
      break;
    }
    const bounded = boundText(item.text, Math.min(remaining, L2_SURFACE_LIMITS.maxMaterialChars));
    material.push({ ...item, text: bounded.value });
    usedCharacters += bounded.value.length;
    if (bounded.truncated) appendOmission({
      code: item.kind === "learner_input" ? "input_truncated" : "content_truncated",
      message: `${item.label} was shortened to fit the coach context budget.`,
    });
  }
  if (draft.material.length > material.length) appendOmission({
    code: "collection_truncated",
    message: `${draft.material.length - material.length} additional page material item(s) were omitted.`,
  });

  const omissionCodes = [...new Set(omissions.map((omission) => omission.code))];
  return {
    version: 2,
    kind: draft.kind,
    label: draft.label,
    facts,
    transientState,
    material,
    omissions,
    diagnostics: {
      characters: usedCharacters,
      truncated: omissionCodes.some((code) => code.includes("truncated")),
      omissionCodes,
    },
    resolvedAt: Date.now(),
  };
}
