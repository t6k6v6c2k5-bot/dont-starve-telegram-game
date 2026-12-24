# «Світло дали!»: звук + канкан (Ж. Оффенбах, «Орфей у пеклі», суспільне надбання), синтез
import sys;sys.path.insert(0,'.')
from synth import *
M=Mix(51,9);A='ep01v2/sfx/';B=.375;T0=12.0;OFF=36.75
# ніч: цвіркун, годинник, пес удалині
cr=load(A+'cricket.mp3')
for t in list(np.arange(.2,10.8,2.9))+list(np.arange(38.4,44,2.9))+[46.3]:M.put(cr,t,.26,.4,b=2.7,fi=.2,fo=.4)
def tick(g,f):t=T(.05);return np.sin(2*np.pi*f*t)*np.exp(-t*130)*g
for a,b in[(0,11.2),(37.9,44.6),(46.0,50.7)]:
    for k,t in enumerate(np.arange(a+.3,b,.5)):M.put(tick(.26,2100 if k%2 else 1750),t,pan=-.3)
def dog(f=380,g=.11):t=T(.16);ph=2*np.pi*np.cumsum(f*(1.3-1.8*t))/SR;return band(sum(np.sin(ph*k)/k for k in range(1,9)),300,1600)*np.sin(np.pi*t/.16)*g
for t in[2.2,2.5,7.6,7.85,42.6,42.9]:M.put(dog(),t,pan=.6)
ngt=T(51);M.put(low(M.noise(51),300)*.05,0)
# мерехтіння лампочок
def buzz(d,g):t=T(d);return (np.sign(np.sin(2*np.pi*100*t))*.5+np.sin(2*np.pi*200*t)*.5)*(.6+.4*np.sign(np.sin(2*np.pi*31*t)))*np.sin(np.pi*t/d)*g
for t in[9.4,9.62,10.55,10.7,10.86]:M.put(buzz(.12,.22),t-.04);M.put(M.click(.35),t-.05)
M.put(M.gasp(.12),9.75)
for i in range(8):M.put(M.clunk(.45,70+i*6),11.45+(3-(i>>1))*.11+(i%2)*.05,pan=(.4 if i%2 else -.4))
def up(d,a,b,g):t=T(d);f=a*(b/a)**(t/d);return np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t/d)*g
M.put(up(.6,120,900,.12),11.4)
# КАНКАН: вісімки (ступені до-мажору), тональність G
C4=[('c',4),('defd',1),('gg',2),('gaef',1),('dd',2),('dfed',1),('cCba',1),('gfed',1)];D4=[('c',4),('defd',1),('gg',2),('gaef',1),('dd',2),('dfed',1),('cgde',1),('c',4)]
N=dict(c=0,d=2,e=4,f=5,g=7,a=9,b=11,C=12);HAR=[0,0,0,0,7,7,0,7,0,0,0,0,7,7,7,0];H2={0:(0,4,7),7:(-5,-1,2,5)}
def chorus(t,key,lay,bars=16):
    e=B/2
    for b,(ns,l) in enumerate((C4+D4)[:bars]):
        x=0
        if ns=='defd':ns='dfed'
        for n in ns:
            m=key+N[n];d=l*e*(.9 if l<4 else .8);tt=t+b*4*e+x*e
            M.m(M.brass(m+12,d+.05),tt,.17,.12);M.m(M.reed(m+12,d,3400,.008,.0),tt,.16,-.12)
            if lay>0:M.m(M.brass(m,d+.05),tt,.13,-.25)
            if lay>1:M.m(M.reed(m+24,d,6000,.006,0),tt,.12,.3)
            x+=l
        r=HAR[b]
        for k in(0,2):
            M.m(M.pluck(key-24+(r-12 if r else 0)+(7 if k and not r else 0),.5,.2),t+(b*4+k)*e,.40);M.m(M.kick(.9),t+(b*4+k)*e,.38)
            for h in H2[r]:M.m(M.pluck(key+h,.25,.6),t+(b*4+k+1)*e,.13,.2)
            M.m(M.snare(.5),t+(b*4+k+1)*e,.24)
        if b%8==0:M.m(M.cym(1.0,.5),t+b*4*e,.35)
