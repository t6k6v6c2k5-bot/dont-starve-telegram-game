#!/bin/bash
# Run AFTER out/voice.mp3 exists (one ElevenLabs call with voice_text.txt).
# Word timings -> render frames -> silent.mp4 -> mux voice + ducked music -> out/ep33_final.mp4
set -e
cd "$(dirname "$0")"
python3 ../../cartoons/words.py out/voice.mp3 ru > out/words.json
node render.js out/words.json | tee out/render.log
D=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['DUR'])")
C=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['CTA'])")
cd .. && ./mux.sh ep33 $D $C
