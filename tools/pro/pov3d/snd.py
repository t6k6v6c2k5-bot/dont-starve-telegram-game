import numpy as np,subprocess,json
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
from tl import D,V
sr=48000;n=int(D*sr)+sr*2;rng=np.random.default_rng(5);tt=np.arange(n)/sr
T=lambda d:np.arange(int(d*sr))/sr
hz=lambda m:440*2**((m-69)/12)
def bp(x,a,b):return sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
def lp(x,a):return sosfilt(butter(2,a,'low',fs=sr,output='sos'),x,axis=0)
def hump(a,b,f=.15):return np.clip((tt-a)/f,0,1)*np.clip((b-tt)/f,0,1)
mus=np.zeros((n,2));fx=np.zeros((n,2));vo=np.zeros(n)
def add(b,s,t,g=1,pan=0):
    i=int(t*sr);s=s[:max(0,n-i)]
    if i<0 or not len(s):return
    b[i:i+len(s),0]+=s*g*np.sqrt((1-pan)/2)*1.4;b[i:i+len(s),1]+=s*g*np.sqrt((1+pan)/2)*1.4
# ---- plucked strings (Karplus-Strong), soft bass, shaker
KS={}
def pluck(m,d=1.6,br=.5):
    if (m,d,br) in KS:return KS[m,d,br]
    p=int(sr/hz(m));x=rng.uniform(-1,1,p);x=np.convolve(np.r_[x,x,x],np.ones(5)/5,'same')[p:2*p]*(1-br)+x*br;N=int(d*sr);o=np.empty(N);cur=x
    for k in range(0,N,p):
        o[k:k+p]=cur[:min(p,N-k)];cur=.996*(.5*cur+.5*np.roll(cur,1))
    o*=np.minimum(T(d)/.002,1)[:N]*np.minimum((d-T(d))/.2,1);KS[m,d,br]=o;return o
def bass(m,d=.7):t=T(d);return np.sin(2*np.pi*hz(m)*t)*np.exp(-t*4)*np.minimum(t/.008,1)
def bell(m,d=2.):t=T(d);f=hz(m);return (np.sin(2*np.pi*f*t)*np.exp(-t*2.4)+.3*np.sin(2*np.pi*f*3.01*t)*np.exp(-t*7))*np.minimum(t/.004,1)
def pad(m,d):t=T(d);f=hz(m);return sum(np.sin(2*np.pi*f*(1+c)*t+p) for c,p in((0,0),(.003,1),(-.003,2)))/3*np.minimum(t/.8,1)*np.minimum((d-t)/.8,1)
ch=[(43,[67,71,74,79]),(40,[64,67,71,76]),(36,[67,72,76,79]),(38,[66,69,74,78])];b=60/96;bar=4*b
for k in range(int(41.4/bar)+1):
    t0=k*bar;bs,c=ch[k%4]
    if t0>41:break
    for q,oc in((0,0),(1.5,0),(2,7),(3,0)):add(mus,bass(bs+oc),t0+q*b,.42)
    for j,q in enumerate((.5,1,1.5,2.5,3,3.5)):add(mus,pluck(c[(j*2+k)%4]),t0+q*b+rng.uniform(0,.008),.26,-.35)
    if t0>3.5:
        for j,q in enumerate(((0,.75,2),(1,2.5,3.25))[k%2]):add(mus,pluck(c[(j+k)%4]+12,1.2,.7),t0+q*b,.20,.4)
    if 9<t0<40:
        for q in range(8):x=bp(rng.standard_normal(int(.05*sr)),6000,12000)*np.exp(-T(.05)*70);add(mus,x,t0+q*b/2,.10 if q%2 else .05,.2)
