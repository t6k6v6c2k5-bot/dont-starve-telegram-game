# Папери й таблички «Довідки»: python labels2.py <тека>
from PIL import Image,ImageDraw,ImageFont
import sys,os,random,math
O=sys.argv[1]; os.makedirs(O,exist_ok=True); f=lambda s,b=1,k='Sans':ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVu%s%s.ttf'%(k,'-Bold' if b else ''),s)
def ctr(d,W,y,t,ft,c): d.text(((W-d.textlength(t,font=ft))/2,y),t,font=ft,fill=c)
def stamp(im,x,y,r,t1,t2,c=(40,60,170),a=-14,r2=None):
    r=r2 or r
    L=Image.new('RGBA',(r*2+20,)*2,(0,0,0,0)); d=ImageDraw.Draw(L); m=r+10
    for q,w in((0,7),(16,3)): d.ellipse((10+q,10+q,2*r+10-q,2*r+10-q),outline=c+(225,),width=w)
    for i,t in enumerate((t1,t2)):
        s=int(r*.42)
        while d.textlength(t,font=f(s))>r*1.55: s-=1
        d.text((m-d.textlength(t,font=f(s))/2,m-r*.42+i*r*.46),t,font=f(s),fill=c+(225,))
    L=L.rotate(a,resample=Image.BICUBIC); im.paste(L,(x-m,y-m),L)
def doc(n,head,lines,st=None,small=None):
    im=Image.new('RGB',(1000,1414),(248,246,240)); d=ImageDraw.Draw(im); s=120
    while d.textlength(head,font=f(s))>880: s-=2
    ctr(d,1000,110,head,f(s),(20,20,22)); d.line((60,270,940,270),fill=(20,20,22),width=5); y=330
    for t in lines:
        s=128
        while d.textlength(t,font=f(s))>900: s-=2
        ctr(d,1000,y,t,f(s),(25,25,28)); y+=int(s*1.4)
    random.seed(n)
    if small: ctr(d,1000,1290,small,f(44,0),(60,60,60))
    d.line((90,1230,430,1230),fill=(60,60,60),width=3); d.line([(110+i*7,1205+22*math.sin(i*.9)*random.random()) for i in range(38)],fill=(30,40,140),width=5)
    if st: stamp(im,720,1080,170,*st)
    im.save(f'{O}/{n}.png')
doc('z1','ЗАЯВА',['Прошу видати','довідку'])
doc('z2','ДОВІДКА',['про те, що','потрібна','довідка'],('ДОВІДКА','№ 1'))
doc('z3','ДОВІДКА',['перерву','скасовано'],('СКАСОВАНО','назавжди',(24,40,150),-14,225))
doc('z4','ДОВІДКА',['видана.','Дійсна до:'],('ВИДАНО','нарешті'))
doc('z4b','ДОВІДКА',['видана.','Дійсна до:'])
for q in('z4b','z4'):
    im=Image.open(O+'/%s.png'%q); d=ImageDraw.Draw(im); d.line((250,850,750,850),fill=(60,60,60),width=4); im.save(O+'/%s.png'%(q if q=='z4b' else 'z4s'))
im=Image.open(O+'/z4.png'); d=ImageDraw.Draw(im); ctr(d,1000,680,'ВЧОРА',f(200),(190,24,24)); im.save(O+'/z4.png')
doc('zz','ДОВІДКА',['про довідку'],('ДОВІДКА','№ 47'))
def sign(n,W,H,bg,fg,rows,br=None):
    im=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(im); d.rectangle((12,12,W-13,H-13),outline=br or fg,width=9)
    for y,s,t,c in rows:
        while d.textlength(t,font=f(s))>W-70: s-=2
        ctr(d,W,y,t,f(s),c or fg)
    im.save(f'{O}/{n}.png')
sign('s_win',900,300,(28,62,120),(255,255,255),[(40,120,'ВІКНО № 1',None),(185,64,'видача довідок',(255,214,90))])
sign('s_need',900,1000,(252,250,244),(20,20,20),[(80,90,'ДЛЯ ОТРИМАННЯ',None),(220,150,'ДОВІДКИ',None),(440,90,'ПОТРІБНА',None),(580,190,'ДОВІДКА',(190,24,24)),(860,46,'Адміністрація',None)])
sign('s_lunch',900,520,(250,204,30),(20,20,20),[(60,170,'ПЕРЕРВА',(170,20,20)),(290,120,'13:00 – 14:00',None)])
im=Image.new('RGB',(800,800),(246,246,242)); d=ImageDraw.Draw(im)
for i in range(60):
    a=i*math.pi/30; r=330 if i%5 else 300; d.line((400+350*math.sin(a),400-350*math.cos(a),400+r*math.sin(a),400-r*math.cos(a)),fill=(25,25,25),width=4 if i%5 else 11)
for h in range(1,13): a=h*math.pi/6; t=str(h); q=f(76); d.text((400+245*math.sin(a)-d.textlength(t,font=q)/2,400-245*math.cos(a)-44),t,font=q,fill=(25,25,25))
im.save(O+'/clock.png')
