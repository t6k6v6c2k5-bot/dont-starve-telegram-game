import json,re
TL=json.load(open('timeline.json'));T=[l.strip() for l in open('lines.txt')]
disp={3:'«Я самая тусклая, — шепчет она. — Меня никто не замечает.»'}
f=lambda t:f'{int(t//3600)}:{int(t//60)%60:02d}:{t%60:05.2f}'
o='[Script Info]\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: S,Inter,62,&H00FFFFFF,&H00FFFFFF,&H00402010,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,2,90,90,330,1\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n'
for i,l in enumerate(T):
    W=json.load(open(f'v/{i:02d}/words_raw.json'))['words'];toks=disp.get(i,l).split(' ')
    # attach dashes to the previous token so tokens match spoken words
    m=[]
    for t in toks:
        if t=='—':m[-1]+=' —'
        else:m.append(t)
    assert len(m)==len(W),(i,m,[w['text'] for w in W])
    ch=[];cur=[]
    for t,w in zip(m,W):
        cur.append((t,w))
        if re.search(r'([.!?»]|тусклая,|чтобы засиять,)( —)?$',t) or len(' '.join(a for a,_ in cur))>22:ch.append(cur);cur=[]
    if cur:
        if ch and len(cur)==1 and not re.search(r'[.!?»]$',ch[-1][-1][0]):ch[-1]+=cur
        else:ch.append(cur)
    s0=TL['L'][i]['s']
    for j,c in enumerate(ch):
        a=s0+c[0][1]['start'];b=s0+(ch[j+1][0][1]['start'] if j+1<len(ch) else c[-1][1]['end']+.35);b=min(b,s0+c[-1][1]['end']+.5)
        o+=f"Dialogue: 0,{f(a)},{f(b)},S,,0,0,0,,{{\\fad(90,90)}}{' '.join(x for x,_ in c)}\n"
open('s.ass','w').write(o);print(o[-1800:])
