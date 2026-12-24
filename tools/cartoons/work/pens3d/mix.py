# «Пенсія»: власний фанк (бас, гітара, духові, клеп). Після кожної каси зникає інструмент — до самотнього баса.
import sys;sys.path.insert(0,'.')
from synth import *
M=Mix(48,55);q=60/104;s=q/4
def tone(f,d,g,k=6):t=T(d);return np.sin(2*np.pi*f*t)*np.exp(-t*k)*g
def beep(f=1800,d=.09,g=.12):t=T(d);return np.sin(2*np.pi*f*t)*np.minimum(1,t/.004)*np.clip((d-t)/.01,0,1)*g
def slap(m,d=.3,g=.6):
    x=M.pluck(m,d,.8);return np.tanh(x*2.4)*g
def wah(ms,d,g):
    t=T(d);x=sum(M.pluck(m,d,.9) for m in ms);return (band(x,700,2600)*1.4+x*.2)*np.exp(-t*14)*g
BASS=[(0,40,2),(3,40,1),(4,43,1),(6,45,2),(8,40,2),(11,47,1),(12,45,1),(14,43,2)]
def funk(t0,bars,lay):  # lay: 0 бас, 1 +клеп, 2 +барабани, 3 +гітара, 4 +духові
    for b in range(bars):
        T0=t0+b*4*q;tr=[0,0,5,0][b%4]
        for x,m,d in BASS:M.m(slap(m+tr,d*s+.12,.62),T0+x*s,.50)
        if lay>=1:
            for x in(4,12):M.m(M.clap(.7),T0+x*s,.42,.1)
        if lay>=2:
            for x in(0,6,8,10):M.m(M.kick(.9),T0+x*s,.40)
            for x in range(0,16,2):M.m(M.cym(.05 if x%4 else .10,.5),T0+x*s,.12,-.25)
            for x in(4,12):M.m(M.snare(.4),T0+x*s,.22)
        if lay>=3:
            for x in(2,3,5,7,10,11,13,15):M.m(wah([64+tr,67+tr,71+tr,74+tr],.14,.35),T0+x*s,.34,.35)
        if lay>=4:
            for x,ms,d in([(0,(64,67,71,76),.3),(3,(64,67,71,76),.2),(10,(62,66,69,74),.35)] if b%2==0 else [(0,(64,67,71,76),.25),(6,(67,71,74,79),.3),(8,(69,72,76,81),.7)]):
                for m in ms:M.m(M.brass(m+tr,d),T0+x*s,.13,-.15)
            for x,m,d in([(4,83,2),(6,81,2),(8,79,3)] if b%2 else []):M.m(M.reed(m+tr,d*s,3800,.02),T0+x*s,.10,.1)
# банкомат
for k in range(12):M.put(beep(900+k*70,.05,.12),.35+k*.096)
M.put(tone(1568,1.0,.2,4),1.5);M.put(tone(2093,1.2,.2,4),1.6)
def cnt(d,g):t=T(d);return band(M.noise(d),1200,6000)*(.35+.65*(np.sin(2*np.pi*22*t)>0))*g
M.put(cnt(.7,.18),1.5);M.put(M.gasp(.26,.5),2.6)
t=T(1.1);M.put(np.sin(2*np.pi*np.cumsum(200*(9**(t/1.1)))/SR)*np.sin(np.pi*t/1.1)*.10,3.6);M.put(M.whoosh(.5,.35),4.5)
M.m(M.cym(1.4,.6),4.7,.5)
funk(4.7,3,4)      # до 11.6 (аптека починається о 11.0)
funk(4.7+3*4*q,1,2);funk(16.4,1,3);tapestop(M.mus,14.05,.5);M.mus[int(14.55*SR):int(14.8*SR)]=0
funk(14.8,1,3) if False else None
for k in range(3):M.m(M.clap(.6),14.95+k*q,.35);M.m(slap(40+[0,3,5][k],.4),14.95+k*q-.0,.45)
funk(18.7,2,2);funk(24.8,1,1);funk(27.1,2,0)
funk(32.0,2,0)
# віконця
M.put(M.clunk(.35,160),12.0);M.put(cnt(.4,.12),12.6);M.put(M.clunk(.30,240),13.5);M.put(M.gasp(.16,.5),13.85)
M.put(M.clunk(.35,150),20.1);M.put(tone(1200,.3,.10,12),21.6);M.put(M.gasp(.16,.5),22.1)
def meh(t0):
    for m,x in[(58,0),(57,.22),(56,.44)]:M.m(M.brass(m,.24),t0+x,.2)
meh(13.9);meh(22.2)
def paper(d,g):t=T(d);return hi(M.noise(d),2000)*(.5+.5*np.sin(2*np.pi*13*t))*np.sin(np.pi*t/d)**.4*g
M.put(paper(3.0,.12),27.7);meh(30.6)
# вулиця: вітер, кроки по снігу
def snowstep(g):t=T(.2);return (band(M.noise(.2),900,3800)*np.sin(np.pi*t/.2)*.8+low(M.noise(.2),220)*np.exp(-t*22))*g
for a,b in[(6.6,11),(16.4,19.2),(24.8,27.2),(32,36.4)]:
    for k,x in enumerate(np.arange(a+.2,b,.82)):M.put(snowstep(.30),x,pan=(-.2 if k%2 else .2))
w=low(M.noise(48),420)*(.6+.4*np.sin(2*np.pi*.13*T(48)));M.put(w*.045,0);M.put(low(M.noise(16.5),700)*(.5+.5*np.sin(2*np.pi*.21*T(16.5)))*.13,31.5,fi=1.0,fo=1.0)
def crow(g=.16):t=T(.36);f=560*(1-.25*t/.36);ph=2*np.pi*np.cumsum(f*(1+.05*np.sign(np.sin(2*np.pi*45*t))))/SR;return band(sum(np.sin(ph*k)/k**.5 for k in range(1,12))+M.noise(.36)*.7,700,3400)*np.sin(np.pi*t/.36)**.5*g*.4
for x in(33.4,33.95,38.3,45.4):M.put(crow(),x,pan=.5)
# лавка: тремтіння, цокіт мандаринів, гармошка-усмішка
for a,b in[(36.5,40.6),(43.5,47.6)]:
    for x in np.arange(a,b,.085):M.put(M.click(.035),x+M.rng.uniform(0,.02),pan=(-.3 if int(x*3)%2 else .3))
M.put(tone(900,.14,.5,30),41.25);M.put(tone(1350,.12,.3,34),41.26)
for i,(m,d) in enumerate([(64,.5),(67,.5),(71,.5),(76,1.6)]):M.m(M.reed(m,d,2200,.03),41.45+i*.26,.16);M.m(M.pluck(m-12,1.2,.5),41.45+i*.26,.3)
for x,m in[(43.9,40),(44.5,43),(45.1,45),(46.3,40)]:M.m(slap(m,.7,.5),x,.5)
M.finish('pens3d/mix.wav',1.2)
