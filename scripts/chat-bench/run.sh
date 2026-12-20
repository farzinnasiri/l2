#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
ESBUILD=$(ls -d node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | tail -1)
"$ESBUILD" scripts/chat-bench/bench.ts --bundle --platform=node --format=esm --target=node22 \
  --outfile=scripts/chat-bench/.build/bench.mjs --log-level=warning \
  --banner:js="import { createRequire } from 'module'; const require = createRequire(import.meta.url);"
node --env-file-if-exists=.env.experiments.local scripts/chat-bench/.build/bench.mjs "$@"
