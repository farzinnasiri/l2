#!/usr/bin/env bash
# Fetches L2's own TTS references (the Gemini voices the app compares against): corpus/G-<voice>/<slug>.24k.pcm
# A few cents in total. Stops once this run has spent MAX_DOLLARS (default 0.25) on the key.
set -euo pipefail
cd "$(dirname "$0")"
KEY="$(node --env-file-if-exists=../../.env.experiments.local -p 'process.env.OPENROUTER_EXPERIMENTS_API_KEY || ""')"
: "${KEY:?OPENROUTER_EXPERIMENTS_API_KEY is required}"
MAX_DOLLARS="${MAX_DOLLARS:-0.25}"
read -r -a VOICES <<< "${VOICES:-Kore Charon Aoede Puck}"
if [ $# -gt 0 ]; then WORDS=("$@"); else
  WORDS=(pala palla caro carro nono nonno sete sette fato fatto pena penna casa cassa cane pane gnocchi occhi specchio speccio
    "per favore" buongiorno "mi chiamo Luca" "quanto costa" grazie ciao)
fi
usage() { curl -s -H "Authorization: Bearer $KEY" https://openrouter.ai/api/v1/key | python3 -c "import json,sys; print(json.load(sys.stdin)['data']['usage'])"; }
start=$(usage)
for voice in "${VOICES[@]}"; do
  mkdir -p "corpus/G-$voice"
  for word in "${WORDS[@]}"; do
    slug=$(echo "$word" | tr ' ' '-')
    [ -s "corpus/G-$voice/$slug.24k.pcm" ] && continue
    spent=$(python3 -c "print($(usage) - $start)")
    if python3 -c "import sys; sys.exit(0 if $spent > $MAX_DOLLARS else 1)"; then echo "cap reached after \$$spent"; exit 1; fi
    body=$(python3 -c 'import json,sys; print(json.dumps({"model":"google/gemini-3.8-flash-tts","input":sys.argv[1],"voice":sys.argv[2],"response_format":"pcm","instructions":"Read the text aloud exactly as written, word for word. Speak at a calm, natural pace. Use natural, native Italian pronunciation. Do not name punctuation marks aloud."}))' "$word" "$voice")
    curl -sf https://openrouter.ai/api/v1/audio/speech -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
      -d "$body" -o "corpus/G-$voice/$slug.24k.pcm"
    echo "$voice $word $(wc -c < "corpus/G-$voice/$slug.24k.pcm") bytes"
  done
done
echo "spent \$$(python3 -c "print(round($(usage) - $start, 4))")"
