import numpy as np,json,os,subprocess
from scipy.signal import butter,sosfilt,fftconvolve
sr=48000;TL=json.load(open('timeline.json'));L=TL['L'];E=TL['ev'];D=TL['dur'];n=int(D*sr)+sr;rng=np.random.default_rng(3)
mus=np.zeros((n,2));fx=np.zeros((n,2));vo=np.zeros(n)
def add(b,s,t,g=1,pan=0):
    i=int(t*sr);s=s[:max(0,n-i)]
    if i<0 or len(s)==0:return
    b[i:i+len(s),0]+=s*g*np.sqrt((1-pan)/2)*1.4;b[i:i+len(s),1]+=s*g*np.sqrt((1+pan)/2)*1.4
T=lambda d:np.arange(int(d*sr))/sr
hz=lambda m:440*2**((m-69)/12)
def bp(x,a,b):return sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
def bell(m,d=2.6):t=T(d);f=hz(m);return (np.sin(2*np.pi*f*t)*np.exp(-t*2)+.35*np.sin(2*np.pi*f*3.01*t)*np.exp(-t*6)+.12*np.sin(2*np.pi*f*6.2*t)*np.exp(-t*13))*np.minimum(t/.004,1)
def pad(m,d):t=T(d);f=hz(m);w=sum(np.sin(2*np.pi*f*(1+c)*t+p)+.3*np.sin(4*np.pi*f*(1+c)*t+p) for c,p in((0,0),(.003,1),(-.003,2)))/3;return w*np.minimum(t/1.4,1)*np.minimum((d-t)/1.4,1)
# music: slow lullaby, D major; thinner while the star is sad, full after the glow
bar=3.2;pr=[(50,[62,66,69,74]),(47,[59,62,66,74]),(43,[59,62,67,71]),(45,[61,64,69,73])];sad=[(47,[59,62,66,71]),(43,[59,62,67,71])]
k=0;t=0.
while t<D-1:
    mode=0 if t<E['splash'] else (1 if t<E['hug'] else 2)
    b,c=(sad[k%2] if mode==1 else pr[k%4])
    add(mus,pad(b,bar+1.4),t,.20);add(mus,pad(b+12,bar+1.4),t,.10)
    for j,m in enumerate(c[:3]):add(mus,pad(m,bar+1.4),t,.05,(-.5,.0,.5)[j])
    pat=[0,2,1,3,2,1,3,2] if mode==2 else ([0,2,3,1] if mode==0 else [0,2])
    for j,q in enumerate(pat):add(mus,bell(c[q]+12*(mode==2 and j%2)),t+j*bar/len(pat),.10 if mode<2 else .12,.5*np.sin(j*2+k))
    t+=bar;k+=1
# water ambience
w=bp(rng.standard_normal(n),250,900)*(.6+.4*np.sin(2*np.pi*.13*np.arange(n)/sr));fx+=w[:,None]*.012
def splash(t0,g):
    t=T(1.6);x=bp(rng.standard_normal(len(t)),400,5000)*np.exp(-t*4.5)*np.minimum(t/.01,1)*.5
    f=160+700*np.exp(-t*18);x+=np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*11)*.8;add(fx,x,t0,g,.25)
    for i in range(int(16*g)+4):
        d=T(.09);f0=rng.uniform(500,1500);add(fx,np.sin(2*np.pi*(f0*d+f0*2.2*d*d))*np.exp(-d*45)*np.minimum(d/.003,1),t0+rng.uniform(.15,1.2),g*.16,rng.uniform(-.6,.6))
t=T(E['splash']-E['fall']);u=t/t[-1];add(fx,np.sin(2*np.pi*np.cumsum(2300-1500*u*u)/sr)*u*.07+bp(rng.standard_normal(len(t)),1200,6000)*u*u*.12,E['fall'],1,.2)
splash(E['splash'],.55);splash(E['tip']+1.17,.28);splash(E['lift']+.15,.22)
t=T(.75)
def arp(ns,t0,st,g):
    for i,m in enumerate(ns):add(fx,bell(m,2.2),t0+i*st,g,-.6+1.2*i/len(ns))
arp([74,78,81,86,90,93,98],E['glow'],.09,.11);arp([69,74,78,81,86,90,93,98,102],E['lift']+.6,.26,.055);arp([98,93],E['lift']+4.0,.1,.12)
sc=[74,76,78,81,83,86,88,90,93,95,98];c0=L[7]['s']-.2
for i in range(16):add(fx,bell(sc[min(i*2//3,10)],1.6),c0+(i*.95+.5)*2.6/16,.05,-.6+i*.08)
d=T(.5);add(fx,np.sin(2*np.pi*np.cumsum(120+260*np.exp(-d*22))/sr)*np.exp(-d*12),E['plop'],.5);add(fx,bell(86),E['plop']+.55,.1);add(fx,bell(93),E['plop']+.68,.1)
# reverb
t=T(2.2);ir=np.stack([bp(rng.standard_normal(len(t)),200,5000)*np.exp(-t*2.8) for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0));
for b,wt in((mus,.45),(fx,.3)):
    dry=b.copy()
    for ch in(0,1):b[:,ch]=dry[:,ch]+wt*fftconvolve(dry[:,ch],ir[:,ch])[:n]
for i,l in enumerate(L):
    p=f'v/{i:02d}/voice_raw.mp3'
    if not os.path.exists(p):print('MISSING',i);continue
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-af','highpass=f=75,equalizer=f=180:t=q:w=1:g=2,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120','-ar',str(sr),'-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32)
    j=int(l['s']*sr);m=min(len(x),n-j);vo[j:j+m]+=x[:m]
act=np.abs(vo)>.01;rms=lambda x:20*np.log10(np.sqrt(np.mean(x**2))+1e-9)
vo*=10**((-18-rms(vo[act]))/20)
env=fftconvolve(act.astype(float),np.ones(int(.35*sr))/(.35*sr),'same');duck=1-.55*np.clip(env*2.5,0,1)
mus*=10**((-31-rms(mus.mean(1)))/20);bg=mus+fx*.42;bg*=duck[:,None]
print('voice',rms(vo[act]),'bg under voice',rms(bg.mean(1)[act]),'bg peak rms free',rms(bg.mean(1)[~act]))
mix=bg+vo[:,None];mix=mix[:int(D*sr)];f=int(.9*sr);mix[-f:]*=np.linspace(1,0,f)[:,None];mix=np.tanh(mix*1.25)*.86
mix.astype(np.float32).tofile('mix.f32');subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','mix.f32','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','48000','mix.wav'])
