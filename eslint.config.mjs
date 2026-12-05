import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import { boundaries } from "./eslint.boundaries.mjs";

export default defineConfig([
  ...tseslint.configs.recommended,
  ...boundaries,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-hooks/set-state-in-effect": "off",
      "@typescript-eslint/no-unused-vars": "warn",
    },
  },
  {
    files: ["expo/metro.config.cjs", "expo/src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-require-imports": ["error", {
        allow: ["\\.(?:png|jpg|webp|svg|mp3)$", "^node:path$", "^expo/metro-config$"],
      }],
    },
  },
  globalIgnores([
    "expo/.expo/**",
    "expo/dist/**",
    "expo/node_modules/**",
    "build/**",
    "convex/_generated/**",
    "expo/public/sw.js",
    "artifacts/**",
    "output/**",
    "backups/**",
    "design-explorations/**",
    "test-audience-runs/**",
  ]),
]);
