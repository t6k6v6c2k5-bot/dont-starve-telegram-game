# «Олів'є»: власна «пограбувальна» тема (контрабас, клацання пальців, мідь) + вступ «Так казав Заратустра» Р. Штрауса (1896, суспільне надбання)
import sys;sys.path.insert(0,'.')
from synth import *
M=Mix(48,21);B=.5
def ding(m,d=1.6,g=.3):t=T(d);f=hz(m);return sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(2.2+k))*a for k,a in[(1,1),(2.76,.5),(5.4,.25)])*g
def beep(f=1800,d=.09,g=.12):t=T(d);return np.sin(2*np.pi*f*t)*np.minimum(1,t/.004)*np.clip((d-t)/.01,0,1)*g
def servo(d,g=.1,a=180,b=260):t=T(d);f=np.linspace(a,b,len(t));ph=2*np.pi*np.cumsum(f)/SR;return (np.sin(ph)+.4*np.sign(np.sin(ph*2)))*np.sin(np.pi*t/d)**.4*g
# --- тема: ля-мінор, 120 bpm
W=[45,48,52,51, 50,48,47,44, 45,52,57,56, 53,52,47,44]
def heist(t0,bars,lay,k0=0):
    for b in range(bars):
        for q in range(4):
            t=t0+(b*4+q)*B;m=W[((b+k0)%4)*4+q];M.m(M.pluck(m-12,.6,.22),t,.62);M.m(M.pluck(m,.4,.3),t,.16)
            if q in(1,3):M.m(M.clap(.55),t,.34,.25)
            M.m(M.cym(.09,.5),t+B*.66,.12,-.2);M.m(M.cym(.07,.5),t,.08,-.2)
            if lay>1 and q in(0,2):M.m(M.kick(.7),t,.32)
        if lay>0:
            r=[(57,60,64),(56,59,62),(57,60,64),(56,59,65)][(b+k0)%4]
            for h in r:M.m(M.brass(h+(12 if lay>1 else 0),.18),t0+(b*4+1.66)*B,.10,.1);M.m(M.brass(h+(12 if lay>1 else 0),.42),t0+(b*4+3.0)*B,.12,.1)
        if lay>1:
            for x,m,d in[(0,69,.6),(.66,72,.3),(1,71,.9),(2,68,.3),(2.33,69,.3),(2.66,71,.3)] if b%2==0 else[(0,76,1.2),(1.33,75,.6),(2,74,.6),(2.66,71,1.1)]:M.m(M.reed(m,d*B+.05,2200,.015),t0+(b*4+x)*B,.17,-.2)
heist(0,2,0);heist(4,2,1,2);heist(8.4,2,1);heist(13,2,0,2)
heist(27.4,2,2)
for i,m in enumerate([57,60,64,69]):M.m(M.brass(m,.7),31.5+i*.0,.13)
# пауза на напругу: тремоло
for a,b,m in[(17.4,18.6,68),(20.0,23.4,57)]:
    d=b-a;t=T(d);x=sum(M.reed(m+k,d,1800,.2) for k in(0,3,7))*(.6+.4*np.sin(2*np.pi*11*t))*np.linspace(.2,1,len(t));M.m(x,a,.13)
