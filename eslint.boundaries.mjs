import { readFileSync } from "node:fs";
import path from "node:path";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";


const unconverted = new Set(JSON.parse(readFileSync(new URL("./headless/unconverted.json", import.meta.url), "utf8")));
const CONVEX_HOOKS = /^use(?:Query|Queries|PaginatedQuery|Mutation|Action|Convex)$/;

const rootBoundaries = {
  rules: {
    "components-only-draw": {
      meta: { type: "problem", schema: [] },
      create(context) {
        const file = path.relative(import.meta.dirname, context.filename);
        let calls = false;
        return {
          ImportDeclaration(node) {
            if (node.source.value !== "convex/react") return;
            const hook = node.specifiers.find((specifier) => CONVEX_HOOKS.test(specifier.imported?.name ?? ""));
            if (!hook) return;
            calls = true;
            if (!unconverted.has(file)) context.report({ node: hook, message: "A component only draws. Move this into the screen's use-….ts hook, so it can run headless." });
          },
          "Program:exit"(node) {
            if (!calls && unconverted.has(file)) context.report({ node, message: "This file no longer calls Convex. Remove it from headless/unconverted.json." });
          },
        };
      },
    },
    "expo-backend-imports": {
      meta: { type: "problem", schema: [] },
      create(context) {
        const check = (node, source) => {
          if (typeof source !== "string" || !source.startsWith("@backend/")) return;
          const target = "@backend/" + path.posix.normalize(source.slice("@backend/".length));
          if (target.startsWith("@backend/_generated/")) return;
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
    files: ["expo/src/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: { "l2/components-only-draw": "error" },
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
