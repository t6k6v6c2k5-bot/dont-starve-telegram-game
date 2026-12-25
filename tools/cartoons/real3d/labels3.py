# Таблички «Ліфта», «Не подорожчало», «Ялинки», «Безкоштовно»: python labels3.py <тека>
from PIL import Image,ImageDraw,ImageFont
import sys,random,math
O=sys.argv[1]; f=lambda s,b=1,k='Sans':ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVu%s%s.ttf'%(k,'-Bold' if b else ''),s)
fc=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',s)
def fit(d,t,s,w,b=1):
    while d.textlength(t,font=f(s,b))>w: s-=2
    return f(s,b)
def sign(n,W,H,bg,rows,br=None,al=None):
    im=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(im)
    if br: d.rectangle((10,10,W-11,H-11),outline=br,width=8)
    for y,s,t,c in rows: q=fit(d,t,s,W-70); d.text(((W-d.textlength(t,font=q))/2,y),t,font=q,fill=c)
    im.save(f'{O}/{n}.png'); return im
K=(20,20,20)
sign('l_not',900,640,(250,248,240),[(50,150,'ШАНОВНІ!',(150,8,8)),(230,150,'ЛІФТ ПРАЦЮЄ.',K),(420,150,'ІНОДІ.',K)],K)
for i in '34': sign('l_'+i,300,300,(8,8,10),[(10,250,i,(255,60,20))])
sign('l_no',300,300,(8,8,10),[])
for i,t in enumerate(['1','2','3','4','5','6','7','8','9','◄►','►◄','SOS']): sign('b_%d'%i,200,200,(205,206,208),[(50,90,t,(20,20,24))] if len(t)!=2 else [])
for n,q in((9,1),(10,-1)):
    im=Image.open(f'{O}/b_{n}.png'); d=ImageDraw.Draw(im)
    for s in(-1,1): x=100+s*(62 if q>0 else 22); d.polygon([(x,100),(x-s*q*40,66),(x-s*q*40,134)],fill=(20,20,24))
    d.line((100,58,100,142),fill=(20,20,24),width=8); im.save(f'{O}/b_{n}.png')
# --- квитанція
BW,BH=1000,6250
def bill():
    W,H=BW,BH; im=Image.new('RGB',(W,H),(249,247,240)); d=ImageDraw.Draw(im)
    d.rectangle((0,0,W,150),fill=(28,84,160)); d.text((50,18),'КВИТАНЦІЯ',font=fit(d,'КВИТАНЦІЯ',110,900),fill=(255,255,255))
    def row(y,a,b,cb=(20,130,50)):
        d.text((50,y),a,font=fit(d,a,104,900),fill=K); d.text((50,y+122),b,font=fit(d,b,92,900),fill=cb); d.line((40,y+262,960,y+262),fill=(150,150,150),width=4)
    row(200,'Електроенергія','НЕ ПОДОРОЖЧАЛА'); row(500,'Газ','НЕ ПОДОРОЖЧАВ'); y=860
    R=[('Доставка газу','312,40'),('Абонплата','58,00'),('Вода холодна','286,15'),('Вода крижана','286,15'),('Вивіз сміття','96,70'),('Завіз сміття','96,70'),('Ліфт','154,00'),('Очікування ліфта','77,00'),('Домофон','35,00'),('Мовчання домофона','35,00'),('Папір','38,00'),('Довжина паперу','119,00'),('Зітхання','9,00'),('Повторне зітхання','18,00'),('Округлення','99,99'),('Округлення ще раз','100,00'),('Інше','213,00'),('Зовсім інше','213,00'),('Прокат шарфа','75,00'),('Дякуємо за увагу','50,00')]
    for a,b in R:
        q=fc(60); qb=f(74); d.text((40,y+150),a,font=q,fill=K,anchor='ls'); d.text((960,y+150),b,font=qb,fill=K,anchor='rs'); d.line((40,y+205,960,y+205),fill=(200,198,190),width=3); y+=234
    d.rectangle((25,5610,975,6215),fill=(255,226,60),outline=(190,24,24),width=14)
    for yy,t,c in((5650,'ДОСТАВКА',K),(5790,'ГАРНИХ НОВИН',K),(5960,'640,00 ₴',(190,24,24))): q=fit(d,t,180 if '₴' in t else 122,880); d.text(((W-d.textlength(t,font=q))/2,yy),t,font=q,fill=c)
    im.save(O+'/bill.png'); print('rows end',y)
