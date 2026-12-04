#!/bin/bash
# ep32 no-voice version (copied from ep28/mux_novoice.sh): captions only, music bed ../pro/music.mp3, no voice.
# Run: bash ep32/mux_novoice.sh  (after: node ep32/render.js --novoice)
set -e
cd "$(dirname "$0")/.."
D=22.8
ffmpeg -y -loglevel error -i ep32/out/silent_novoice.mp4 -i ../pro/music.mp3 -filter_complex "[1:a]aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,afade=t=in:d=0.25,afade=t=out:st=21.4:d=1.4,loudnorm=I=-15:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.8:level=false,atrim=0:$D[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -ar 48000 -ac 2 -b:a 192k -t $D -movflags +faststart ep32/out/ep32_final.mp4
ffmpeg -i ep32/out/ep32_final.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
