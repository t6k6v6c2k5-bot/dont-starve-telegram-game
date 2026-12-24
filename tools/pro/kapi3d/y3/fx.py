# music-box waltz, clock, foley for the third-person film
b=60/104;bar=3*b;ch=[(43,[67,71,74]),(40,[64,67,71]),(36,[64,67,72]),(38,[66,69,74])]
mel=[79,None,83, 86,None,83, 81,79,None, 76,None,79, 84,None,83, 81,None,79, 78,None,81, 74,None,None]
MID=V[16]+1.75;FALL=V[1]+2.6
for k in range(int(D/bar)):
    t0=k*bar;bs,c=ch[(k//2)%4]
    if FALL-1.1<t0<V[2]-.1 or V[14]+1.4<t0<MID-.1 or MID+2<t0<V[17]-.4:continue
    soft=.7 if t0>MID+2 else 1.
    add(mus,bass(bs,.8),t0,.34*soft)
    for q in(1,2):add(mus,pluck(c[(q+k)%3],1.,.35),t0+q*b,.18,(-.4,.4)[q-1])
    for q in range(3):
        m=mel[(k*3+q)%24]
        if m:add(mus,bell(m,2.2),t0+q*b,.13*soft,.2)
        if q!=1 and t0>8:x=bp(rng.standard_normal(int(.07*sr)),7000,14000)*np.exp(-T(.07)*45);add(mus,x,t0+q*b,.06,.4)
def tk(t0,g,f):d=T(.05);add(fx,np.sin(2*np.pi*f*d)*np.exp(-d*160)+bp(rng.standard_normal(len(d)),1500,5000)*np.exp(-d*260)*.6,t0,g,.05)
for j in range(int(D)):tk(j+.02,.16 if V[14]<j<MID else .045,1500 if j%2 else 1150)
for t0 in rng.uniform(0,MID,60):d=T(.03);add(fx,bp(rng.standard_normal(len(d)),1200,6000)*np.exp(-d*200),t0,rng.uniform(.02,.05),-.6)
def snore(t0,g,f=70):d=T(1.1);add(fx,bp(rng.standard_normal(len(d)),120,700)*(.5+.5*np.sin(2*np.pi*f*.4*d))*np.sin(np.pi*d/1.1)**1.5,t0,g)
def ding(t0,g=.08,k=(79,83,86,91)):[add(fx,bell(m,1.6),t0+j*.08,g,0) for j,m in enumerate(k)]
snore(FALL-1.0,.16);whoosh(FALL-.45,.16,.5,300,1800);knock(FALL-.02,.9,70);poof(FALL,.55);click(FALL+.35,.05,900)
add(fx,bell(98,.5),V[3]+2.1,.05);chirp(V[3]+2.1,.05,1500);chirp(V[3]+2.22,.05,1700)          # eyes pop open
TH=V[5]+1.45;whoosh(TH-.05,.22,.6,700,4500);chirp(TH+.1,.12,3400,0,500);chirp(TH+.3,.10,3100,.2,500);click(TH+.62,.25,1300);chik(TH+1.05,.13)
for q in(0,.27,.54):knock(V[8]-.75+q,.75)
for j in range(6):step(V[8]+.8+j*.2,.22)
for j in range(8):add(fx,bell([91,95,98][j%3],.8),V[8]+.8+j*.15,.030,.4)
ooh(V[11]+1.35,.03,300,1)
op=V[12]+1.75;whoosh(V[12]+.55,.08,.5);poof(op,.25);whoosh(op+.05,.10,.4);ding(op+.25);poof(op+.90,.22);chirp(op+.92,.05,1200)
ding(V[13]+1.1,.035,(74,78,81,86))
swell(V[15]+2.4,V[16]-.05,300,3000,.05)
snore(V[16]+1.25,.20)
for i in range(4):add(fx,bell(55,2.6)+.5*bell(62,2.6),MID+i*.55,.13*(1-.15*i))
for i in range(8):t0=MID+.05+i*.24;whoosh(t0-.12,.05,.25,1500,6000);poof(t0,.30);add(fx,bp(rng.standard_normal(int(.6*sr)),1500,8000)*np.exp(-T(.6)*8),t0+.05,.08,rng.uniform(-.7,.7))
for i in range(9):chirp(MID+.1+i*.21,.05,rng.uniform(2500,3600),.3,300)
for i in range(4):ooh(MID+.15+i*.45,.05,520,2)
d=T(1.7);add(fx,sum(bp(np.sin(2*np.pi*np.cumsum(f*(1+.04*np.sin(2*np.pi*5*d+f)))*3/sr)*0+np.sign(np.sin(2*np.pi*f*d*(1+.002*np.sin(9*d)))),500,2600) for f in(174,196,233))*np.minimum(d/.08,1)*np.exp(-d*1.1),MID+.05,.035)   # cheer
for j in range(3):snore(50.95+j*1.9 if j==0 else V[18]*0+51.9+j*4.2,.09,60+7*j)
snore(63.2,.05,80);snore(V[21]+1.8,.12)
chirp(V[17]-1.3,.03,3300,-.5);chirp(V[17]-1.1,.03,3700,-.5)
for t0 in np.arange(V[20]-1.5,V[20]+3.0,.42):step(t0,.07)
ding(V[20]+1.35,.035)
setmus(-31)
