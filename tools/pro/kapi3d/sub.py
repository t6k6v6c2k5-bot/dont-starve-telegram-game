import json,sys
d=sys.argv[1];sys.path.insert(0,d)
from tl import D
W=getattr(__import__('tl'),'WHO','')
col=lambda i:'{\\c&HA8F0B8&}' if W[i:i+1]=='G' else ''
L=[l.strip() for l in open(d+'/lines.txt') if l.strip()];f=lambda t:f'0:{int(t//60):02d}:{t%60:05.2f}'
Y=1395
SY=getattr(__import__('tl'),'SUBY',lambda i:Y)
o='[Script Info]\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: S,Inter,74,&H00FFFFFF,&H00FFFFFF,&H00201410,&H60000000,-1,0,0,0,100,100,0,0,1,7,3,5,90,90,0,1\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n'
E=json.load(open(d+'/ends.json'));assert len(E)==len(L),(len(E),len(L))
for i,(k,s,e) in enumerate(E):
    nx=E[i+1][1] if i+1<len(E) else D;o+=f"Dialogue: 0,{f(s-.03)},{f(min(e+.4,nx-.04))},S,,0,0,0,,{{\\pos(540,{SY(i)})\\fad(80,80)}}{col(i)}{L[i]}\n"
open(d+'/s.ass','w').write(o)
