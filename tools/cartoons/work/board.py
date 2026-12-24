import sys,glob
from PIL import Image,ImageDraw
d=sys.argv[1];F=sorted(glob.glob(f'{d}/check/anim/*.jpg'))
for n in range(0,len(F),20):
    S=Image.new('RGB',(3000,1066))
    for i,f in enumerate(F[n:n+20]):
        x=Image.open(f).resize((300,533));ImageDraw.Draw(x).text((6,4),f"t={(n+i)/2}s",fill=(255,0,0));S.paste(x,(i%10*300,i//10*533))
    S.save(f'{d}/check/board{n//20+1}.jpg',quality=88)
