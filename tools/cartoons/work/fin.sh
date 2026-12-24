#!/bin/bash
# F кадров: ждёт рендер и собирает видео ТОЛЬКО если кадров ровно столько, сколько нужно
cd "$(dirname "$0")";until [ $(ls $1/frames/*.jpg|wc -l) -ge $2 ] || ! pgrep -f "render.cjs .8334 24 $1" >/dev/null;do sleep 5;done;sleep 2
n=$(ls $1/frames/*.jpg|wc -l);if [ $n -ne $2 ];then echo "НЕПОЛНЫЙ РЕНДЕР: $n из $2";grep -hv "^f " $1/r?.log|head -8;exit 1;fi;./$1/build.sh && ls -la $1/$1.mp4
