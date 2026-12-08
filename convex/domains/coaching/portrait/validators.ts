import { v } from "convex/values";

const items = v.array(v.string());

export const learnerPortraitNotesValidator = v.object({
  now: items,
  comingUp: items,
  people: items,
  loves: items,
  weighsOn: items,
  talkStyle: items,
  threads: items,
  curiousAbout: items,
  language: items,
});

export const learnerPortraitConversationValidator = v.object({
  date: v.string(),
  gist: v.string(),
});

export const learnerPortraitSectionValidator = v.union(
  v.literal("now"),
  v.literal("comingUp"),
  v.literal("people"),
  v.literal("loves"),
  v.literal("weighsOn"),
  v.literal("talkStyle"),
  v.literal("threads"),
  v.literal("curiousAbout"),
  v.literal("language"),
);

export const learnerPortraitKeptValidator = v.object({
  section: learnerPortraitSectionValidator,
  text: v.string(),
  source: v.union(v.literal("corrected"), v.literal("written"), v.literal("imported")),
  at: v.number(),
});

export const learnerPortraitForgottenValidator = v.object({
  section: learnerPortraitSectionValidator,
  text: v.string(),
  at: v.number(),
});