for i,m in enumerate([69,72,76,81]):M.m(ding(m,1.2,.25),22.6+i*.09)
M.m(ding(84,1.6,.25),16.18)
# --- магазин
M.put(low(M.noise(32),260)*.05,0)
for t in np.arange(.4,18.5,1.5):M.put(beep(2100,.05,.035),t,pan=.5)
L=mz=[(3.2+i*.49) for i in range(6)]
for i,t in enumerate(L):M.put(M.step(.30),t);M.put(M.step(.22),t+.07,pan=.4);M.put(M.step(.18),t+.21,pan=-.4)
M.put(M.gasp(.22,.5),5.8);M.put(M.gasp(.13,.6),11.1);M.put(M.whoosh(.5,.16),11.85)
def saw(d,g):t=T(d);return band(M.noise(d),1400,5200)*np.sin(np.pi*t/d)*g
for k in range(7):M.put(saw(.26,.16),13.05+k*.349)
M.put(M.click(.5),15.95);M.put(beep(1500,.1,.16),16.16);M.put(beep(2000,.14,.16),16.28);M.put(M.gasp(.18,.5),17.0)
for i in(0,1):M.put(M.click(.4),19.32+i*.01,pan=.5-i);
M.put(beep(1200,.12,.2),19.45);M.put(beep(1600,.22,.2),19.6)
def down(d,a,b,g):t=T(d);f=a*(b/a)**(t/d);return np.sin(2*np.pi*np.cumsum(f)/SR)*(1-t/d)*g
M.put(down(.5,900,60,.2),19.6);M.put(servo(1.2,.10),19.95);M.put(M.clunk(.3,120),21.1);M.put(M.click(.3),21.75)
# чек
def printer(d,g):t=T(d);return band(M.noise(d),1200,6000)*(.4+.6*(np.sin(2*np.pi*26*t)>0))*g
M.put(printer(3.75,.13),23.7);M.put(beep(1900,.09,.2),25.3);M.put(beep(2500,.16,.2),25.42);M.put(M.gasp(.2,.6),26.3)
for i in range(9):M.put(M.step(.42),27.7+i*.50);M.put(M.step(.30),27.95+i*.5,pan=.4)
# --- дім: тиша, годинник
M.put(low(M.noise(16),500)*.02,32.2)
for k,t in enumerate(np.arange(32.3,37.4,.5)):M.put(np.sin(2*np.pi*(2100 if k%2 else 1750)*T(.05))*np.exp(-T(.05)*130)*.30,t,pan=.4)
for i in range(4):M.put(ding(62,2.2,.26),34.4+i*.75,pan=.4)
for k in range(10):M.put(M.click(.16+.02*(k%3)),34.6+k*.26);M.put(saw(.13,.10),34.62+k*.26)
# бубонці замість салюту (жодних звуків, схожих на вибухи)
def jing(t0,g):
    for f in(3100,3720,4480,5230):t=T(.32);M.put(np.sin(2*np.pi*f*t)*np.exp(-t*15)*(.6+.4*np.sin(2*np.pi*38*t))*g*.25,t0,pan=.2)
for k in range(9):jing(44.9+k*.32,.30 if k%2==0 else .17)
# Заратустра: до — соль — до … ми → мі-бемоль
def tutti(ms,t,d,g):
    for m in ms:M.m(M.reed(m,d,3600,.05,.003),t,g);M.m(M.brass(m,min(d,1.4)),t,g*1.3,.15);
M.m(low(M.noise(5.4),70)*np.minimum(1,T(5.4)/1.5)*1.2,37.3,.5);M.m(np.sin(2*np.pi*hz(24)*T(5))*np.minimum(1,T(5)),37.3,.18)
tutti([60],37.45,.85,.17);tutti([67],38.25,.85,.19);tutti([60,72],39.05,1.15,.20)
tutti([60,64,67,72,76],40.2,.42,.13);tutti([60,63,67,72,75],40.62,1.75,.15);M.m(M.cym(1.4,.5),40.2,.5)
for i in range(8):M.m(M.kick(1.1),41.05+i*.19,.42-.0*i);
M.put(np.sin(2*np.pi*hz(43)*T(.1)),0,0)
# сумний тромбон
def trom(m0,m1,d,g):t=T(d);f=np.linspace(m0,m1,len(t));ph=2*np.pi*np.cumsum(hz(f)*(1+.012*np.sin(2*np.pi*5.5*t)*np.clip(t/.3,0,1)))/SR;return low(sum(np.sin(ph*k)/k for k in range(1,9)),1500)*np.minimum(1,t/.03)*np.clip((d-t)/.08,0,1)*g
M.m(trom(58,57.6,.36,.2),42.75);M.m(trom(57,56.6,.36,.2),43.15);M.m(trom(56,55.6,.36,.2),43.55);M.m(trom(55,53.6,1.2,.22),43.95)
M.put(M.click(.35),45.1);M.put(M.click(.25),46.2);M.put(M.gasp(.12,.7),44.9)
for i,(m,d) in enumerate([(69,.25),(72,.25),(76,.25),(81,.9)]):M.m(M.pluck(m,d+.4,.6),46.35+i*.16,.24)
M.finish('olivie3d/mix.wav',1.2)
