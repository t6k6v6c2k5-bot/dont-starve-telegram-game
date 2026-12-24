# Синтез музыки и звуков для мультиков (numpy/scipy)
import numpy as np,subprocess,wave
from scipy.signal import butter,sosfilt,lfilter
SR=48000
class Mix:
    def __init__(s,D,seed=4):
        s.D=D;s.N=int(D*SR);s.rng=np.random.default_rng(seed);s.sfx=np.zeros((s.N,2),np.float32);s.mus=np.zeros((s.N,2),np.float32)
    def put(s,x,t,g=1.,pan=0.,fi=.004,fo=.05,bus=None,b=None):
        bus=s.sfx if bus is None else bus
        if x.ndim==1:x=np.stack([x,x],1)
        if b:x=x[:int(b*SR)]
        x=(x*g).astype(np.float32);n=len(x);k=min(int(fi*SR),n//2);m=min(int(fo*SR),n//2)
        if k:x[:k]*=np.linspace(0,1,k)[:,None]
        if m:x[n-m:]*=np.linspace(1,0,m)[:,None]
        x[:,0]*=1-max(pan,0);x[:,1]*=1+min(pan,0);i=int(t*SR)
        if i<0:x=x[-i:];i=0
        n=min(len(x),s.N-i)
        if n>0:bus[i:i+n]+=x[:n]
    def m(s,x,t,g=1.,pan=0.):s.put(x,t,g,pan,bus=s.mus)
    def noise(s,d):return s.rng.standard_normal(int(d*SR))
    # --- инструменты
    def pluck(s,m,d=1.0,br=.5):
        f=hz(m);p=SR/f;L=int(p-.5);x=np.zeros(int(d*SR));x[:L]=low(s.rng.uniform(-1,1,L),2200+br*5000);fr=p-.5-L;g=.9965 if m>60 else .998
        a=np.zeros(L+3);a[0]=1;a[L]-=g*.5*(1-fr);a[L+1]-=g*.5;a[L+2]-=g*.5*fr;y=lfilter([1],a,x)*np.exp(-T(d)*3.0);return y/(np.abs(y).max()+1e-6)
    def reed(s,m,d,br=2600,att=.02,vib=.004):  # духовые/аккордеон
        t=T(d);f=hz(m)*(1+vib*np.sin(2*np.pi*5.4*t)*np.clip(t/.25,0,1));ph=2*np.pi*np.cumsum(f)/SR;y=sum(np.sin(ph*k)/k**1.05*(1 if k%2 else .6) for k in range(1,11));y=low(y,br);return y*np.minimum(1,t/att)*np.clip((d-t)/.04,0,1)*.45
    def brass(s,m,d):
        t=T(d);ph=2*np.pi*hz(m)*t;e=np.minimum(1,t/.018)*np.exp(-t*1.6);y=sum(np.sin(ph*k)/k**(.75+1.2*(1-e)) for k in range(1,13));return y*e*np.clip((d-t)/.03,0,1)*.30
    def snare(s,g=.3):t=T(.14);return (band(s.noise(.14),900,8000)*np.exp(-t*32)+np.sin(2*np.pi*190*t)*np.exp(-t*40)*.6)*g
    def kick(s,g=.6):t=T(.22);return np.sin(2*np.pi*(48*t+14*(1-np.exp(-t*30))/3))*np.exp(-t*16)*g
    def cym(s,d=.9,g=.18):t=T(d);return hi(s.noise(d),5200)*np.exp(-t*(4/d))*g
    def step(s,g=.2):t=T(.11);return (band(s.noise(.11),180,1400)*np.exp(-t*55)*.9+np.sin(2*np.pi*(95-250*t)*t)*np.exp(-t*45)*.7)*g
    def clunk(s,g=.5,f=78):t=T(.3);return (np.sin(2*np.pi*f*t)*np.exp(-t*22)+band(s.noise(.3),300,2600)*np.exp(-t*60)*1.2)*g
    def whoosh(s,d=.45,g=.3):t=T(d);return band(s.noise(d),350,2400)*np.sin(np.pi*t/d)**2*g
    def gasp(s,g=.2,d=.4):return band(s.noise(d),700,3800)*np.sin(np.pi*T(d)/d)**.7*g
    def click(s,g=.4):t=T(.05);return (band(s.noise(.05),1500,7000)*np.exp(-t*160)+np.sin(2*np.pi*1400*t)*np.exp(-t*200)*.5)*g
    def clap(s,g=.25):t=T(.09);return band(s.noise(.09),700,3600)*np.exp(-t*60)*g
    def engine(s,t0,t1,sp,gain,base=34,bus=None):
        n=int((t1-t0)*SR);t=t0+np.arange(n)/SR;v=np.interp(t,*sp);g=np.interp(t,*gain);f=base+v*3.4-(np.floor(v/3.4)*6.0);f=np.convolve(np.pad(f,(5000,4999),'edge'),np.ones(10000)/10000,'valid')[:n]
        ph=2*np.pi*np.cumsum(f)/SR;y=sum(np.sin(ph*k+k*k)*a for k,a in [(1,.5),(2,.8),(3,.45),(4,.5),(5,.25),(6,.3),(8,.18),(11,.08)]);y=np.tanh(y*(1+.25*np.sin(ph*.5)))+low(s.noise((t1-t0)+.01)[:n],900)*.35*(.4+v/9);s.put(y*g*.6,t0,fi=.08,fo=.15)
    def amb(s,f,t0,t1,g):
        x=load(f)[:18*SR];t=t0
        while t<t1:s.put(x,t,g,b=min(18,t1-t),fi=.8,fo=.9);t+=17.2
    def finish(s,out='mix.wav',mg=1.4,rv=.16):
        def rev(x,g,d=.7):
            n=int(d*SR);ir=s.rng.standard_normal((n,2))*np.exp(-np.arange(n)/SR*7)[:,None];ir/=np.sqrt((ir**2).sum(0));L=2**int(np.ceil(np.log2(s.N+n)));return x+g*np.stack([np.fft.irfft(np.fft.rfft(x[:,c],L)*np.fft.rfft(ir[:,c],L),L)[:s.N] for c in(0,1)],1)
        o=np.tanh((rev(s.sfx,.09)+rev(s.mus,rv)*mg)*1.2);o*=.89/np.abs(o).max();o[-int(.2*SR):]*=np.linspace(1,0,int(.2*SR))[:,None]
        w=wave.open(out,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((o*32767).astype('<i2').tobytes());w.close();s.o=o
        print({f'{a}':round(float(20*np.log10(np.sqrt((o[a*SR:(a+3)*SR]**2).mean())+1e-9)),1) for a in range(0,int(s.D)-2,3)})
T=lambda d:np.arange(int(d*SR))/SR
hz=lambda m:440*2**((m-69)/12)
band=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x)
low=lambda x,f:sosfilt(butter(2,f,fs=SR,output='sos'),x)
hi=lambda x,f:sosfilt(butter(2,f,'high',fs=SR,output='sos'),x)
def load(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout;x=np.frombuffer(r,np.float32).reshape(-1,2).copy();return x/(np.abs(x).max()+1e-6)
def tapestop(bus,t0,d):  # «пластинку выключили»: замедление до нуля и тишина после
    i=int(t0*SR);n=int(d*SR);u=np.arange(n)/n;pos=(u-u*u/2)*d*SR;src=bus[i:i+n].copy();k=np.clip(pos,0,n-2).astype(int);fr=(pos-k)[:,None];bus[i:i+n]=(src[k]*(1-fr)+src[k+1]*fr)*((1-u)**.6)[:,None]
