#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
export PYTHONDONTWRITEBYTECODE=1
/Applications/Blender.app/Contents/MacOS/Blender -b -t 2 --python art/life/characters/build_cast.py -- --revision 6 --render
node art/life/characters/verify_cast.mjs
uv run --with pillow python art/life/characters/compose_proofs.py
