#!/bin/bash
# Run AFTER out/voice.mp3 exists (one ElevenLabs call, see sources.md).
# Word timings -> render frames -> silent.mp4 -> mux voice + ducked music -> out/ep28_final.mp4
set -e
cd "$(dirname "$0")"
python3 ../../cartoons/words.py out/voice.mp3 ru > out/words.json
node render.js out/words.json | tee out/render.log
D=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['DUR'])")
C=$(python3 -c "import json;t=json.load(open('out/timeline.json'))['tokens'];print(t[39][1])")
cd .. && ./mux.sh ep28 $D $C
