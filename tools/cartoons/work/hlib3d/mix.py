# Звук: двор + SFX + «Щедрик» (М. Леонтович, суспільне надбання) пиццикато, синтез струны Карплуса–Стронга. python3 mix.py → mix.wav
import numpy as np,subprocess,wave
from scipy.signal import butter,sosfilt,lfilter
SR=48000;D=50;N=D*SR;S='../ep01v2/sfx/';rng=np.random.default_rng(4)
sfx=np.zeros((N,2),np.float32);mus=np.zeros((N,2),np.float32)
def load(f): 
    r=subprocess.run(['ffmpeg','-v','error','-i',S+f+'.mp3','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout;x=np.frombuffer(r,np.float32).reshape(-1,2).copy();return x/(np.abs(x).max()+1e-6)
def put(x,t,g=1.,pan=0.,a=0,b=None,fi=.005,fo=.08,bus=None):
    bus=sfx if bus is None else bus
    if x.ndim==1:x=np.stack([x,x],1)
    x=x[int(a*SR):None if b is None else int(b*SR)]*g;n=len(x);k=min(int(fi*SR),n//2);m=min(int(fo*SR),n//2)
    x=x.astype(np.float32).copy();x[:k]*=np.linspace(0,1,k)[:,None];x[n-m:]*=np.linspace(1,0,m)[:,None];x[:,0]*=1-max(pan,0);x[:,1]*=1+min(pan,0)
    i=int(t*SR);n=min(n,N-i);bus[i:i+n]+=x[:n]
band=lambda x,lo,hi:sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x)
low=lambda x,f:sosfilt(butter(2,f,fs=SR,output='sos'),x)
noise=lambda d:rng.standard_normal(int(d*SR))
T=lambda d:np.arange(int(d*SR))/SR
def pluck(m,d=1.1,br=.5):
    f=440*2**((m-69)/12);p=SR/f;L=int(p-.5);x=np.zeros(int(d*SR));b=low(rng.uniform(-1,1,L),2200+br*5000);x[:L]=b
    fr=p-.5-L;g=.9965 if m>60 else .998;a=np.zeros(L+3);a[0]=1;a[L]-=g*.5*(1-fr);a[L+1]-=g*.5;a[L+2]-=g*.5*fr
    y=lfilter([1],a,x);t=T(d)[:len(y)];y*=np.exp(-t*3.2);return y/(np.abs(y).max()+1e-6)
def bell(m,d=1.4):
    f=440*2**((m-69)/12);t=T(d);return (np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*f*4*t)*np.exp(-t*9)+.12*np.sin(2*np.pi*f*10*t)*np.exp(-t*22))*np.exp(-t*3.6)
MOT=[(0,70),(1,69),(1.5,70),(2,67)]
def bar(t,beat,g=.3,oct=0,bass=None,harm=False,bl=False,n=4):
    for b,m in MOT[:n]:
        put(pluck(m+oct),t+b*beat,g*(1.1 if b==0 else .85),.15,bus=mus)
        if harm:put(pluck(m+oct-3 if m!=69 else m-4+oct),t+b*beat,g*.55,-.25,bus=mus)
        if bl:put(bell(m+12),t+b*beat,g*.32,.3,bus=mus)
    if bass:
        put(pluck(bass,1.6,.2),t,g*1.25,-.1,bus=mus);put(pluck(bass+7,1.,.2),t+beat*2,g*.55,-.1,bus=mus)
# 1. Вітьок идёт за хлебом — в такт шагам
bt=.4
for i,b in enumerate([55,53,51,50,55,53]):
    if i*3*bt<7:bar(i*3*bt,bt,.30,0,b)
# обрыв на полутакте: услышал мотор
# 2. осторожно выглядывает
for i in range(3):bar(15.4+i*1.02,.34,.13,12 if i==2 else 0,None)
# 3. головы одна за другой: голосов всё больше
b2=.29;t0=21.1
for i,b in enumerate([55,53,51,50]):bar(t0+i*3*b2,b2,.20+.05*i,0,b,harm=i>0,bl=i>1)
# 4. хлеб! полный состав
b3=.33;t0=28.95
for i in range(11):bar(t0+i*3*b3,b3,.27,12 if i%4>1 else 0,[55,53,51,50][i%4],True,True)
# оборвано вторым бусом (40.6). 5. финал — рука за батоном
for b,m in MOT[:3]:put(pluck(m,1.2),47.75+b*.42,.3,bus=mus)
put(pluck(67,1.4),48.98,.34,bus=mus);put(pluck(43,1.4,.2),48.98,.4,bus=mus)
for a,b in [(6.95,7.25),(24.75,24.95),(40.45,40.7)]:
    i,j=int(a*SR),int(b*SR);nx={6.95:14.4,24.75:28.7,40.45:47.6}[a];mus[i:j]*=np.linspace(1,0,j-i)[:,None];mus[j:int(nx*SR)]*=0
# двор
am=load('amb_yard');put(am,0,.16,b=20,fi=.05,fo=1.5);put(am,18.6,.16,b=20,fi=1.4,fo=1.5);put(am,37.2,.16,b=12.8,fi=1.4,fo=.5)
# шаги Вітька: контакт пятки каждые полцикла (длина цикла 1.18 м = скорость)
def step(g=.16,run=False):
    d=.11;t=T(d);return (band(noise(d),180,1400)*np.exp(-t*55)*.9+np.sin(2*np.pi*(95-250*t)*t)*np.exp(-t*45)*.7)*g
for k in range(14):
    if k*.5<7.1:put(step(.20 if not 3.6<k*.5<6.4 else .08),k*.5+.02,1,.1*(-1)**k)
for i,t in enumerate([9.32,9.46,9.58,9.70]):put(step(.42),t)
# моторы
def engine(t0,t1,sp,gain,base=31):
    n=int((t1-t0)*SR);t=t0+np.arange(n)/SR;v=np.interp(t,*sp);g=np.interp(t,*gain);f=base+v*3.1-(np.floor(v/3.2)*5.5);f=np.convolve(np.pad(f,(4000,3999),'edge'),np.ones(8000)/8000,'valid')[:n]
    ph=2*np.pi*np.cumsum(f)/SR;y=sum(np.sin(ph*k+k*k)*a for k,a in [(1,.5),(2,.8),(3,.45),(4,.5),(5,.25),(6,.3),(8,.18),(11,.08)]);y=np.tanh(y*(1+.25*np.sin(ph*.5)))+low(noise((t1-t0)+.01)[:n],900)*.35*(.4+v/9)
    put(y*g,t0,.55,fi=.1,fo=.12)
engine(3.4,14.15,([3.4,4.4,6.5,9.2,11,12.3,13.5],[6.5,8,6.5,4,3.4,3,0]),([3.4,3.7,6.4,6.45,8.25,9.3,11,13.5,14.15],[.02,.10,.22,.10,.15,.12,.2,.24,.14]))
engine(40.5,47.5,([40.5,42.7,43.7,44.6,46.9],[7,8.5,7,4,0]),([40.5,42.7,42.8,44.3,45.4,46.9,47.5],[.10,.24,.10,.13,.25,.26,.16]),28)
put(load('brakes_cut'),12.55,.22,b=1.1,fo=.3);put(load('brakes_cut'),46.0,.22,b=1.0,fo=.3)
def psh():d=.5;t=T(d);return band(noise(d),1500,7000)*np.exp(-t*9)
put(psh(),14.12,.10)
def clunk(g=.5):d=.3;t=T(d);return (np.sin(2*np.pi*78*t)*np.exp(-t*22)+band(noise(d),300,2600)*np.exp(-t*60)*1.2)*g
def rustle(d=.6,g=.3):t=T(d);e=np.exp(-t*4.5/d*.6)*(1-np.exp(-t*60));return band(noise(d),1800,9000)*e*(.6+.4*np.abs(np.sin(t*70+3*np.sin(t*23))))*g
def pop(i,g=.3):d=.1;t=T(d);f=330*2**(i*2/12);return np.sin(2*np.pi*(f*t+f*3.2*t*t))*np.exp(-t*32)*g
def slide(d,g=.25):t=T(d);return (band(noise(d),250,1500)*.6+np.sin(2*np.pi*46*t)*.3*np.sign(np.sin(2*np.pi*19*t)))*np.sin(np.pi*np.clip(t/d,0,1))**.5*g
def whoosh(d=.45,g=.3):t=T(d);return band(noise(d),350,2400)*np.sin(np.pi*t/d)**2*g
# услышал / ахнул / сумка / нырок
gasp=lambda g=.2:band(noise(.4),700,3800)*np.sin(np.pi*T(.4)/.4)**.7*g
put(gasp(.16),8.35);put(whoosh(.4,.25),9.72);put(load('dive'),10.08,.5,b=1.2);put(rustle(.9,.5),10.12);put(clunk(.10),9.5);put(rustle(.2,.12),9.85)
for t in[10.3,10.48,10.66,10.84]:put(rustle(.16,.16),t)
put(whoosh(.25,.2),10.92);put(rustle(.5,.3),10.95)
cr=load('cricket');put(cr,14.45,.22,b=2.6,fi=.1,fo=.4);put(cr,17.3,.16,b=1.5,fi=.1,fo=.3)
put(rustle(1.1,.16),14.75)
for i,(t,p) in enumerate([(18.9,-.4),(21.6,.3),(22.0,.4),(22.4,-.3),(22.75,.5),(23.1,-.5)]):put(pop(i,.34),t,1,p);put(rustle(.45,.34),t,1,p)
# дверь
put(clunk(.75),24.85);put(slide(.75,.20),26.0);put(clunk(.2),26.72);put(gasp(.2),26.95)
put(whoosh(.3,.35),27.88);put(rustle(1.0,.55),27.93)
put(slide(1.2,.34),28.7);put(clunk(.8),29.88)
for t in[29.85,30.2,30.55,30.95]:put(step(.16),t)
put(clunk(.16),31.42)
put(rustle(.9,.22),33.45)
sniff=lambda g=.14:band(noise(.32),1500,6000)*np.sin(np.pi*T(.32)/.32)**2*g
put(rustle(.12,.10),37.75);put(sniff(),38.75);put(sniff(.16),39.25)
def coin(m,g=.08):t=T(.5);f=440*2**((m-69)/12);return (np.sin(2*np.pi*f*t)+.6*np.sin(2*np.pi*f*2.76*t))*np.exp(-t*14)*g
put(coin(98),37.95);put(coin(101),38.03)
put(gasp(.26),43.25);put(gasp(.18),43.4,1,.4)
for i in range(8):put(whoosh(.4,.17),44.35+i*.045,1,(i-4)/8);put(rustle(.7,.26),44.8+i*.05,1,(i-4)/8)
put(clunk(.12),44.9)
put(rustle(1.0,.10),47.55);put(rustle(.35,.22),48.55);put(rustle(.4,.24),48.9)
# лёгкая реверберация двора на SFX и музыку
def rev(x,g,d=.7):
    n=int(d*SR);ir=rng.standard_normal((n,2))*np.exp(-np.arange(n)/SR*7)[:,None];ir/=np.sqrt((ir**2).sum(0));L=2**int(np.ceil(np.log2(N+n)))
    return x+g*np.stack([np.fft.irfft(np.fft.rfft(x[:,c],L)*np.fft.rfft(ir[:,c],L),L)[:N] for c in(0,1)],1)
o=rev(sfx,.10)+rev(mus,.22)*1.5;o=np.tanh(o*1.25);o*=.89/np.abs(o).max();o[-int(.25*SR):]*=np.linspace(1,0,int(.25*SR))[:,None]
w=wave.open('mix.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((o*32767).astype('<i2').tobytes());w.close()
r=lambda a,b:20*np.log10(np.sqrt((o[int(a*SR):int(b*SR)]**2).mean())+1e-9)
print({f'{a}-{b}':round(r(a,b),1) for a,b in[(0,3.6),(3.6,6.4),(8.2,9.2),(9.7,11),(12,14),(15,18),(21,25),(28,30),(33,40),(41,42.7),(44.3,45.5),(47.5,49.5)]})
