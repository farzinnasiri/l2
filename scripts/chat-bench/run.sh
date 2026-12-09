#!/usr/bin/env bash
# Builds the chat benchmark and runs it with the dev deployment's OpenRouter key. Arguments go to bench.ts.
set -euo pipefail
cd "$(dirname "$0")/../.."
ESBUILD=$(ls -d node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | tail -1)
"$ESBUILD" scripts/chat-bench/bench.ts --bundle --platform=node --format=esm --target=node22 \
  --outfile=scripts/chat-bench/.build/bench.mjs --log-level=warning \
  --banner:js="import { createRequire } from 'module'; const require = createRequire(import.meta.url);"
OPENROUTER_API_KEY="${OPENROUTER_API_KEY:-$(npx convex env get OPENROUTER_API_KEY)}" node scripts/chat-bench/.build/bench.mjs "$@"
