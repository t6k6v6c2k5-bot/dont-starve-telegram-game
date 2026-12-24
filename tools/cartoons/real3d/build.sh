#!/bin/bash
# Склейка: bash build.sh <фільм> <N частин> <секунд> → <фільм>/<фільм>.mp4 (не збере неповний)
set -eo pipefail; H=$(cd "$(dirname "$0")"; pwd); cd $H; f=$1 N=$2 T=$3; L=$(mktemp); s=0
for ((i=0;i<N;i++)); do p=parts/${f}_$i.mp4; [ -s $p ] || { echo "немає $p"; exit 1; }; echo "file '$H/$p'" >> $L; s=$((s+$(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 $p))); done
n=$(awk "BEGIN{print int($T*12+.5)}"); [ $s = $n ] || { echo "кадрів $s, треба $n"; exit 1; }
cd $f; ffmpeg -y -v error -f concat -safe 0 -i $L -i mix.wav -vf "${VF:+$VF,}scale=1080:1920:flags=lanczos,unsharp=5:5:0.5:5:5:0,fps=24,ass=subs.ass,format=yuv420p" -af loudnorm=I=-15:TP=-2:LRA=11 -ar 48000 -c:v libx264 -crf 19 -maxrate 9000k -bufsize 18M -preset slow -c:a aac -b:a 256k -t $T -movflags +faststart $f.mp4; echo "BUILD_OK $f $s кадрів"
