#!/bin/bash
# Контактні аркуші готового ролика: bash sheet2.sh <mp4> <вихідний префікс>
set -e; T=$(mktemp -d); ffmpeg -v error -i $1 -vf "fps=2,scale=270:480,drawtext=text='%{pts\:hms}':fontsize=22:fontcolor=yellow:box=1:boxcolor=black" $T/%03d.png; for i in 0 1; do ffmpeg -y -v error -start_number $((i*24+1)) -i $T/%03d.png -vf "tile=8x3" -frames:v 1 $2_$i.jpg; done; rm -r $T
