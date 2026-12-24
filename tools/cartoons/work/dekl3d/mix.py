# «Декларація»: Ю. Фучик «Вихід гладіаторів» (1897) + Х. Росас «Над хвилями» (1888) — суспільне надбання, синтез
import sys;sys.path.insert(0,'.')
from synth import *
M=Mix(48,77)
def tone(f,d,g,k=6):t=T(d);return np.sin(2*np.pi*f*t)*np.exp(-t*k)*g
e=.128  # вісімка
def oom(t0,bars,key,g=1.):
    for b in range(bars):
        r=[0,0,7,7,0,0,7,0][b%8]
        for k in(0,1):
            M.m(M.pluck(key-24+(r-12 if r else 0)+(7 if k and not r else 0),.4,.25),t0+(b*4+k*2)*e,.46*g);M.m(M.kick(.7),t0+(b*4+k*2)*e,.26*g)
            for h in((0,4,7) if r==0 else (-1,2,5,7)):M.m(M.pluck(key+h,.2,.6),t0+(b*4+k*2+1)*e,.12*g,.2)
            M.m(M.snare(.4),t0+(b*4+k*2+1)*e,.13*g)
def glad(t0,key,g=1.):  # хроматичне сходження циркового маршу, 8 тактів по 4 вісімки (спрощено)
    P=[(0,7,.5),(.5,6,.5),(1,7,.5),(1.5,6,.5),(2,7,1),(3,3,1),(4,4,.5),(4.5,3,.5),(5,4,.5),(5.5,3,.5),(6,4,2),(8,0,.5),(8.5,1,.5),(9,2,.5),(9.5,3,.5),(10,4,.5),(10.5,5,.5),(11,6,.5),(11.5,7,.5),(12,8,1),(13,9,1),(14,9,2),(16,9,.5),(16.5,8,.5),(17,9,.5),(17.5,8,.5),(18,9,1),(19,5,1),(20,7,.5),(20.5,6,.5),(21,7,.5),(21.5,6,.5),(22,7,2),(24,2,.5),(24.5,3,.5),(25,4,.5),(25.5,5,.5),(26,7,.5),(26.5,6,.5),(27,5,.5),(27.5,2,.5),(28,0,1),(29,7,1),(30,12,2)]
    for x,n,d in P:
        m=key+12+n;M.m(M.brass(m,d*e+.08),t0+x*e,.19*g,.1);M.m(M.reed(m+12,d*e+.02,4200,.008,0),t0+x*e,.12*g,-.15)
L=32*e
oom(0,8,53);glad(0,53);oom(L,8,53);glad(L,53,.9);oom(2*L,8,58,.95);glad(2*L,58,.9)
tapestop(M.mus,13.2,.6);M.mus[int(13.8*SR):]=0
# перегорнуті таблички, ключі, мотор, кіт
def flip(t0):M.put(M.whoosh(.35,.30),t0);M.put(M.clunk(.35,220),t0+.42);M.put(tone(1760,.6,.16),t0+.45);M.put(tone(2217,.7,.14),t0+.52)
flip(4.15);flip(7.55);flip(11.15)
for k in range(7):M.put(tone(3400+300*(k%3),.12,.10,30),4.5+k*.11,pan=-.3)
def horn(t0,g=.16):
    for f in(420,528):t=T(.34);M.put(low(np.sign(np.sin(2*np.pi*f*t)),2400)*np.minimum(1,t/.01)*np.clip((.34-t)/.03,0,1)*g*.6,t0)
horn(7.95);horn(8.35,.12)
def meow(f=520,d=.55,g=.17):t=T(d);u=t/d;ff=f*(1+.45*np.sin(np.pi*u**.7));ph=2*np.pi*np.cumsum(ff)/SR;return band(sum(np.sin(ph*k)/k for k in range(1,10)),500,2800)*np.sin(np.pi*u)**.6*g
M.put(meow(),12.0)
# зала шепоче
def murmur(d,g):
    o=np.zeros(int(d*SR))
    for k in range(5):o+=band(M.noise(d)[:len(o)],260+k*90,900+k*220)*(.5+.5*np.sin(2*np.pi*(2.3+k*.7)*T(d)+k))
    return o*g*np.sin(np.pi*T(d)/d)**.4
