# Звук для «Білий бус»: SFX из ep01v2 + синтез (попы голов, клаксон). python3 mix.py -> mix.wav
import numpy as np,subprocess,wave
SR=48000;D=18.4;S='../ep01v2/sfx/'
def load(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout
    return np.frombuffer(r,np.float32).reshape(-1,2).copy()
out=np.zeros((int(D*SR),2),np.float32)
def put(x,t,g=1.,src=(0,None),fi=.02,fo=.15):
    a=int(src[0]*SR);b=None if src[1] is None else int(src[1]*SR);x=x[a:b]*g
    n=len(x);fin=min(int(fi*SR),n);fout=min(int(fo*SR),n)
    x[:fin]*=np.linspace(0,1,fin)[:,None];x[n-fout:]*=np.linspace(1,0,fout)[:,None]
    i=int(t*SR);n=min(n,len(out)-i);out[i:i+n]+=x[:n]
def pop(f0=520,f1=900,d=.09,g=.35):
    t=np.arange(int(d*SR))/SR;f=f0+(f1-f0)*t/d;y=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*28)*g
    return np.stack([y,y],1).astype(np.float32)
def horn(d=.55,g=.45):
    t=np.arange(int(d*SR))/SR;y=np.zeros_like(t)
    for i,f in enumerate([392,330]):
        m=(t>=i*d/2)&(t<(i+1)*d/2);ph=2*np.pi*f*t
        y+=m*(np.sign(np.sin(ph))*.5+np.sin(2*ph)*.3+np.sin(3*ph)*.2)
    y=np.convolve(y,np.ones(24)/24,'same')*g;return np.stack([y,y],1).astype(np.float32)
put(load(S+'amb_yard.mp3'),0,.55,(0,18.4),fi=.4,fo=.6)
put(load(S+'growl.mp3'),1.8,.8,(0,4),fi=.3,fo=.8)
put(load(S+'brakes_cut.mp3'),5.4,.7,(0,1.6))
put(load(S+'cricket.mp3'),6.1,.6,(0,1.4))
POP=[7.8,8.2,8.55,8.85,9.15,9.45,9.75,11.6]
for i,p in enumerate(POP): put(pop(480+i*40,820+i*60,g=.3 if i<7 else .38),p)
put(load(S+'cricket.mp3'),10.2,.5,(0,1.3))
put(load(S+'door.mp3'),12.5,.9,(0,1.2))
put(load(S+'dive.mp3'),12.72,1.0,(0,1.6))
put(load(S+'whoosh.mp3'),12.74,.6,(0,1.0))
put(load(S+'cricket.mp3'),14.2,.55,(0,1.4))
put(load(S+'tiptoe.mp3'),15.7,.45,(0,1.3))
put(horn(),17.15,.9)
put(pop(700,300,.12,.4),17.27)
pk=np.abs(out).max();out*=.89/pk if pk>.89 else 1
w=wave.open('mix.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((out*32767).astype('<i2').tobytes());w.close()
print('ok',pk)
