import { v } from "convex/values";

export const catchUpPeriodValidator = v.union(
  v.literal("morning"),
  v.literal("afternoon"),
  v.literal("evening"),
);
export const catchUpProgressValidator = v.object({
  meaningful: v.boolean(),
  independent: v.boolean(),
  requestRecap: v.boolean(),
  complete: v.boolean(),
  observation: v.string(),
});
