import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    files: ["src/domains/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/app/",
              message: "Domain modules cannot depend on route implementations.",
            },
            {
              regex: "^@/shell/",
              message: "Domain modules consume platform interfaces, not application-shell composition.",
            },
            {
              regex: "^@/components/(?!ui/|l2-mark$|language-glyph-background$)",
              message: "Business UI belongs in its owning domain; only shared visual primitives remain global.",
            },
            {
              regex: "^@/(?:hooks|types)/",
              message: "Generic layer buckets are not valid domain dependencies.",
            },
            {
              regex: "^@/lib/(?!utils$)",
              message: "Move business or platform logic out of the generic lib bucket.",
            },
            {
              regex: "^@/constants/(?!features$|ui$)",
              message: "Business configuration belongs to its owning domain.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/platform/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/(?:app|shell)/",
              message: "Platform modules cannot depend on route or application-shell composition.",
            },
            {
              regex: "^@/components/(?!ui/)",
              message: "Platform modules may use shared visual primitives, not feature components.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["convex/{domains,platform}/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^\\.\\./(?:\\.\\./)*src/(?:app|components|hooks)/",
              message: "Convex backend modules cannot depend on frontend implementations.",
            },
            {
              regex: "^\\.\\./(?:\\.\\./)*src/domains/.*/ui/",
              message: "Convex modules cannot depend on domain UI implementations.",
            },
            {
              regex: "^\\.\\./\\.\\./(?!_generated/|schema(?:Validators)?$)[^/]+$",
              message: "Convex backend modules depend on domain modules, not root composition files.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["expo/metro.config.cjs", "expo/src/**/*.{ts,tsx}"],
    rules: {
      // Metro needs literal require() calls to include native image assets.
      "@typescript-eslint/no-require-imports": ["error", {
        allow: ["\\.(?:png|jpg|webp|svg|mp3)$", "^node:path$", "^expo/metro-config$"],
      }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "expo/.expo/**",
    "expo/dist/**",
    "build/**",
    "next-env.d.ts",
    "convex/_generated/**",
    "public/sw.js",
    "public/workbox-*.js",
    "public/worker-*.js",
  ]),
]);

export default eslintConfig;
