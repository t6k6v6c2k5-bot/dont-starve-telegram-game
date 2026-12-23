#!/bin/bash
# ep28 muted-friendly version: captions only, music bed only (same file as ep30/mux30.sh), no voice.
# Run: bash ep28/mux_novoice.sh  (after: node ep28/render.js --novoice)
set -e
cd "$(dirname "$0")/.."
D=21.0
ffmpeg -y -loglevel error -i ep28/out/silent_novoice.mp4 -i ../pro/music.mp3 -filter_complex "[1:a]aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,afade=t=in:d=0.25,afade=t=out:st=19.6:d=1.4,loudnorm=I=-15:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.8:level=false,atrim=0:$D[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -ar 48000 -ac 2 -b:a 192k -t $D -movflags +faststart ep28/out/ep28_final.mp4
ffmpeg -i ep28/out/ep28_final.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
