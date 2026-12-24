import json,re
from tl import V
L=[l.strip() for l in open('lines.txt')];S=[re.findall(r'[^.!?]+[.!?]+',l) for l in L]
f=lambda t:f'0:{int(t//60):02d}:{t%60:05.2f}'
o='[Script Info]\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: S,Inter,74,&H00FFFFFF,&H00FFFFFF,&H64101010,&H90000000,-1,0,0,0,100,100,0,0,1,4,2,5,90,90,0,1\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n'
E=[tuple(e) for e in json.load(open('ends.json'))]
for i,(k,s,e) in enumerate(E):
    a,b=map(int,k.split('_'));nx=E[i+1][1] if i+1<len(E) else 47.4;y=1600 if a==5 else 1400
    o+=f"Dialogue: 0,{f(s-.03)},{f(min(e+.35,nx-.04))},S,,0,0,0,,{{\\pos(540,{y})\\fad(80,80)}}{S[a][b].strip()}\n"
open('s.ass','w').write(o);print(o[-1900:])
