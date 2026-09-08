import { convexTest } from "convex-test";
import { defaultCoachSchedule } from "../../../src/domains/coach-access/policy";
import { api } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

export async function createEverydayJourneyFixture() {
  const t = convexTest(schema, modules);
  const learner = t.withIdentity({
    tokenIdentifier: "test|everyday-journey",
    subject: "test|everyday-journey",
    email: "journey@example.com",
  });
  const created = await learner.mutation(api.domains.learning_profile.interface.create, {
    learningLanguage: "it",
  });
  await learner.mutation(api.domains.learning_profile.interface.completeSetup, {
    learningProfileId: created!.learningProfileId,
    proficiencyLevel: 2,
    interestAreas: [],
    interests: [],
    coachStyle: 1,
    desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
    coachSchedule: defaultCoachSchedule("flow", false),
  });

  return { t, learner, learningProfileId: created!.learningProfileId };
}

export async function insertEverydayCatalogBand(
  t: ReturnType<typeof convexTest>,
  priority: 1 | 2 | 3 | 4,
  count = 10,
) {
  await t.run(async (ctx) => {
    for (let priorityOrder = 1; priorityOrder <= count; priorityOrder += 1) {
      const rank = (priority - 1) * 250 + priorityOrder;
      const term = `p${priority}-term-${priorityOrder}`;
      await ctx.db.insert("termCatalogEntries", {
        language: "it",
        rank,
        priority,
        priorityOrder,
        term,
        termLower: term,
        meaning: `Meaning ${rank}`,
        examples: [{
          contextPhrase: `${term} in context.`,
          contextTranslation: `Meaning ${rank} in context.`,
        }],
      });
    }
  });
}
