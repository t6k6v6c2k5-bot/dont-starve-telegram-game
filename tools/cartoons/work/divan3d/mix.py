# «Продам диван»: власна шпигунська тема (бас, тремоло-гітара) + Шопен, «Похоронний марш» (1839, суспільне надбання) для виносу дивана
import sys;sys.path.insert(0,'.')
from synth import *
M=Mix(49,33);A='ep01v2/sfx/'
def tone(f,d,g,k=6):t=T(d);return np.sin(2*np.pi*f*t)*np.exp(-t*k)*g
def beep(f=1800,d=.09,g=.12):t=T(d);return np.sin(2*np.pi*f*t)*np.minimum(1,t/.004)*np.clip((d-t)/.01,0,1)*g
def trem(m,d,g=.5):  # гітара з тремоло
    x=M.pluck(m,d,.75);t=T(d)[:len(x)];return np.tanh(x*2.2)*(.62+.38*np.sin(2*np.pi*7*t))*g
# --- тиха кімната: радіо-вальс, годинник
B=.62
for b,(r,mel) in enumerate([(48,[(0,76,1),(1,79,2)]),(43,[(0,77,1),(1,74,2)]),(48,[(0,72,1),(1,76,1),(2,79,1)])]):
    t=b*3*B*.78
    M.m(M.reed(r,B*.7,700,.02),t,.10)
    for q in(1,2):
        for h in(r+16,r+19):M.m(M.reed(h,B*.3,1400,.01),t+q*B*.78,.05)
    for x,m,d in mel:M.m(M.reed(m,d*B*.75,2600,.02,.005),t+x*B*.78,.12,.2)
def tick(g,f):t=T(.05);return np.sin(2*np.pi*f*t)*np.exp(-t*130)*g
for a,b in[(0,5.3),(7.6,9.4),(22.6,24.0),(34.0,41.8)]:
    for k,t in enumerate(np.arange(a+.2,b,.5)):M.put(tick(.24,2100 if k%2 else 1750),t,pan=-.3)
M.put(M.click(.6),1.72);M.put(hi(M.noise(.12),3000)*np.exp(-T(.12)*40)*.4,1.75);M.put(M.whoosh(.35,.10),2.7)
M.put(M.click(.5),4.38);M.put(beep(1320,.12,.16),4.48);M.put(beep(1760,.20,.16),4.6)
# --- тривога
def siren(d,g):t=T(d);f=620+260*np.sign(np.sin(2*np.pi*1.9*t));f=np.convolve(f,np.ones(900)/900,'same');ph=2*np.pi*np.cumsum(f)/SR;return low(np.sign(np.sin(ph)),2600)*g*np.clip((d-t)/.1,0,1)
for k,m in enumerate([72,76,79,84]):M.put(tone(hz(m),.5,.14,7),5.45+k*.11)
for k in range(3):M.put(tone(1319,.35,.10,11),6.1+k*.45)
M.put(tone(1760,.5,.16,9),5.42);M.put(tone(2637,.6,.14,9),5.5)
# --- шпигунська тема: мі-мінор, 116 bpm
q=60/116
RIFF=[40,43,45,46, 45,43,40,38]
def spy(t0,bars,lay):
    for b in range(bars):
        for e in range(8):
            t=t0+(b*4+e*.5)*q;m=RIFF[e]+(0 if b%4<2 else 5 if b%4==2 else -1)
            M.m(M.pluck(m,.35,.25),t,.55);M.m(M.cym(.06,.5),t,.09,-.3)
        for x in(1,3):M.m(M.snare(.4),t0+(b*4+x)*q,.18)
        for x in(0,2.5):M.m(M.kick(.7),t0+(b*4+x)*q,.30)
        if lay>0:
            L=[[(0,64,1.5),(1.5,67,.5),(2,70,1.5),(3.5,69,.5)],[(0,67,1),(1,66,1),(2,64,2)],[(0,69,1.5),(1.5,72,.5),(2,75,1.5),(3.5,74,.5)],[(0,71,1),(1,70,1),(2,71,2)]][b%4]
            for x,m,d in L:M.m(trem(m,d*q+.35,.5),t0+(b*4+x)*q,.30,.2)
        if lay>1 and b%2:
            for m in(64,67,71,75):M.m(M.brass(m,.35),t0+(b*4+3)*q,.10,-.2)
spy(9.45,2,0)
for m in(52,64,67,70,75):M.m(M.brass(m,1.4),10.5,.15)
spy(11.4,1,1);spy(14.6,2,1);spy(19.4,1,0)
for i,m in enumerate([64,67,71,76]):M.m(M.brass(m,.9),21.6,.12)
spy(24.0,2,0)
# дрон
def drone(a,b,gs):  # тихе дзижчання іграшкового квадрокоптера, без низького гулу
    d=b-a;t=T(d);f=760+40*np.sin(2*np.pi*.7*t);ph=2*np.pi*np.cumsum(f)/SR;y=sum(np.sin(ph*k*(1+.004*j))/k for k in(1,2,3,4) for j in(0,1,2))*.3+band(M.noise(d),900,4200)*.25;M.put(hi(y,600)*.42*np.interp(t,*gs),a,fi=.2,fo=.2)
