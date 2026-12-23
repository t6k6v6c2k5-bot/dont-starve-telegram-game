#!/bin/bash
# ep30 audio: music bed only (same file as ep14/ep24, no voice), short fades for a clean loop. Run from claude-edu: bash ep30/mux30.sh
D=8.0
ffmpeg -y -loglevel error -i ep30/out/silent.mp4 -i ../pro/music.mp3 -filter_complex "[1:a]aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,afade=t=in:d=0.25,afade=t=out:st=7.3:d=0.7,loudnorm=I=-15.5:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.8:level=false,atrim=0:$D[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -ar 48000 -ac 2 -b:a 192k -t $D ep30/out/ep30_final.mp4
ffmpeg -i ep30/out/ep30_final.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
