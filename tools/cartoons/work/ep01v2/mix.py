# Сведение по timeline.json -> mix.wav (+ mouth.json: громкость реплик по кадрам для lip-flap)
import json, subprocess, numpy as np
T=json.load(open('timeline.json')); FPS=T['fps']; DUR=T['dur']; SR=48000
def load(f,ss=0,dur=None):
    cmd=['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(dur)] if dur else [])+['-i',f,'-f','f32le','-ac','1','-ar',str(SR),'-']
    return np.frombuffer(subprocess.run(cmd,capture_output=True,check=True).stdout,np.float32).copy()
N=int(DUR*SR); bus={'nar':np.zeros(N,np.float32),'mom':np.zeros(N,np.float32),'vit':np.zeros(N,np.float32),'fx':np.zeros(N,np.float32)}
def put(track,a,at,vol=1.0,fade=0.03):
    i=int(at*SR); a=a[:max(0,N-i)]*vol; f=int(fade*SR)
    if len(a)>2*f and f>0: a[:f]*=np.linspace(0,1,f); a[-f:]*=np.linspace(1,0,f)
    track[i:i+len(a)]+=a
for v in T['voice']:
    who,f,s,e,at=v[:5]; g=v[5] if len(v)>5 else 1.0
    put(bus[who],load(f,s,e-s),at,(1.0 if who=='nar' else 1.1)*g)
for name,at,dur,vol in T['sfx']: put(bus['fx'],load(f'sfx/{name}.mp3',0,dur or None),at,vol,0.15 if dur else 0.01)
# ducking эффектов под голос
voice=bus['nar']+bus['mom']+bus['vit']
env=np.convolve(np.abs(voice),np.ones(SR//10)/(SR//10),'same'); duck=1-0.45*np.clip(env/0.05,0,1)
mix=voice+bus['fx']*duck
peak=np.abs(mix).max(); mix=mix/peak*0.89
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','48000','mix.wav'],input=mix.astype(np.float32).tobytes(),check=True)
# рот: RMS по кадрам, норма по 95-му перцентилю
mouth={}
for who in ('mom','vit'):
    a=bus[who]; hop=SR//FPS; r=np.array([np.sqrt((a[i*hop:(i+1)*hop]**2).mean()) for i in range(int(DUR*FPS))])
    p=np.percentile(r[r>1e-4],95) if (r>1e-4).any() else 1; mouth[who]=[round(float(min(1,x/p)),2) for x in r]
json.dump(mouth,open('mouth.json','w'))
print('ok mix.wav', DUR)
