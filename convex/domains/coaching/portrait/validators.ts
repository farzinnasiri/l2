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
