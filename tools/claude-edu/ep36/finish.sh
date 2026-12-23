#!/bin/bash
# Run AFTER out/voice.mp3 exists (Gemini TTS Puck, see sources.md).
# Word timings -> render frames -> silent.mp4 -> mux voice + ducked music -> out/ep36_final.mp4
set -e
cd "$(dirname "$0")"
python3 ../../cartoons/words.py out/voice.mp3 ru > out/words.json
python3 env.py   # voice RMS envelope -> out/env.json (waveforms)
node render.js out/words.json | tee out/render.log
D=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['DUR'])")
C=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['CTA'])")
cd .. && ./mux.sh ep36 $D $C
