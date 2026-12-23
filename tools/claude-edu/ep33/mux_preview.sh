#!/bin/bash
# No-voice preview (estimated word timings, music bed only) to check visuals before spending voice credits.
# Run: python3 make_est.py > out/est_words.json && node render.js out/est_words.json --tag=preview && bash mux_preview.sh
set -e
cd "$(dirname "$0")"
D=$(python3 -c "import json;print(json.load(open('out/timeline_preview.json'))['DUR'])")
FO=$(python3 -c "print($D-1.4)")
ffmpeg -y -loglevel error -i out/silent_preview.mp4 -i ../../pro/music.mp3 -filter_complex "[1:a]aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,afade=t=in:d=0.25,afade=t=out:st=$FO:d=1.4,loudnorm=I=-15:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.8:level=false,atrim=0:$D[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -ar 48000 -ac 2 -b:a 192k -t $D -movflags +faststart out/ep33_preview_novoice.mp4
echo "out/ep33_preview_novoice.mp4  ${D}s"