L=16*2*B  # 16 тактів = 12 с
chorus(T0,55,0);chorus(T0+L,57,1);chorus(T0+2*L,59,2,2)
# короткий бравурний розгін перед обривом уже у третьому проведенні
tapestop(M.mus,OFF,1.0);M.mus[int((OFF+1.0)*SR):]=0
chorus(44.7,59,2,2);tapestop(M.mus,45.62,.55);M.mus[int(46.17*SR):]=0
# прилади в ритмі: гучніше, коли в кадрі
ROOM=[(13.5,15,0),(15,16.5,1),(16.5,18,2),(18,19.5,3),(22.5,24,5),(24,26.25,4),(26.25,27.375,6),(27.375,28.5,7),(31.5,32.25,1),(32.25,33,2),(33,33.4,5),(33.4,33.75,6),(34.15,34.5,3),(34.5,34.88,0),(34.88,35.25,7)]
def vac(d,f=190):t=T(d);return (band(M.noise(d),500,3500)*.5+np.sin(2*np.pi*f*t+3*np.sin(2*np.pi*1.33*t))*.3+np.sin(2*np.pi*f*3*t)*.12)
def drill(d):t=T(d);w=.75+.25*np.sign(np.sin(2*np.pi*23*t));return (np.sign(np.sin(2*np.pi*140*t))*.35+band(M.noise(d),900,5000)*.6)*w
for a,b,r in ROOM:
    d=b-a;bt=np.arange(np.ceil((a-T0)/B)*B+T0,b-.02,B)
    if r==0:
        for t in bt:M.put(tick(.35,1250)+0,t);M.put(tick(.22,1900),t+B/2)
        M.put(low(M.noise(d),500)*(.5+.5*np.sin(2*np.pi*9*T(d)))*.5,a)
    if r==1:
        for t in bt:M.put(M.clunk(.65,64),t)
        M.put(low(M.noise(d),700)*(.6+.4*np.sin(2*np.pi*2.1*T(d)))*.55,a)
    if r==2:M.put(vac(d)*.17,a)
    if r==3:M.put((band(M.noise(d),900,6500)*.6+np.sin(2*np.pi*310*T(d))*.08)*.22,a)
    if r==5:M.put(drill(d)*.20,a)
    if r==4:
        for k,t in enumerate(bt):M.put(np.sin(2*np.pi*hz(79+[0,4,7][k%3])*T(.12))*np.exp(-T(.12)*22)*.16,t)
    if r==6:
        for t in np.arange(a,b-.02,.374):M.put(M.step(.6),t)
        M.put(low(M.noise(d),900)*.2,a)
    if r==7:
        for t in bt:M.put(hi(M.noise(.26),3000)*np.exp(-T(.26)*11)*.16,t)
M.put(drill(.9)*.28,24.35);M.put(M.clunk(.6,140),24.92);M.put(M.gasp(.22),25.0)
for k in range(9):M.put(M.click(.12),25.35+k*.045)
for a,b in[(21,22.5),(33.75,34.15)]:
    for k in range(int((b-a)/.055)):M.put(M.click(.10+.004*k),a+k*.055)
M.put(vac(24.5)*.018,12.2)
# вимкнення
def down(d,a,b,g):t=T(d);f=a*(b/a)**(t/d);return (np.sin(2*np.pi*np.cumsum(f)/SR)+.3*np.sin(4*np.pi*np.cumsum(f)/SR))*(1-t/d)*g
for t0 in(OFF,45.62):M.put(M.clunk(1.0,55),t0-.02);M.put(M.click(.6),t0-.02);M.put(down(1.5,520,38,.16),t0)
for k in range(4):M.put(M.clunk(.35-.07*k,60),37.5+k*(.32+.09*k),pan=.3)
def sigh(g=.13,d=.9):t=T(d);return band(M.noise(d),350,1500)*np.sin(np.pi*(t/d)**.6)**1.3*g
M.put(sigh(),40.2);M.put(tick(.4,1500),39.45);M.put(tick(.3,1450),42.05)
for i in range(6):M.put(sigh(.06),46.3+i*.07,pan=(i-3)/4)
# телефон 1% → вимкнувся
for k,m in enumerate([76,72,67]):M.put(np.sin(2*np.pi*hz(m)*T(.22))*np.exp(-T(.22)*9)*.16,48.5+k*.17)
M.finish('svitlo3d/mix.wav',1.15)
