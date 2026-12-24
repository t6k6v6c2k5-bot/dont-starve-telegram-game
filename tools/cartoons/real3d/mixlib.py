# Спільне для звуку реалістичних роликів: музика Kevin MacLeod (CC BY 4.0) і синтезовані шуми
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../work')
from synth import *
class Snd:
    def __init__(s,d,dur,seed=7): s.D=d; s.M=Mix(float(dur),seed); s.dur=dur
    def mus(s,n,a,t0,d,g,fi=.02,fo=.3,f=None):
        x=load(f'{s.D}/{n}.mp3')[int(a*SR):int((a+d)*SR)]; x=x/np.sqrt((x**2).mean())*.12
        if f: x=np.stack([band(x[:,i],*f) for i in range(x.shape[1])],1)*1.6 if x.ndim==2 else band(x,*f)*1.6
        s.M.put(x,t0,g,fi=fi,fo=fo,bus=s.M.mus)
    def put(s,x,t,g=1.,pan=0.): s.M.put(x,t,g,pan=pan)
    def bell(s,f,d,t,g=.1): q=T(d); s.put(sum(np.sin(2*np.pi*f*r*q)*a*np.exp(-q*k) for r,a,k in((1,1,5),(2.76,.5,9),(5.4,.25,16)))*g,t)
    def paper(s,t,d,g=.10): x=band(s.M.noise(d),1400,6500); s.put(x*np.sin(np.pi*T(d)[:len(x)]/d)**.7*g,t)
    def thump(s,t,g=1.): s.put(band(s.M.noise(.16),180,1600)*np.exp(-T(.16)*38)*.9*g,t); s.put(s.M.click(.35*g),t)
    def click(s,t,g=.3,pan=0.): s.put(s.M.click(g),t,pan=pan)
    def hiss(s,t,d,g=.1,lo=500,hi_=3500): x=band(s.M.noise(d),lo,hi_); s.put(x*np.sin(np.pi*T(d)[:len(x)]/d)**.5*g,t)
    def amb(s,lo,hi_,g,t0=0,d=None): d=d or s.dur-t0; s.M.put(band(s.M.noise(d),lo,hi_)*g,t0,fi=.05,fo=.05)
    def stop(s,t,d=.4): tapestop(s.M.mus,t,d)
    def done(s,p,mg=1.25,rv=.10): s.M.finish(p,mg,rv)
