# tt.sh film dir w "shot t t" "shot t t" ... : draft frames in parallel + sheet dir/sheet.jpg
f=$1;d=$2;w=$3;shift 3;rm -rf $d/t;mkdir -p $d/t
for s in "$@";do set -- $s;sh=$1;shift;bl/bin/python $f.py $sh $w 6 $d/t "$@" > $d/l_$sh 2>&1 & done;wait
grep -hA1 -E "^[A-Za-z]*Error:|^  File.*trio/[a-z]*.py" $d/l_* | tail -8;bash sh.sh $d/sheet.jpg $(ls $d/t/*.png)