bill()
im=sign('env',900,450,(236,226,200),[(60,90,'РАХУНОК',(28,84,160)),(200,60,'за комунальні послуги',K)],(28,84,160))
im=Image.new('RGB',(BW,BH),(243,241,233)); d=ImageDraw.Draw(im); d.rectangle((0,0,BW,620),fill=(28,84,160))
for y,t,s in((90,'КВИТАНЦІЯ',150),(330,'за комунальні послуги',72),(700,'НЕ ХВИЛЮЙТЕСЬ',104),(850,'(розгорніть обережно)',62)): q=fit(d,t,s,900); d.text(((BW-d.textlength(t,font=q))/2,y),t,font=q,fill=(255,255,255) if y<600 else (40,60,110))
im.transpose(Image.FLIP_LEFT_RIGHT).save(O+'/bill_b.png')
# --- ялинка
for n,a,b in(('t1','СМЕРЕКА','4800 ₴'),('t2','СОСНА','800 ₴'),('t3','СОСОНКА','345 ₴'),('t4','ГІЛКА','120 ₴')): sign(n,700,460,(252,240,180) if n!='t4' else (255,220,60),[(40,90,a,K),(170,210,b,(190,24,24))],K)
sign('bazar',1600,300,(18,92,48),[(50,170,'ЯЛИНКИ • СОСНИ',(255,255,255))],(255,214,90))
# --- тролейбус
sign('free',1200,420,(20,96,190),[(40,150,'ПРОЇЗД',(255,255,255)),(210,150,'БЕЗКОШТОВНИЙ',(255,220,60))],(255,255,255))
sign('warm',900,520,(250,248,240),[(50,110,'У САЛОНІ',K),(180,190,'+22 °C',(190,24,24)),(400,64,'зупинка на вимогу душі',(90,90,90))],K)
sign('valid',500,700,(30,60,120),[(50,190,'0 ₴',(120,255,120)),(330,80,'ПРИКЛАДІТЬ',(255,255,255)),(440,80,'КАРТКУ',(255,255,255))],(255,255,255))
sign('s_shoes',900,640,(250,248,240),[(50,130,'ВЗУТТЯ',K),(210,130,'ЗНІМАЄМО',K),(380,130,'БІЛЯ ДВЕРЕЙ',K),(545,58,'правління ОСББ «Салон»',(90,90,90))],K)
for n_,t_ in(('kinc','КІНЦЕВА'),('kolo','НА ДРУГЕ КОЛО')):
    im=Image.new('RGB',(1200,240),(10,8,6)); d=ImageDraw.Draw(im); q=fit(d,t_,190,1120); d.text((600,122),t_,font=q,fill=(255,140,20),anchor='mm')
    for x in range(0,1200,8): d.line((x,0,x,240),fill=(10,8,6),width=2)
    for y in range(0,240,8): d.line((0,y,1200,y),fill=(10,8,6),width=2)
    im.save(O+'/%s.png'%n_)
sign('zup',500,700,(20,80,170),[(60,300,'А',(255,255,255)),(470,90,'ЗУПИНКА',(255,220,60))],(255,255,255))
W_,H_=900,1300; im=Image.new('RGB',(W_,H_),(110,14,18)); d=ImageDraw.Draw(im)      # килим
for k,(m,c) in enumerate(((20,(212,176,110)),(38,(30,26,60)),(90,(212,176,110)),(104,(110,14,18)),(150,(30,26,60)),(164,(150,26,28)))): d.rectangle((m,m,W_-m,H_-m),fill=c)
for i in range(11):
    for x,y in((64,110+i*108),(W_-64,110+i*108)): d.polygon([(x,y-34),(x+20,y),(x,y+34),(x-20,y)],fill=(212,176,110))