for k,(bs,c) in enumerate(((36,[67,72,76]),(43,[67,71,74]))):   # night: slow pads and bells
    a=41.2+k*3
    for m in c:add(mus,pad(m,4.),a,.13,(m%5-2)*.2)
    add(mus,pad(bs+12,4.),a,.2)
    for j,m in enumerate((84,79,88,83)):add(mus,bell(m),a+.5+j*.7,.07,.5*(-1)**j)
# ---- ambiences
noise=lambda a,b_:np.stack([bp(rng.standard_normal(n),a,b_) for _ in(0,1)],1)
fx+=noise(250,1100)*((.6+.4*np.sin(2*np.pi*.17*tt))*(hump(0,9.6)*.018+hump(22.8,41.4)*.028+hump(41.4,D)*.012))[:,None]
fx+=noise(900,4500)*(hump(9.6,16)*(.5+.5*np.sin(2*np.pi*.4*tt)**2)*.016)[:,None]
def chirp(t0,g=.1,f=2900,pan=0,tr=0):
    d=T(.17);u=d/d[-1];x=np.sin(2*np.pi*np.cumsum(f*(1+.28*np.sin(np.pi*u))+tr*np.sin(2*np.pi*38*d))/sr)*np.sin(np.pi*u)**.7;add(fx,x+.25*np.sin(2*np.pi*np.cumsum(2*f*(1+.28*np.sin(np.pi*u)))/sr)*np.sin(np.pi*u),t0,g,pan)
def chik(t0,g):chirp(t0,g,2700);chirp(t0+.16,g*.9,3300)
for a,e in((3.8,9.4),(9.8,16),(23.5,34)):
    for t0 in np.arange(a,e,.55):
        if rng.random()<.45:
            f=rng.uniform(2600,4600);p=rng.uniform(-.9,.9)
            for j in range(rng.integers(1,4)):chirp(t0+j*.13,.020,f*(1+.06*j),p,200)
