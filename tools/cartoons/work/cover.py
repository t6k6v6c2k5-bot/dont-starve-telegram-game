# cover.py кадр.jpg вихід.png "РЯДОК 1|РЯДОК 2" [розмір] [y низу] — жовтий рядок позначається *
import sys,subprocess
from PIL import Image,ImageDraw,ImageFont,ImageFilter
src,out,txt=sys.argv[1:4];sz=int(sys.argv[4]) if len(sys.argv)>4 else 150;yb=int(sys.argv[5]) if len(sys.argv)>5 else 1640
F=[l.split(':')[0] for l in subprocess.run(['fc-list'],capture_output=True,text=True).stdout.splitlines() if 'InterDisplay-Black.' in l][0]
im=Image.open(src).convert('RGB').resize((1080,1920),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2,70,2));L=txt.split('|');d=ImageDraw.Draw(im)
fs=[]
for l in L:
    s=sz
    while ImageFont.truetype(F,s).getlength(l.strip('*'))>960:s-=4
    fs.append(s)
h=sum(int(s*1.06) for s in fs);sh=Image.new('L',im.size,0);ImageDraw.Draw(sh).rectangle([0,yb-h-60,1080,yb+60],fill=150);im.paste((10,8,8),(0,0),sh.filter(ImageFilter.GaussianBlur(90)));y=yb-h
for l,s in zip(L,fs):
    f=ImageFont.truetype(F,s);t=l.strip('*');d.text((540,y),t,font=f,anchor='ma',fill='#ffcf1f' if '*' in l else '#ffffff',stroke_width=max(8,s//14),stroke_fill='#17120f');y+=int(s*1.06)
im.save(out)
