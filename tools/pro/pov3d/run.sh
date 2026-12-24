# run.sh i n : resumable worker
for s in s1 s7 s4 s5 s6 s2 s3 s8 s4a;do bl/bin/python film.py $s 720 8 fr plan $1 $2 >> lr_$1 2>&1;done;echo DONE >> lr_$1
