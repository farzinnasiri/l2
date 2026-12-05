import path from "node:path";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

const expoBackendImportsToRemove = new Set([
  "@backend/domains/coaching/cards",
  "@backend/domains/coaching/chat_suggestions",
  "@backend/domains/coaching/model_focus",
  "@backend/domains/coaching/presence/model",
  "@backend/domains/coaching/presence/proactive_invitations",
  "@backend/domains/learning_plan/challenges/lock_in",
  "@backend/domains/learning_plan/challenges/make_challenge",
  "@backend/domains/learning_plan/challenges/model",
  "@backend/domains/learning_plan/challenges/packs",
  "@backend/domains/learning_plan/exposure",
  "@backend/domains/learning_plan/model",
  "@backend/domains/reading/model",
  "@backend/domains/scene_description/model",
  "@backend/platform/features",
]);

const rootBoundaries = {
  rules: {
    "expo-backend-imports": {
      meta: { type: "problem", schema: [] },
      create(context) {
        const check = (node, source) => {
          if (typeof source !== "string" || !source.startsWith("@backend/")) return;
          const target = "@backend/" + path.posix.normalize(source.slice("@backend/".length));
          if (target.startsWith("@backend/_generated/") || expoBackendImportsToRemove.has(target)) return;
          context.report({ node, message: "Expo reads the backend through @backend/_generated; move the decision behind a Convex function or the value into shared/." });
        };
        const declaration = (node) => check(node, node.source?.value);
        return {
          ImportDeclaration: declaration,
          ExportNamedDeclaration: declaration,
          ExportAllDeclaration: declaration,
          ImportExpression: (node) => check(node, node.source?.value),
          TSImportType: (node) => check(node, node.argument?.literal?.value ?? node.argument?.value),
        };
      },
    },
  },
};

export const boundaries = [
  { files: ["**/*.{ts,tsx}"], languageOptions: { parser: tseslint.parser } },
  {
    files: ["expo/src/**/*.{ts,tsx}"],
    plugins: { l2: rootBoundaries },
    rules: {
      "l2/expo-backend-imports": "error",
      "no-restricted-imports": ["error", { patterns: [
        { regex: "^(?:\\.\\./)+(?:convex|shared)/", message: "Use the @backend/ or @shared/ alias." },
        { regex: "^@l2/", message: "The Next source tree is gone; import from @/, @shared/ or @backend/_generated." },
      ] }],
    },
  },
  {
    files: ["shared/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { regex: "^(?:@/|@backend/|@shared/|(?:\\.\\./)+(?:convex|expo)/)", message: "shared/ holds values both roots use and imports nothing from either root." },
        { regex: "^(?:react|react-native|expo|convex)(?:/|$)", message: "shared/ is plain TypeScript with no runtime framework." },
      ] }],
    },
  },
  {
    files: ["convex/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { regex: "^(?:\\.\\./)+expo/", message: "The backend never depends on the Expo app." },
        { regex: "^@/", message: "The backend imports by relative path." },
      ] }],
    },
  },
  {
    files: ["convex/{domains,platform}/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { regex: "^(?:\\.\\./)+expo/", message: "The backend never depends on the Expo app." },
        { regex: "^@/", message: "The backend imports by relative path." },
        { regex: "^\\.\\./\\.\\./(?!_generated/|schema(?:Validators)?$)[^/]+$", message: "Convex backend modules depend on domain modules, not root composition files." },
      ] }],
    },
  },
];

export default [
  ...boundaries,
  { plugins: { "react-hooks": reactHooks }, linterOptions: { reportUnusedDisableDirectives: "off" } },
  { ignores: ["convex/_generated/**", "expo/dist/**", "expo/.expo/**", "expo/node_modules/**"] },
];
