# Етикетки й цінники для магазину: python labels.py <тека>
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import sys,os,random
O=sys.argv[1]; os.makedirs(O,exist_ok=True); F='/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'; f=lambda s,b=1:ImageFont.truetype(F%('-Bold' if b else ''),s)
def ctr(d,y,t,ft,c,w=512): d.text(((w-d.textlength(t,font=ft))/2,y),t,font=ft,fill=c)
def pack(n,t,sub,bg,fg,grain=None,ac=(255,255,255)):
    im=Image.new('RGB',(512,768),bg); d=ImageDraw.Draw(im); random.seed(n)
    d.rectangle((0,0,512,70),fill=ac); d.rectangle((0,700,512,768),fill=ac)
    if grain:
        d.ellipse((66,330,446,680),fill=tuple(int(c*.5) for c in grain))
        for _ in range(2600):
            x,y=random.gauss(256,95),random.gauss(505,85)
            if ((x-256)/185)**2+((y-505)/170)**2<1:
                k=random.uniform(.6,1.35); c=tuple(min(255,int(q*k)) for q in grain); a=random.randint(5,8); d.polygon([(x-a,y+a*.6),(x+a,y+a*.7),(x+random.uniform(-3,3),y-a)],fill=c)
    s=74
    while d.textlength(t,font=f(s))>460: s-=2
    ctr(d,130,t,f(s),fg); ctr(d,235,sub,f(34,0),fg); im.save(f'{O}/{n}.png')
pack('grechka','ГРЕЧКА','ядриця · 1 кг',(52,92,48),(255,246,214),(132,86,48),(214,176,70))
pack('rys','РИС','довгий · 1 кг',(196,40,44),(255,255,255),(238,232,214))
pack('pshono','ПШОНО','1 кг',(236,190,60),(90,50,20),(240,200,70),(120,70,30))
pack('makarony','МАКАРОНИ','ріжки · 800 г',(28,86,160),(255,230,120),(236,196,96),(240,206,80))
pack('boroshno','БОРОШНО','вищий ґатунок · 2 кг',(240,236,224),(40,70,140),None,(40,70,140))
pack('tsukor','ЦУКОР','1 кг',(236,242,248),(200,40,60),None,(200,40,60))
pack('oliya','ОЛІЯ','соняшникова · 1 л',(250,210,50),(150,60,10),None,(60,120,40))
pack('kava','КАВА','мелена · 250 г',(60,34,22),(240,210,150),(90,50,28),(180,130,60))
def tag(n,name,price):
    im=Image.new('RGB',(720,400),(236,236,228)); d=ImageDraw.Draw(im); d.rectangle((0,0,719,399),outline=(150,150,145),width=6)
    d.text((34,24),name,font=f(50),fill=(20,20,20)); d.line((34,98,686,98),fill=(20,20,20),width=4); a,b=price.split(','); ft=f(190); w=d.textlength(a,font=ft); x0=34 if len(a)<3 else 14
    d.text((x0,120),a,font=ft,fill=(12,12,12)); d.text((x0+w+10,130),b,font=f(92),fill=(12,12,12)); d.text((x0+w+14,248),'₴',font=f(80),fill=(12,12,12)); im.save(f'{O}/tag_{n}.png')
G=['94,90','97,40','101,20','104,60','108,30','189,90']
for i,p in enumerate(G): tag('g%d'%i,'Гречка 1 кг',p)
for n,t,a,b in(('ya','Яйця С1, 10 шт','74,50','149,90'),('ol','Олія 1 л','98,70','199,90'),('ry','Рис 1 кг','72,30','144,90'),('ma','Макарони','38,60','79,90'),('bo','Борошно 2 кг','56,80','115,90')): tag(n+'0',t,a); tag(n+'1',t,b)
im=Image.new('RGB',(900,640),(250,204,30)); d=ImageDraw.Draw(im); d.rectangle((14,14,885,625),outline=(20,20,20),width=10)
ctr(d,70,'ЦІНА ДІЙСНА,',f(100),(20,20,20),900); ctr(d,205,'ПОКИ ВИ',f(100),(20,20,20),900); ctr(d,345,'НЕ КЛІПНУЛИ',f(96),(190,20,20),900); ctr(d,520,'адміністрація магазину',f(44,0),(20,20,20),900); im.save(O+'/sign.png')
im=Image.new('RGB',(1024,1024),(188,184,176)); d=ImageDraw.Draw(im); random.seed(4)
for i in range(2):
    for j in range(2):
        k=random.randint(-6,6); d.rectangle((i*512+4,j*512+4,i*512+508,j*512+508),fill=(200+k,197+k,189+k))
im.save(O+'/floor.png')
