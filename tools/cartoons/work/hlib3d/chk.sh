#!/bin/bash
# chk.sh "t1;t2;..." ×N — параллельная проверка кадров, check/f1..fN/sheet.jpg
i=0;for a in "$@";do i=$((i+1));(timeout 160 node shot.cjs ${S:-.4} check/f$i "$a" 2>&1|sort|uniq -c|head -12)& done;wait
