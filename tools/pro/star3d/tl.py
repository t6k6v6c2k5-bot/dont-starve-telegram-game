import json,os,re
T=[l.strip() for l in open('lines.txt')];W=[]
for i,l in enumerate(T):
    p=f'v/{i:02d}/words_raw.json'
    if os.path.exists(p): W.append(json.load(open(p))['words'])
    else:
        t=.1;w=[]
        for tok in l.split(): d=.12+.062*len(tok);w.append(dict(text=tok.strip('.,!?'),start=t,end=t+d));t+=d+(.55 if tok[-1] in '.!?' else .03)
        W.append(w)
def f(i,s): return next(w['start'] for w in W[i] if s in w['text'].lower())
L=[];ev={}
def put(i,s): L.append(dict(s=round(s,3),e=round(s+W[i][-1]['end'],3))); return s
s0=put(0,.7);ev['c1']=s0+f(0,'и')-.15 if 0 else s0+next(w['start'] for w in W[0] if w['text']=='И')-.15
s1=put(1,L[0]['e']+.75);ev['splash']=s1+f(1,'бульк')+.05;ev['fall']=ev['splash']-1.75;ev['c2']=ev['splash']-.5
s2=put(2,max(L[1]['e']+.5,ev['splash']+1.9));s3=put(3,L[2]['e']+.6)
s4=put(4,L[3]['e']+.75);ev['tip']=s4+[w['start'] for w in W[4]][-1]-.45
s5=put(5,max(L[4]['e']+.7,ev['tip']+2.1));ev['hug']=s5-.1;ev['glow']=s5+f(5,'засияла')-.35
s6=put(6,L[5]['e']+.6);ev['lift']=s6+f(6,'лети')+.15
s7=put(7,ev['lift']+4.35);s8=put(8,L[7]['e']+1.5);ev['plop']=L[8]['e']+.75;dur=ev['plop']+2.3
json.dump(dict(L=L,ev=ev,dur=dur),open('timeline.json','w'));print(L,ev,dur)
