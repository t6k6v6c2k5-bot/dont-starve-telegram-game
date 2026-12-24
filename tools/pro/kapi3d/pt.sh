f=$1;d=$2
w(){ for s in $3;do for a in 1 2 3;do bl/bin/python $f.py $s 720 8 $d/fr patch $1 2 >> $d/p_$1.log 2>&1 && break;done;done; }
w 0 2 "$3" & w 1 2 "$3" & wait; echo patched $(ls $d/frp/*.png|wc -l)
