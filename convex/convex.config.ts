import { defineApp } from "convex/server";
import { v } from "convex/values";
import migrations from "@convex-dev/migrations/convex.config.js";

const app = defineApp({
  env: {
    POSTHOG_PROJECT_TOKEN: v.optional(v.string()),
    POSTHOG_HOST: v.optional(v.string()),
    OBSERVABILITY_ENVIRONMENT: v.optional(v.string()),
    BOOTSTRAP_ADMIN_EMAIL: v.optional(v.string()),
    OPENAI_API_KEY: v.string(),
    SPEAKING_ENABLED: v.optional(v.string()),
    L2_PRONUNCIATION_PRACTICE: v.optional(v.string()),
    L2_ZONE: v.optional(v.string()),
    OPENROUTER_API_KEY: v.string(),
    TTS_FEMALE_VOICE: v.optional(v.string()),
    TTS_MALE_VOICE: v.optional(v.string()),
  },
});
app.use(migrations);

export default app;
