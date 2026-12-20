"""Render the 72 reference plans directly from the game's half-metre grid."""
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
data = subprocess.check_output(['node', '--input-type=module', '-e', """
import {flatPlan,CATALOG} from './city/public/kr/interior.js'
const plans=[]
for(const series of ['khrushchevka','brezhnevka','panel9'])
  for(let rooms=1;rooms<=3;rooms++) for(let seed=1;seed<=8;seed++)
    plans.push(flatPlan(seed,{series,rooms,levels:series==='panel9'?9:5,floor:3,month:12}))
console.log(JSON.stringify([plans,CATALOG]))
"""], cwd=ROOT)
plans, catalog = json.loads(data)

S, W, H, L, T = 16, 466, 284, 247, 194
ink, faint, bg = '#1e3743', '#53717c', '#f2f5f5'
colors = dict(living='#fae6ba', bedroom='#efd8c9', kitchen='#d4e9cf', hall='#eee9de',
              corridor='#eee9de', bath='#c8e3f0', toilet='#c8e3f0', balcony='#d8e8e8', pantry='#d9d6d1')
im = Image.new('RGB', (L+8*W+32, T+9*H+80), bg)
g = ImageDraw.Draw(im)


def label(x, y, text, size=22, color=ink, bold=False, anchor='lm'):
    font = ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf', size)
    g.text((x,y), text, font=font, fill=color, anchor=anchor)


def piece(code, x, y, rot):
    f = catalog[code]
    a, b = (f['h'], f['w']) if rot%2 else (f['w'], f['h'])
    u, v = x+a*S, y+b*S
    if code in ('plant','cactus','ficus','tree','stool','lamp','cat','weights'):
        g.ellipse((x+3,y+3,u-3,v-3), fill=f['color'], outline=ink)
        return
    g.rectangle((x+2,y+2,u-2,v-2), fill=f['color'], outline=ink)
    if code == 'bed':
        for i in [0,1]:
            if rot:
                k = x+6 if rot == 1 else u-16
                g.rounded_rectangle((k,y+5+20*i,k+10,y+22+20*i),2,'#fff7ed')
            else:
                g.rounded_rectangle((x+5+20*i,y+6,x+22+20*i,y+16),2,'#fff7ed')
    if code == 'stove':
        for i in [0,1]:
            for j in [0,1]:
                g.ellipse((x+7+13*i,y+4+j*5,x+10+13*i,y+7+j*5),ink)
    if code in ('sofa','tv','chair','closet','desk','books','unit','fridge'):
        c = '#8fe5fa' if code=='tv' else '#fff9e8'
        if rot:
            k = u-5 if rot==1 else x+5
            g.line((k,y+5,k,v-5),c,2)
        else:
            g.line((x+5,v-5,u-5,v-5),c,2)


def plan(p, X, Y):
    x0, y0 = X+(W-p['w']*S)//2, Y+12+(H-p['h']*S)//2
    for r in p['rooms']:
        x, y = x0+r['x']*S, y0+r['y']*S
        g.rectangle((x,y,x+r['w']*S,y+r['h']*S), fill=colors[r['kind']])
    for code,x,y,rot in p['items']:
        piece(code,x0+x*S,y0+y*S,rot)
    for r in p['rooms']:
        x, y = x0+r['x']*S, y0+r['y']*S
        u, v = x+r['w']*S, y+r['h']*S
        g.line((x,y,u,y,u,v,x,v,x,y),ink,3)
    for x,y,_ in p['windows']:
        x, y = x0+x*S, y0+y*S
        g.line((x+1,y,x+2*S-1,y),'#138cc8',6)
        g.line((x+2,y,x+2*S-2,y),'white',2)
    for i,(x,y,d) in enumerate(p['doors']):
        x, y = x0+(x+(d=='E'))*S, y0+(y+(d=='S'))*S
        if d in 'NS':
            g.line((x+1,y,x+S-1,y),'white',5)
        else:
            g.line((x,y+1,x,y+S-1),'white',5)
        if not i:
            g.polygon([(x+S//2,y+1),(x,y+14),(x+S,y+14)],'#d35423')


g.rectangle((0,0,im.width,103),fill=ink)
label(34,51,'Mini KR   /   Планировки квартир',40,'white',True)
label(im.width-37,52,'72 квартиры     •     3 серии     •     8 сидов     /     1 клетка = 0,5 м',27,'#c0dadb',anchor='rm')
for i in range(8):
    label(L+(i+.5)*W,151,f'Сид {i+1:02}',24,faint,True,'mm')
for j, (title, subtitle) in enumerate([('Хрущёвка','Смежные'), ('Брежневка','1-464  /  87'), ('Панельная','1-КГ')]):
    for k in range(3):
        y = T+(j*3+k)*H
        g.rectangle((24,y,im.width-32,y+H-6),'white' if k%2==0 else '#e6edef')
        g.rectangle((24,y,33,y+H-6),['#bd7058','#388b84','#487cb5'][j])
        label(52,y+H//2-39,title,25,ink,True)
        label(52,y+H//2,subtitle if k or j else 'Совмещ. с/у',20,faint)
        label(52,y+H//2+43,['1 комната','2 комнаты','3 комнаты'][k],21,ink,True)
        for i in range(8):
            p = plans[(j*3+k)*8+i]
            x = L+i*W
            g.line((x,y+15,x,y+H-21),'#cedbdc',2)
            kitchen = next(r for r in p['rooms'] if r['kind']=='kitchen')
            area = sum(r['w']*r['h'] for r in p['rooms'] if r['kind']!='balcony')/4
            label(x+18,y+21,f"{area:g} м²    /    кухня {kitchen['w']*kitchen['h']/4:g} м²".replace('.',','),17,faint)
            plan(p,x,y)
y = im.height-42
for i,(kind,name) in enumerate(zip(['living','bedroom','kitchen','hall','bath','pantry','balcony'],
                                    ['Гостиная','Спальня','Кухня','Прихожая и коридор','Санузел','Кладовая','Балкон или лоджия'])):
    x = 38+i*372
    g.rectangle((x,y-12,x+35,y+12),colors[kind],ink)
    label(x+48,y,name)
label(2680,y,'▲  Вход',23,'#d35423',True)
label(2900,y,'━  Окно',23,'#138cc8',True)
label(3115,y,'Площадь без балкона и лоджии',21,faint)
g.line((3640,y,3640+S*10,y),ink,4)
for i in range(6):
    g.line((3640+i*2*S,y-8,3640+i*2*S,y+8),ink,3)
label(3820,y,'5 м',22,ink,True)
im.save(ROOT/'.ai/handoff/design-flats.png')
