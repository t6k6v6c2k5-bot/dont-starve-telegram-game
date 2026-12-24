import numpy as np,subprocess,json
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
import sys
d0=sys.argv[1];sys.path.insert(0,d0)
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
noise=lambda a,b_:np.stack([bp(rng.standard_normal(n),a,b_) for _ in(0,1)],1)
def chirp(t0,g=.1,f=2900,pan=0,tr=0):
    d=T(.17);u=d/d[-1];x=np.sin(2*np.pi*np.cumsum(f*(1+.28*np.sin(np.pi*u))+tr*np.sin(2*np.pi*38*d))/sr)*np.sin(np.pi*u)**.7;add(fx,x+.25*np.sin(2*np.pi*np.cumsum(2*f*(1+.28*np.sin(np.pi*u)))/sr)*np.sin(np.pi*u),t0,g,pan)
def chik(t0,g):chirp(t0,g,2700);chirp(t0+.16,g*.9,3300)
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

# ---- extra effects
def swell(a,b,lo,hi,g,p=1.5):
    d=T(b-a);u=d/(b-a);add(fx,bp(rng.standard_normal(len(d)),lo,hi)*u**p*np.minimum((b-a-d)/.08,1),a,g)
def whoosh(t0,g=.12,d_=.45,lo=500,hi=3500):d=T(d_);add(fx,bp(rng.standard_normal(len(d)),lo,hi)*np.sin(np.pi*d/d[-1])**2,t0,g)
def click(t0,g=.3,f=1800):d=T(.06);add(fx,np.sin(2*np.pi*f*d)*np.exp(-d*140)+bp(rng.standard_normal(len(d)),2000,8000)*np.exp(-d*220),t0,g)
def beep(t0,f,d_,g):d=T(d_);add(fx,np.sin(2*np.pi*f*d)*np.minimum(d/.006,1)*np.minimum((d_-d)/.02,1),t0,g)
def knock(t0,g=.4,f=170):d=T(.2);add(fx,np.sin(2*np.pi*f*d)*np.exp(-d*30)+.5*np.sin(2*np.pi*f*2.7*d)*np.exp(-d*55)+bp(rng.standard_normal(len(d)),600,3000)*np.exp(-d*90)*.5,t0,g)
def ooh(t0,g=.1,f=520,k=3):
    for j in range(k):d=T(.13);u=d/.13;add(fx,(np.sin(2*np.pi*np.cumsum(f*(1+.5*u))/sr)+.35*np.sin(2*np.pi*np.cumsum(2*f*(1+.5*u))/sr))*np.sin(np.pi*u)**.8,t0+j*.17,g)
def nibble(a,b,g):
    for q in np.arange(a,b,.13):crunch(q,g*rng.uniform(.5,1))
def setmus(db=-31):
    global bg
    bg=mus*10**(db/20)/np.sqrt(np.mean(mus**2))
exec(open(d0+'/fx.py').read())
# distant reverb
t=T(1.5);ir=np.stack([bp(rng.standard_normal(len(t)),250,5000)*np.exp(-t*4) for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0))
for c in(0,1):fx[:,c]+=.22*fftconvolve(fx[:,c],ir[:,c])[:n]
ends=[]
for k,s in enumerate(V):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{d0}/vp/{k:02d}.mp3','-af','highpass=f=75,equalizer=f=170:t=q:w=1:g=2.5,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120','-ar',str(sr),'-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32)
    a=np.nonzero(np.abs(x)>.012)[0];lead=.1;x=x[:a[-1]+int(.08*sr)];j=int((s-lead)*sr);vo[j:j+len(x)]+=x[:n-j];ends.append((k,s,s+len(x)/sr-lead))
for (k,s,e),(k2,s2,_) in zip(ends,ends[1:]):
    if e>s2+.02:print('OVERLAP',k,round(e,2),k2,s2)
rms=lambda x:20*np.log10(np.sqrt(np.mean(x**2))+1e-9);act=np.abs(vo)>.01;vo*=10**((-18-rms(vo[act]))/20)
env=fftconvolve((np.abs(vo)>.01).astype(float),np.ones(int(.3*sr))/(.3*sr),'same');duck=1-.55*np.clip(env*2.5,0,1)
bg=(bg+fx*.5)*duck[:,None];sp=env>.15
print('voice',rms(vo[act]),'bg under voice',rms(bg.mean(1)[act]),'free',rms(bg.mean(1)[~sp]))
mix=bg+vo[:,None];mix=mix[:int(D*sr)];mix=np.tanh(mix*1.25)*.86;q=int(.04*sr);mix[-q:]*=np.linspace(1,0,q)[:,None]
mix.astype(np.float32).tofile(d0+'/mix.f32');subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i',d0+'/mix.f32','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','48000',d0+'/mix.wav'])
for a in range(0,int(D)-3,6):m=slice(a*sr,(a+6)*sr);print(a,'bg',round(rms(bg[m].mean(1)),1),'vo',round(rms(vo[m]),1))
json.dump(ends,open(d0+'/ends.json','w'))
