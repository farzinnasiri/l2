#!/usr/bin/env bash
# Builds the local evaluation corpus from macOS Italian voices (free, offline): corpus/<voice>/<slug>.{16k,24k}.pcm
set -euo pipefail
cd "$(dirname "$0")"
VOICES=(Alice Eddy Flo Grandma Grandpa Reed Rocko Sandy Shelley)
WORDS=(pala palla caro carro nono nonno sete sette fato fatto pena penna casa cassa cane pane gnocchi occhi specchio speccio "per favore" buongiorno "mi chiamo Luca" "quanto costa" grazie ciao)
tmp=$(mktemp -d)
for voice in "${VOICES[@]}"; do
  mkdir -p "corpus/$voice"
  for word in "${WORDS[@]}"; do
    slug=$(echo "$word" | tr ' ' '-')
    [ -f "corpus/$voice/$slug.16k.pcm" ] && continue
    say -v "$voice" -o "$tmp/a.aiff" "$word"
    for rate in 16000 24000; do
      afconvert -f WAVE -d LEI16@$rate -c 1 "$tmp/a.aiff" "$tmp/b.wav"
      python3 -c "
import struct,sys
d=open(sys.argv[1],'rb').read();i=12
while i<len(d):
  cid=d[i:i+4];n=struct.unpack('<I',d[i+4:i+8])[0]
  if cid==b'data': open(sys.argv[2],'wb').write(d[i+8:i+8+n]);break
  i+=8+n+(n&1)" "$tmp/b.wav" "corpus/$voice/$slug.$((rate/1000))k.pcm"
    done
  done
done
rm -rf "$tmp"
echo "corpus ready: $(ls corpus | wc -l) voices"