for i in range(7):
    for x,y in((110+i*113,64),(110+i*113,H_-64)): d.polygon([(x-34,y),(x,y-20),(x+34,y),(x,y+20)],fill=(212,176,110))
for cy in(W_//2-30,H_-W_//2+30):
    for r,c in((230,(30,26,60)),(200,(212,176,110)),(178,(110,14,18)),(130,(212,176,110)),(112,(30,26,60)),(60,(212,176,110)),(38,(150,26,28))): d.polygon([(W_/2+r*(1 if i%2 else .72)*math.cos(i*math.pi/8),cy+r*(1 if i%2 else .72)*math.sin(i*math.pi/8)) for i in range(16)],fill=c)
im.save(O+'/kylym.png')
sign('tel',540,1100,(12,14,22),[(120,70,'02:41',(255,255,255)),(330,64,'КОМЕНДАНТСЬКА',(255,255,255)),(410,64,'ГОДИНА',(255,255,255)),(560,150,'00:00',(255,90,70)),(720,150,'05:00',(120,255,140)),(960,44,'Залишайтеся вдома',(150,155,170))])
im=Image.new('RGB',(800,800),(246,243,232)); d=ImageDraw.Draw(im)
for i in range(60):
    a=i*math.pi/30; r=335 if i%5 else 305; d.line((400+355*math.sin(a),400-355*math.cos(a),400+r*math.sin(a),400-r*math.cos(a)),fill=(30,24,20),width=5 if i%5 else 14)
for h in range(1,13): a=h*math.pi/6; d.text((400+246*math.sin(a),400-246*math.cos(a)),str(h),font=f(84),fill=(30,24,20),anchor='mm')
im.save(O+'/clock.png')
# --- комісія
def shtamp(n,t='ПРИДАТНИЙ',c=(196,24,30),W=900,H=300,a=0):
    im=Image.new('RGBA',(W,H),c+(0,)); d=ImageDraw.Draw(im); d.rounded_rectangle((12,12,W-13,H-13),30,outline=c+(235,),width=16); q=fit(d,t,170,W-90); d.text((W/2,H/2),t,font=q,fill=c+(235,),anchor='mm'); random.seed(3)
    px=im.load()
    for _ in range(5200):
        x,y=random.randrange(W),random.randrange(H); r=random.choice((1,1,2,3))
        for i in range(-r,r):
            for j in range(-r,r):
                if 0<=x+i<W and 0<=y+j<H: p=px[x+i,y+j]; px[x+i,y+j]=p[:3]+(int(p[3]*.45),)
    if a: im=im.rotate(a,resample=Image.BICUBIC,expand=True)
    if n: im.save(O+'/%s.png'%n)
    return im
shtamp('stmp')
for k in range(4):
    im=Image.new('RGB',(1000,1414),(248,246,240)); d=ImageDraw.Draw(im); d.text((500,120),'ОБХІДНИЙ ЛИСТ',font=fit(d,'ОБХІДНИЙ ЛИСТ',104,900),fill=K,anchor='mm'); d.line((60,210,940,210),fill=K,width=6)
    for i,t in enumerate(('ОКУЛІСТ','ХІРУРГ','ТЕРАПЕВТ')):
        y=270+i*360; d.rectangle((60,y,940,y+320),outline=(120,120,120),width=4); d.text((90,y+18),t,font=f(66),fill=(60,60,64))
        if i<k: q=shtamp(None,W=760,H=210,a=(4,-5,6)[i]); im.paste(q,(120,y+88),q)
    im.save(O+'/obh%d.png'%k)
for i,t in enumerate(('ОКУЛІСТ','ХІРУРГ','ТЕРАПЕВТ')): sign('lk%d'%i,900,240,(20,84,120),[(50,130,t,(255,255,255))],(255,255,255))
im=Image.new('RGB',(700,1000),(250,250,246)); d=ImageDraw.Draw(im); y=60
for r,s in(('Ш Б',150),('М Н К',120),('Ы М Б Ш'.replace('Ы','И'),92),('Б И Н К М',70),('И Н Ш М К',52),('Н Ш И И К Б',38),('Ш И Н Б К И',28)): d.text((350,y+s/2),r,font=f(s),fill=K,anchor='mm'); y+=int(s*1.25)+22
im.save(O+'/okul.png')
# --- блокпост
im=Image.new('RGB',(1000,630),(214,228,240)); d=ImageDraw.Draw(im); d.rectangle((0,0,1000,110),fill=(28,84,160)); d.text((500,56),'ПОСВІДЧЕННЯ',font=f(72),fill=(255,255,255),anchor='mm'); d.rectangle((40,150,330,540),fill=(240,240,236),outline=(80,90,110),width=5); d.ellipse((115,205,255,365),fill=(236,196,170)); d.polygon([(100,262),(185,150),(275,262)],fill=(190,24,30)); d.rectangle((95,250,275,282),fill=(250,250,250)); d.ellipse((95,300,275,500),fill=(248,248,248)); d.ellipse((150,290,168,308),fill=(40,60,90)); d.ellipse((205,290,223,308),fill=(40,60,90)); d.rectangle((60,480,310,535),fill=(190,24,30))
for y,a,b_,s in((165,'Ім’я','МИКОЛАЙ',84),(305,'Рік народження','270',120),(470,'Професія','водій саней',58)): d.text((370,y),a,font=f(34,0),fill=(90,100,120)); d.text((370,y+36),b_,font=f(s),fill=(20,24,34))
im.save(O+'/pos.png')
im=Image.new('RGBA',(900,260),(0,0,0,0)); d=ImageDraw.Draw(im); d.text((450,130),'ПОЛІЦІЯ',font=fit(d,'ПОЛІЦІЯ',190,860),fill=(14,18,34,255),anchor='mm'); im.save(O+'/polis.png')
im=Image.new('RGBA',(900,260),(235,238,244,0)); d=ImageDraw.Draw(im); d.text((450,130),'ПОЛІЦІЯ',font=fit(d,'ПОЛІЦІЯ',190,860),fill=(235,238,244,255),anchor='mm'); im.save(O+'/polisw.png')
sign('stop',600,600,(190,20,24),[(180,210,'СТОП',(255,255,255))],(255,255,255))
sign('kpp',1200,300,(24,30,44),[(70,150,'ПЕРЕВІРКА ДОКУМЕНТІВ',(255,255,255))],(255,214,90))
# --- штраф
for n_,a_,b_ in (('sht1','не працює 1 фара','340 ₴'),('sht2','не працюють 2 фари','680 ₴')):
    im=Image.new('RGB',(800,1100),(250,247,236)); d=ImageDraw.Draw(im); d.rectangle((0,0,800,210),fill=(24,34,70)); d.text((400,106),'ШТРАФ',font=f(150),fill=(255,255,255),anchor='mm')
    for y in range(300,1080,110): d.line((50,y,750,y),fill=(176,190,214),width=3)
    q=fit(d,a_,96,700); d.text((400,400),a_,font=q,fill=(24,40,150),anchor='mm'); q=f(230); d.text((400,660),b_,font=q,fill=(24,40,150),anchor='mm'); d.text((60,1010),'Підпис',font=f(46,0),fill=(90,90,100),anchor='ls')
    for i in range(60): x=330+i*5; d.line((x,990+34*math.sin(i*.55)*(1-i/75),x+5,990+34*math.sin((i+1)*.55)*(1-i/75)),fill=(24,40,150),width=7)
    im.save(O+'/%s.png'%n_)
sign('nomer',1040,220,(248,248,246),[],K)
im=Image.open(O+'/nomer.png'); d=ImageDraw.Draw(im); d.rectangle((8,8,90,110),fill=(28,90,190)); d.rectangle((8,110,90,211),fill=(255,214,50)); d.text((565,110),'АА 2027 НТ',font=f(134),fill=K,anchor='mm'); im.save(O+'/nomer.png')
