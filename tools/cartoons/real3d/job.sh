#!/bin/bash
# Усе для однієї сесії: bash job.sh <фільм> <номер 0..N-1> <N> <кадрів при 24 к/с> [семпли ширина висота]
set -eo pipefail; H=$(cd "$(dirname "$0")"; pwd); cd $H; export S=${S:-/tmp/r3d}; f=$1 k=$2 N=$3 T=$4; mkdir -p $S; BR=claude/magical-meitner-eq5uez
if [ -x $S/v/bin/python ] && [ -d $S/dl/data/hair ]; then export BLENDER_USER_RESOURCES=$S/ext; $S/v/bin/python labels.py $S/test/lab; $S/v/bin/python cast.py > $S/test/cast.log 2>&1; else bash setup.sh > $S/setup.log 2>&1 || { tail -n 8 $S/setup.log; exit 1; }; fi
[ -s $S/test/cast.blend ]; if [ $f = dovidka ]; then export BLENDER_USER_RESOURCES=$S/ext; $S/v/bin/python labels2.py $S/test/lab; OUT=cast2 $S/v/bin/python cast.py did kasa > $S/test/cast2.log 2>&1; fi; bash part.sh $f $k $N $T ${5:-16} ${6:-720} ${7:-1280}
git add parts/${f}_$k.mp4; git commit -qm "$f: частина $k з $N"
for i in 1 2 3 4 5 6 7 8; do git push -q origin HEAD:$BR 2>/dev/null && { echo "PUSH_OK $k"; exit 0; }; sleep $((RANDOM%9+3)); git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; done; echo "PUSH_FAIL $k"; exit 1
