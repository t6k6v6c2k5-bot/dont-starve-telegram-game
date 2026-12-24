from PIL import Image,ImageDraw,ImageFont
import sys
im=Image.new('RGB',(900,1260),(247,244,236)); d=ImageDraw.Draw(im); f=lambda s,b=1:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
d.rectangle((0,0,900,150),fill=(36,84,140)); d.text((40,45),'РАХУНОК',font=f(64),fill='white')
y=200
for a,b in(('Електроенергія','864,00'),('Опалення','2 317,40'),('Вода','486,15'),('Газ','795,90'),('Прибирання','212,00'),('Ліфт','148,00')):
    d.text((40,y),a,font=f(38,0),fill=(30,30,30)); d.text((620,y),b,font=f(38,0),fill=(30,30,30)); y+=78; d.line((40,y-14,860,y-14),fill=(170,170,170),width=2)
d.text((40,y+40),'ДО СПЛАТИ:',font=f(48),fill=(170,20,20)); d.text((330,y+110),'4 823,45 ₴',font=f(80),fill=(170,20,20))
for i in range(60):
    import random; random.seed(i); w=random.choice((3,6,9)); d.rectangle((60+i*13,1080,60+i*13+w,1200),fill=(20,20,20))
im.save(sys.argv[1])