M.put(murmur(2.0,.11),13.3);M.put(M.gasp(.22,.5),13.45);M.put(murmur(40,.012),0)
# покривало, барабанний дріб
M.put(M.whoosh(1.3,.5),15.5);M.put(band(M.noise(.5),500,3000)*np.exp(-T(.5)*9)*.22,16.75)
r0=16.9
for k in range(int((21.2-r0)/.052)):M.m(M.snare(.4),r0+k*.052,(.035+.06*k/((21.2-r0)/.052)))
M.m(M.cym(1.8,.8),21.25,.45);M.m(M.kick(.5),21.25,.5);
for k in range(14):M.m(M.pluck([53,57,60,63][k%4]+(k//4),.5,.4),r0+k*.31,.34);M.m(M.reed([65,68,71,74][k//4],.33,1500,.05),r0+k*.31,.05+.006*k)
for m in(53,57,60,65,69):M.m(M.brass(m,1.0),21.25,.15)
M.put(M.whoosh(.8,.5),22.1);M.put(tone(1568,.9,.2,4),22.9);M.put(tone(1568,.7,.16,5),23.05)
for i,m in enumerate([65,69,72,77]):M.m(M.brass(m,.5+.6*(i==3)),23.8+i*.13,.2)
def bell(t0,g=.3):
    for x in(0,.13):M.put(tone(2350,.7,g,6),t0+x);M.put(tone(3920,.5,g*.5,8),t0+x)
bell(24.9)
# оплески
for t in np.arange(25.95,28.7,.011):M.put(M.clap(M.rng.uniform(.10,.34)),t+M.rng.uniform(0,.02),pan=M.rng.uniform(-.8,.8))
oom(26.0,5,58,.6)
# печатка
M.put(M.clunk(.40,210),29.95);M.put(M.click(.5),29.95);M.put(tone(900,.2,.15,18),28.8)
# навшпиньки: піцикато + скрип воза
q=.30
for k,m in enumerate([48,51,54,51,48,51,54,57,56,53,50,47,48,55,48]):M.m(M.pluck(m,.35,.35),31.7+k*q,.55);M.m(M.click(.12),31.7+k*q+q/2,.4)
def creak(d,f,g):t=T(d);ff=f*(1+.25*np.sin(2*np.pi*1.7*t));ph=2*np.pi*np.cumsum(ff)/SR;return band(np.sign(np.sin(ph))*(.6+.4*np.sin(2*np.pi*31*t)),700,3200)*np.sin(np.pi*t/d)*g
for t0,f in[(32.2,340),(33.4,390),(34.7,360),(35.7,420),(36.9,380),(38.0,350)]:M.put(creak(.7,f,.10),t0,pan=-.4)
for m in(48,54,57,63):M.m(M.brass(m,1.0),36.35,.13)
M.put(M.gasp(.22,.5),36.4);M.put(meow(470,.6,.16),37.6)
# тікає на велосипеді
oom(38.6,5,58,.9);glad(38.6,58,.8);bell(39.4,.26);bell(40.4,.2)
tapestop(M.mus,41.05,.45);M.mus[int(41.42*SR):]=0
# море: хвилі, чайки, вальс
def surf(d):t=T(d);return low(M.noise(d),900)*(.5+.5*np.sin(2*np.pi*.33*t-1.2))**1.5*.20+hi(M.noise(d),2500)*(.5+.5*np.sin(2*np.pi*.33*t-1.6))**3*.05
M.put(surf(6.6),41.4,fi=.5,fo=.6)
def gull(t0,g=.10):
    for k in range(3):t=T(.22);f=1500*(1+.35*np.sin(np.pi*t/.22));M.put(np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t/.22)*g,t0+k*.26,pan=.5)
gull(42.2);gull(45.6,.07)
B=.40
for b,(r,mel) in enumerate([(48,[(0,67,.95),(1,69,.95),(2,68,.95)]),(48,[(0,69,1.9),(2,76,1)]),(43,[(0,74,2.8)]),(43,[(0,67,.95),(1,69,.95),(2,68,.95)]),(48,[(0,72,2.8)])]):
    t=41.6+b*3*B;M.m(M.pluck(r-12,.9,.3),t,.5)
    for z in(1,2):
        for h in(r+16,r+19):M.m(M.pluck(h,.35,.5),t+z*B,.16,.2)
    for x,m,d in mel:M.m(M.reed(m,d*B,2600,.03,.006),t+x*B,.22,-.1);M.m(M.reed(m+12,d*B,3200,.03,.006),t+x*B,.08,.2)
M.finish('dekl3d/mix.wav',1.2)