drone(8.0,11.4,([0,1.2,3.4],[.0,.07,.13]));drone(14.6,19.4,([0,2.4,2.5,4.8],[.13,.13,.07,.07]));drone(44.9,49,([0,1.2,4.1],[0,.10,.12]))
def sip():t=T(.4);return band(M.noise(.4),1800,5000)*np.sin(np.pi*t/.4)**2*.14
M.put(sip(),8.55);M.put(M.gasp(.26,.45),10.52)
# двері
for t in(11.62,11.80,11.98):M.put(M.clunk(.8,130),t)
for k in range(9):M.put(tone([880,698][k%2],.3,.0),11.4)
# лазер, лупа
M.put(beep(900,.8,.03),15.1)
for k in range(5):M.put(beep(1500+k*140,.06,.10),15.2+k*.17)
M.put(beep(2600,.2,.14),15.95)
def meow(f=520,d=.55,g=.16):t=T(d);u=t/d;ff=f*(1+.45*np.sin(np.pi*u**.7));ph=2*np.pi*np.cumsum(ff)/SR;return band(sum(np.sin(ph*k)/k for k in range(1,10)),500,2800)*np.sin(np.pi*u)**.6*g
M.put(meow(),16.35);M.put(meow(440,.7,.14),32.0)
# калькулятор
for k in range(4):M.put(M.click(.45),19.5+k*.55);M.put(beep(1200+k*160,.07,.10),19.52+k*.55)
M.put(tone(2093,1.2,.18,4),21.2);M.put(tone(2637,1.2,.18,4),21.28);M.put(M.gasp(.24,.5),22.4)
# монета
M.put(band(M.noise(.5),300,2200)*np.sin(np.pi*T(.5)/.5)*.10,24.75);M.put(tone(4200,.8,.16,7),25.35);M.put(tone(5600,.6,.08,8),25.35)
M.put(tone(3900,.5,.14,9),27.6);M.put(tone(3300,.4,.10,10),27.72);M.put(hi(M.noise(.35),2500)*np.sin(np.pi*T(.35)/.35)*.10,27.55)
for t in(28.95,29.05):M.put(hi(M.noise(.3),1500)*np.sin(np.pi*T(.3)/.3)*.12,t)
# --- винос: Шопен, похоронний марш (сі-бемоль мінор)
h=.62
for k in range(8):
    t=29.15+k*h
    for m in((34,46,53) if k%2==0 else (30,42,54,58)):M.m(M.reed(m,h*.95,900,.03),t,.13)
    M.m(M.kick(.8),t,.35)
for x,m,d in[(0,58,1),(1,58,.75),(1.75,58,.25),(2,58,1),(3,61,.75),(3.75,60,.25),(4,60,.75),(4.75,58,.25),(5,58,.75),(5.75,57,.25),(6,58,2)]:
    M.m(M.brass(m+12,d*h+.1),29.15+x*h,.20,.1);M.m(M.reed(m+12,d*h,2000,.02),29.15+x*h,.12,-.1)
for k in range(9):M.put(M.step(.36),30.2+k*.36,pan=(-.3 if k%2 else .3))
M.put(M.clunk(.4,90),29.75);M.put(M.clunk(.35,150),33.85)
# порожнеча, штора
M.put(low(M.noise(8),400)*.02,33.9)
def curtain(d,g):t=T(d);return (hi(M.noise(d),2200)*.5+band(M.noise(d),300,900)*.5)*np.sin(np.pi*t/d)**.6*g
M.put(curtain(1.3,.16),38.8)
for k in range(12):M.put(M.click(.10),38.85+k*.1)
for i,m in enumerate([60,64,67,72,76]):M.m(M.pluck(m,1.4,.7),39.9+i*.06,.30)
for m in(60,64,67,72):M.m(M.brass(m,1.2),40.2,.13)
for b,(r,mel) in enumerate([(48,[(0,76,1),(1,79,2)]),(43,[(0,77,1),(1,74,2)])]):
    t=41.8+b*3*B*.78
    M.m(M.reed(r,B*.7,700,.02),t,.10)
    for z in(1,2):
        for hh in(r+16,r+19):M.m(M.reed(hh,B*.3,1400,.01),t+z*B*.78,.05)
    for x,m,d in mel:M.m(M.reed(m,d*B*.75,2600,.02,.005),t+x*B*.78,.12,.2)
M.put(M.click(.6),43.37);M.put(hi(M.noise(.12),3000)*np.exp(-T(.12)*40)*.4,43.4)
tapestop(M.mus,44.7,.7);M.mus[int(45.4*SR):]=0
for i,m in enumerate([40,43,45,46]):M.m(M.pluck(m,.5,.25),46.0+i*q*.5,.6)
M.m(trem(52,1.8,.6),46.0+4*q*.5,.5);M.m(M.brass(64,1.4),47.05,.10);M.m(M.brass(70,1.4),47.05,.10);M.m(M.brass(75,1.4),47.05,.10)
M.finish('divan3d/mix.wav',1.2)
