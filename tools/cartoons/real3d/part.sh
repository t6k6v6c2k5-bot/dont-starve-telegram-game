#!/bin/bash
# Одна частина рендера: S=… bash part.sh <номер 0..N-1> <N> <кадрів при 24 к/с> <семпли> <ширина> <висота> <камера> <назва>
# 12 к/с: рахуємо кожен другий кадр. Результат: parts/<назва>_<номер>.mp4
set -eo pipefail; export S; k=$1 N=$2 T=$3; H=$(cd "$(dirname "$0")"; pwd); n=$((T/2)); a=$((k*n/N*2)); b=$(((k+1)*n/N*2)); O=$S/fr_$8_$k; mkdir -p $O $H/parts
export BLENDER_USER_RESOURCES=$S/ext FR=$a,$b STEP=2; t0=$(date +%s); cd $H
$S/v/bin/python act.py $O/ $4 $5 $6 $7 > $O/log.txt 2>&1
c=$(ls $O/*.png | wc -l); [ $c = $(((b-a)/2)) ] || { echo "кадрів $c, треба $(((b-a)/2))"; exit 1; }
ffmpeg -y -loglevel error -framerate 12 -pattern_type glob -i "$O/*.png" -c:v libx264 -preset slow -crf 13 -pix_fmt yuv420p $H/parts/$8_$k.mp4
echo "PART_OK $k кадри $a-$b ($c) за $(($(date +%s)-t0)) с, $(nproc) ядер"
