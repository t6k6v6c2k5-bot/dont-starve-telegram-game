#!/bin/bash
# розкадровки 4 к/с для контролера анатомії: ./boards.sh "olivie3d 48" ... → <ролик>/check/anim (кадр N = N/4 с)
cd "$(dirname "$0")";for a in "$@";do set -- $a;rm -rf $1/check/anim;for w in 0 1 2 3;do F=$1 node render.cjs .42 4 $1/check/anim $w 4 $2 > $1/a$w.log 2>&1 & done;wait;done;echo READY
