import { v } from "convex/values";

export const scenePracticePreferences = v.object({
  hint: v.union(v.literal("clue"), v.literal("start"), v.literal("example")),
  feedback: v.union(v.literal("ask"), v.literal("each"), v.literal("review")),
  alwaysTranslate: v.boolean(),
});
