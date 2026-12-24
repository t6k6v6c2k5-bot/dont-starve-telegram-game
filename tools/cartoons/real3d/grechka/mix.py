# «Ціна на гречку»: python grechka/mix.py <тека з mp3 Kevin MacLeod>. Музика: Sneaky Snitch, Hidden Agenda, Funeral March for Brass (CC BY 4.0)
import sys,os;H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H+'/../../work')
from synth import *
D=sys.argv[1];M=Mix(41.,77)
def mus(n,a,t0,d,g,fi=.02,fo=.3):x=load(f'{D}/{n}.mp3')[int(a*SR):int((a+d)*SR)];x=x/np.sqrt((x**2).mean())*.12;M.put(x,t0,g,fi=fi,fo=fo,bus=M.mus)
def bell(f,d,g):t=T(d);return sum(np.sin(2*np.pi*f*r*t)*a*np.exp(-t*k) for r,a,k in((1,1,5),(2.76,.5,9),(5.4,.25,16)))*g
def flip(t,g=1.):   # е-цінник клацнув, каса дзенькнула
    M.put(M.click(.30*g),t);M.put(M.click(.20*g),t+.05);M.put(bell(2093,.5,.05*g),t+.10);M.put(bell(2637,.7,.06*g),t+.17)
def pip(t,g=.5,p=0):M.put(band(M.noise(.035),1800,6000)*np.exp(-T(.035)*110)*g,t,pan=p)
def rustle(t,d,g):x=band(M.noise(d),2200,9000);e=np.repeat(M.rng.uniform(0,1,int(d*60)+2)**3,SR//60)[:len(x)];M.put(x*e*g,t,fi=.02,fo=.06)
# зал магазину: повітря, далека каса
M.put(band(M.noise(31.9),250,1800)*.010,0,fi=.3,fo=.02);M.put(band(M.noise(7.6),250,1800)*.010,33.4,fi=.1,fo=.3)
for t in(.7,2.0,5.6,9.1,14.2,18.0,22.4,26.6,28.1,34.3,38.6):M.put(np.sin(2*np.pi*1250*T(.10))*.013,t,pan=.55)
for t in(.35,.85,1.3):M.put(M.step(.22),t)
mus('Sneaky_Snitch',0,0.,12.85,1.05,.01,.02)
B=[5.36,7.66,11.80,12.18]
for b in B:pip(b,.55);flip(b+.05)
pip(1.4,.4)
tapestop(M.mus,12.35,.45);M.mus[int(12.8*SR):]=0
# не кліпати: годинник, тиха тривожна музика, повіки риплять
mus('Hidden_Agenda',1.,13.2,10.15,.55,1.0,.1)
for k,t in enumerate(np.arange(13.1,23.3,.5)):M.put(M.click(.13 if k%2 else .18),t,pan=.2)
def creak(t,d,f,g):x=T(d);s=np.sign(np.sin(2*np.pi*np.cumsum(f*(1+.35*np.sin(x*9)))/SR));M.put(band(s*(M.rng.uniform(.6,1,len(x))),900,3200)*g,t,fi=.05,fo=.1)
creak(14.1,.7,34,.035);creak(16.2,.9,42,.045);creak(22.2,.9,46,.04)
M.put(bell(1480,.5,.06),16.95);None
for t,d in((18.35,.3),(18.75,.35),(19.2,.25)):rustle(t,d,.10)
M.put(M.step(.18),19.3);rustle(19.75,.4,.30);rustle(20.2,.9,.12)
mus('Sneaky_Snitch',16.0,23.4,8.6,1.0,.01,.02)
M.put(hi(M.noise(1.05),3200)*np.minimum(1,T(1.05)/.12)*np.clip((1.05-T(1.05))/.25,0,1)*.10,29.65,pan=.1)  # «тссс»
# світло зникло
for t in(31.9,31.98,32.06,32.12):M.put(M.click(.4),t)
M.put(M.clunk(.22,150),32.12);tapestop(M.mus,31.75,.4);M.mus[int(32.15*SR):]=0
rustle(32.95,.3,.25)
for t,p in((32.28,-.4),(32.36,0),(32.44,.4)):pip(t,.7,p);pip(t+.09,.5,p)
for t in(33.3,33.38,33.46,33.54):M.put(M.click(.35),t)
M.put(M.clunk(.2,170),33.54)
for k in range(9):flip(32.5+k*.085,.45+.05*k)
M.put(bell(1568,1.3,.12),34.75);M.put(bell(2093,1.5,.13),34.83)
for t,p,g in((35.25,-.1,.42),(36.0,.1,.38),(36.75,0,.5)):M.put(M.gasp(g,.42),t,pan=p)
M.put(M.gasp(.22,.18),28.62);M.put(M.gasp(.26,.2),28.86)
mus('Fluffing_a_Duck',0.,35.2,5.0,1.0,.01,.12)
pip(40.08,.7);flip(40.16,1.5);M.put(bell(2093,.7,.12),40.3)
M.finish(H+'/mix.wav',1.25,.10)
