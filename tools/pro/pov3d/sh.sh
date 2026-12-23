# usage: sh.sh out.jpg file...
o=$1;shift;bl/bin/python - "$o" "$@" <<'P'
import sys
from PIL import Image
f=sys.argv[2:];im=[Image.open(x).convert('RGB') for x in f];w=max(i.width for i in im);h=max(i.height for i in im);n=min(6,len(im));s=Image.new('RGB',(n*(w+4),((len(im)+n-1)//n)*(h+4)))
for i,a in enumerate(im):s.paste(a,(i%n*(w+4),i//n*(h+4)))
s.save(sys.argv[1],quality=92)
P
