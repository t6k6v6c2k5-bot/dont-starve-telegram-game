#!/bin/bash
# F=yamy3d ./chk.sh "t1;t2@px,py,pz,lx,ly,lz,fov" ... → $F/check/fN/sheet.jpg + общий p0.jpg
F=${F:-yamy3d};export F;i=0;for a in "$@";do i=$((i+1));(timeout 160 node shot.cjs ${S:-.36} $F/check/f$i "$a" 2>&1|sort|uniq -c|head -12)& done;wait
python3 - $F $# <<'E'
import sys
from PIL import Image
S=[Image.open(f'{sys.argv[1]}/check/f{i+1}/sheet.jpg') for i in range(int(sys.argv[2]))];n=2 if len(S)>1 else 1
w=max(x.width for x in S);h=max(x.height for x in S);o=Image.new('RGB',(w*n,h*((len(S)+n-1)//n)))
for i,x in enumerate(S):o.paste(x,(i%n*w,i//n*h))
o.save(f'{sys.argv[1]}/check/p0.jpg',quality=90)
E
