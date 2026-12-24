#!/bin/bash
# дорендер двох планів і фінальна збірка
cd "$(dirname "$0")/.."
until [ $(ls pens3d/frames/*.jpg | wc -l) -ge 1152 ]; do sleep 2; done; sleep 1
pkill -f "fin.sh pens3d"; pkill -f "queue.sh pens3d"; sleep .5; pkill -x ffmpeg
for i in $(seq 60 113) $(seq 460 557); do rm -f pens3d/frames/$(printf %05d $i).jpg; done
for w in 0 1 2 3; do F=pens3d node render.cjs .8334 24 pens3d/frames $w 4 48 > pens3d/r$w.log 2>&1 & done; wait
[ $(ls pens3d/frames/*.jpg | wc -l) -eq 1152 ] && ./pens3d/build.sh && echo READY
