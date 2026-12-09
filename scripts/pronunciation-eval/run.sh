#!/usr/bin/env bash
# Builds and runs the offline pronunciation evaluation (no network). Build the corpus first with corpus.sh.
set -euo pipefail
cd "$(dirname "$0")/../.."
ESBUILD=$(ls -d node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | tail -1)
"$ESBUILD" scripts/pronunciation-eval/eval.ts --bundle --platform=node --format=esm --target=node22 \
  --outfile=scripts/pronunciation-eval/.build/eval.mjs --log-level=warning
node scripts/pronunciation-eval/.build/eval.mjs "$@"