nt=hump(40.8,D,.5);cr=np.sin(2*np.pi*4150*tt)*(np.sin(2*np.pi*17*tt)>0)*(np.sin(2*np.pi*.9*tt)>-.2);cr=lp(cr,6000);fx+=np.stack([cr*.8,np.roll(cr,sr//3)],1)*(nt*.010)[:,None]
def splash(t0,g):
    t=T(1.6);x=bp(rng.standard_normal(len(t)),300,5000)*np.exp(-t*4)*np.minimum(t/.01,1)*.6;f=70+300*np.exp(-t*16);x+=np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*9)*.9;add(fx,x,t0,g)
def bub(t0,k,g=.12):
    for i in range(k):
        d=T(.1);f0=rng.uniform(280,900);add(fx,np.sin(2*np.pi*(f0*d+f0*2.4*d*d))*np.exp(-d*38)*np.minimum(d/.003,1),t0+rng.uniform(0,.9),g,rng.uniform(-.6,.6))
def drip(t0,g=.12):d=T(.12);f0=rng.uniform(900,1500);add(fx,np.sin(2*np.pi*(f0*d+f0*2*d*d))*np.exp(-d*40)*np.minimum(d/.002,1),t0,g,rng.uniform(-.5,.5))
def crunch(t0,g):
    for i in range(5):d=T(.05);add(fx,bp(rng.standard_normal(len(d)),1500,7000)*np.exp(-d*90),t0+i*.022+rng.uniform(0,.01),g*rng.uniform(.5,1))
def step(t0,g):d=T(.16);add(fx,bp(rng.standard_normal(len(d)),700,4200)*np.sin(np.pi*d/d[-1])**2*.7+np.sin(2*np.pi*75*d)*np.exp(-d*35)*.9,t0,g,rng.uniform(-.3,.3))
def poof(t0,g):d=T(.25);add(fx,np.sin(2*np.pi*np.cumsum(110+190*np.exp(-d*30))/sr)*np.exp(-d*16)+bp(rng.standard_normal(len(d)),300,1500)*np.exp(-d*30)*.4,t0,g)
chik(1.68,.13);chik(1.98,.10)
d=T(1.3);u=d/1.3;saw=sum(np.sin(2*np.pi*k*np.cumsum(150+75*np.sin(np.pi*u)**1.2-45*u)/sr)/k for k in range(1,9));y=bp(saw,250,1000)*np.sin(np.pi*u)**.8+bp(rng.standard_normal(len(d)),500,2500)*np.sin(np.pi*u)*.25;add(fx,y,6.9,.10)  # yawn
for t0 in np.arange(9.7,11.7,.36):step(t0,.12)
for t0 in(12.0,12.35,13.35,13.7,14.05,14.4):crunch(t0,.20)
for t0 in np.arange(15.5,15.8,.13):step(t0,.2)
d=T(.8);add(fx,bp(rng.standard_normal(len(d)),400,2600)*np.sin(np.pi*d/d[-1])**2,15.8,.10)
splash(16.55,.55);bub(16.6,26,.13);bub(18.0,8,.08);bub(21.4,10,.08);splash(22.75,.34)
uw=hump(16.62,22.8,.06);fx+=noise(60,260)*(uw*.06)[:,None]
for t0 in(23.3,23.55,23.9,24.3):drip(t0)
splash(27.05,.10);bub(27.1,5,.06);poof(28.5,.22)
for i,t0 in enumerate((31.97,32.97,33.97)):poof(t0,.30-.05*i);drip(t0+.05,.08)
chik(34.36,.07)
for t0 in(36.2,37.8,40.1):drip(t0,.09)
bub(36.5,4,.03);bub(39,5,.03)
chik(46.22,.15);chik(46.75,.12)
# underwater everything but voice is muffled
bg=mus*10**(-31/20)/np.sqrt(np.mean(mus**2));fl=lp(lp(bg,420),420);bg=bg*(1-uw[:,None])+fl*1.5*uw[:,None]
# distant reverb
t=T(1.5);ir=np.stack([bp(rng.standard_normal(len(t)),250,5000)*np.exp(-t*4) for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0))
for c in(0,1):fx[:,c]+=.22*fftconvolve(fx[:,c],ir[:,c])[:n]
ends=[]
for k,s in V.items():
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'vp/{k}.mp3','-af','highpass=f=75,equalizer=f=170:t=q:w=1:g=2.5,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120','-ar',str(sr),'-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32)
    a=np.nonzero(np.abs(x)>.012)[0];lead=.1;x=x[:a[-1]+int(.08*sr)];j=int((s-lead)*sr);vo[j:j+len(x)]+=x[:n-j];ends.append((k,s,s+len(x)/sr-lead))
for (k,s,e),(k2,s2,_) in zip(ends,ends[1:]):
    if e>s2+.02:print('OVERLAP',k,round(e,2),k2,s2)
rms=lambda x:20*np.log10(np.sqrt(np.mean(x**2))+1e-9);act=np.abs(vo)>.01;vo*=10**((-18-rms(vo[act]))/20)
env=fftconvolve((np.abs(vo)>.01).astype(float),np.ones(int(.3*sr))/(.3*sr),'same');duck=1-.55*np.clip(env*2.5,0,1)
bg=(bg+fx*.5)*duck[:,None];sp=env>.15
print('voice',rms(vo[act]),'bg under voice',rms(bg.mean(1)[act]),'free',rms(bg.mean(1)[~sp]))
mix=bg+vo[:,None];mix=mix[:int(D*sr)];mix=np.tanh(mix*1.25)*.86;q=int(.04*sr);mix[-q:]*=np.linspace(1,0,q)[:,None]
mix.astype(np.float32).tofile('mix.f32');subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','mix.f32','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','48000','mix.wav'])
for a in range(0,48,4):m=slice(a*sr,(a+4)*sr);print(a,'bg',round(rms(bg[m].mean(1)),1),'vo',round(rms(vo[m]),1))
json.dump(ends,open('ends.json','w'))
