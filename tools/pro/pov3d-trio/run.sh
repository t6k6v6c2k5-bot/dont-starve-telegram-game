# run.sh film dir "shots": two resumable workers
cd "$(dirname "$0")"; f=$1;d=$2;mkdir -p $d/fr
w(){ for s in $3;do for a in 1 2 3;do bl/bin/python $f.py $s 720 8 $d/fr plan $1 2 >> $d/r_$1.log 2>&1 && break;done;done; }
w 0 2 "$3" & w 1 2 "$3" & wait; echo done $d $(ls $d/fr/*.png|wc -l)
