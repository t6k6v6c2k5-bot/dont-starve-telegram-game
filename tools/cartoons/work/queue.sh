#!/bin/bash
# черга повних рендерів: ./queue.sh "divan3d 49" "pens3d 48" — кожен після попереднього; наприкінці збирає відео
cd "$(dirname "$0")";for a in "$@";do set -- $a;F=$1;D=$2;while pgrep -f "render.cjs .8334" >/dev/null;do sleep 4;done
for w in 0 1 2 3;do F=$F nohup node render.cjs .8334 24 $F/frames $w 4 $D > $F/r$w.log 2>&1 & done;wait;./fin.sh $F $((D*24)) > $F/fin.log 2>&1;done
