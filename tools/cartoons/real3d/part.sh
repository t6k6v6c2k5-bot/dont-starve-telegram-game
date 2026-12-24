#!/bin/bash
# Одна частина рендера: S=… bash part.sh <фільм> <номер 0..N-1> <N> <кадрів при 24 к/с> <семпли> <ширина> <висота>
# 12 к/с: рахуємо кожен другий кадр. Готові кадри не перераховує. Результат: parts/<фільм>_<номер>.mp4
set -eo pipefail; export S; f=$1 k=$2 N=$3 T=$4; H=$(cd "$(dirname "$0")"; pwd); n=$((T/2)); a=$((k*n/N*2)); b=$(((k+1)*n/N*2)); O=$S/fr_${f}_$k; mkdir -p $O $H/parts
export BLENDER_USER_RESOURCES=$S/ext FR=$a,$b STEP=2; t0=$(date +%s); cd $H
$S/v/bin/python $f.py $O/ $5 $6 $7 > $O/log.txt 2>&1 || { tail -n 5 $O/log.txt; exit 1; }
c=$(ls $O/0*.png | wc -l); [ $c = $(((b-a)/2)) ] || { echo "кадрів $c, треба $(((b-a)/2))"; exit 1; }
ffmpeg -y -loglevel error -framerate 12 -pattern_type glob -i "$O/0*.png" -c:v libx264 -preset slow -crf 13 -pix_fmt yuv420p $H/parts/${f}_$k.mp4
echo "PART_OK $f $k кадри $a-$b ($c) за $(($(date +%s)-t0)) с, $(nproc) ядер"
