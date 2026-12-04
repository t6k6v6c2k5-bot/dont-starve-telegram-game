#!/bin/bash
# Run AFTER out/voice.mp3 exists (Gemini TTS Puck, see sources.md).
# Word timings -> render frames -> silent.mp4 -> mux voice + ducked music -> out/ep35_final.mp4
set -e
cd "$(dirname "$0")"
python3 ../../cartoons/words.py out/voice.mp3 ru > out/words.json
node render.js out/words.json | tee out/render.log
D=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['DUR'])")
C=$(python3 -c "import json;print(json.load(open('out/timeline.json'))['CTA'])")
# ../mux.sh with volume 1.28 -> 1.15 (mux.sh gave -13.6 LUFS here; target -14...-16)
cd .. && sed 's/volume=1.28/volume=1.15/' mux.sh | bash -s ep35 $D $C
