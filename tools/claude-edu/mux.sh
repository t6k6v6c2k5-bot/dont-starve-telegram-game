#!/bin/bash
# mux.sh <ep> <duration> <cta_start>
ep=$1; D=$2; C=$3; FO=$(python3 -c "print($D-1.3)")
ffmpeg -y -loglevel error -i $ep/out/silent.mp4 -i $ep/out/voice.mp3 -i ../pro/music.mp3 -filter_complex "[1:a]aresample=48000,apad,atrim=0:$D[v];[2:a]aresample=48000,atrim=0:$D,asetpts=PTS-STARTPTS,volume='if(lt(t,$C),0.10,0.065)':eval=frame,afade=t=in:d=0.5,afade=t=out:st=$FO:d=1.25[m];[v][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14.5:TP=-2:LRA=11,aresample=48000,volume=1.28,alimiter=limit=0.82:level=false,atrim=0:$D[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -ar 48000 -ac 2 -b:a 192k -t $D $ep/out/${ep}_final.mp4
ffmpeg -i $ep/out/${ep}_final.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
