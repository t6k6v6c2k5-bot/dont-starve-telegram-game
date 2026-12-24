"""New Year, third person: Kapi has never seen midnight."""
import subprocess,sys,os
import film
import ny
from ny import *
from kapi import *
sys.path.insert(0,'y3')
import tl
V=tl.V;SH_=['a','b','c','d','e','f','g','h'];CUT={k:c for k,c in zip(SH_,tl.CUT)};film.CUT=CUT;FULL=dict(a=[(V[1]+2.1,V[1]+3.1)],c=[(V[5]+1.3,V[5]+2.3)],f=[(V[12]+1.7,V[12]+2.75)],g=[(V[16]+1.7,V[16]+2.6)])
# ---- lip sync from the recorded lines
def envs():
    E={'K':np.zeros(int(tl.D*200)+400),'G':np.zeros(int(tl.D*200)+400)}
    for i,(w,s) in enumerate(zip(tl.WHO,V)):
        p=f'y3/vp/{i:02d}.mp3'
        if not os.path.exists(p):continue
        x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ar','8000','-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32);a=np.nonzero(np.abs(x)>.012)[0];x=x[a[0]:];n=len(x)//40;r=np.sqrt((x[:n*40].reshape(n,40)**2).mean(1));r=np.convolve(r,np.ones(9)/9,'same');r=np.clip(r/(np.percentile(r,92)+1e-6),0,1)**.8;j=int(s*200);E[w][j:j+n]=np.maximum(E[w][j:j+n],r[:len(E[w])-j])
    return E
ENV=envs()
def talk(t,w='K'):
    i=t*200;j=int(max(0,min(len(ENV[w])-2,i)));return float(ENV[w][j]+(ENV[w][j+1]-ENV[w][j])*(i-j))
def P(t,*k):          # keyed track: P(t,(t0,v0),(t1,v1),...) smooth
    for (a,x),(b,y) in zip(k[:-1],k[1:]):
        if t<b:u=S(a,b,t);return np.array(x,float)*(1-u)+np.array(y,float)*u if np.ndim(x) else x+(y-x)*u
    return np.array(k[-1][1],float) if np.ndim(k[-1][1]) else k[-1][1]
def bk(t,*ts):return blink(t,*ts)
def spring(t,t0,a=.12,f=3.2,d=5.):return a*math.exp(-d*(t-t0))*math.sin((t-t0)*2*math.pi*f) if t>t0 else 0
def breathe(t):return .02*math.sin(t*2.1)
def notable():
    for o in D.objects:
        if o.name.startswith('bx') and abs(o.location.y-.76)<.3 and o.location.z<.3 and abs(o.location.x)<.5:o.hide_render=True
class Cam:
    def __init__(s,f=3.2):s.o=camera((0,-1,.6),(0,1,.5),40,f,2.)
    def __call__(s,loc,look,lens,foc=None,t=0,shake=0):
        w=V3(.006*wob(t,1,.5),0,.006*wob(t,2,.5))+shake*V3(.02*math.sin(t*71),0,.02*math.sin(t*53));aim(s.o,tuple(np.array(loc)+w),tuple(np.array(look)+w*.6));s.o.data.lens=lens;s.o.data.dof.focus_distance=foc or math.dist(loc,look)
    @property
    def objs(s):return [s.o,(s.o.data,'lens'),(s.o.data.dof,'focus_distance')]
def keyl(at,p=13,side=-1,col=(1,.87,.72)):
    a=np.array(at);area(tuple(a+V3(side*.75,-1.05,.75)),tuple(a),.55,p,col);area(tuple(a+V3(-side*.8,.75,.7)),tuple(a),.35,p*.9,(1,.72,.45));area(tuple(a+V3(-side*1.,-.9,.1)),tuple(a),.7,p*.25,(.65,.8,1.))
    for q in D.lights:D.objects[q.name].visible_glossy=q.type=='AREA' and D.objects[q.name].location.y<0
def face(t,smile=.35,w='K',mx_=.62,**k):j=talk(t,w);return dict(jaw=mx_*j,smile=smile,wide=.25*j,**k)
UPD=[]
def actors(*L):          # (object, fn) evaluated right before each frame is rendered
    UPD.extend(L)
def flash(name='fw'):
    l=D.lights.new(name,'AREA');l.energy=0;l.size=1.4;o=link(D.objects.new(name,l));aim(o,(WX,YW+.5,1.5),(0,1.,.4));o.visible_glossy=False;return o
def fireworks():
    R=[];rng=np.random.default_rng(9);ic=np.array([(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)],float);T_=np.array([(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)])
    for k,(x,z,c) in enumerate(((-.25,2.05,(1.,.25,.12)),(.45,2.35,(.25,.55,1.)),(-.55,2.5,(1.,.7,.2)),(.15,2.2,(.3,1.,.35)),(.5,1.95,(1.,.3,.7)))):
        d=rng.normal(0,1,(150,3));d/=np.linalg.norm(d,axis=1,keepdims=True);q=np.concatenate([d*r_ for r_ in(1.,.86,.72)]);w=np.repeat([.030,.020,.012],150);v=(q[:,None]+ic[None]*w[:,None,None]).reshape(-1,3);t=(T_[None]+np.arange(len(q))[:,None,None]*6).reshape(-1,3);o=mesh('fwk',v,t,ledm(c,30.),smooth=False);o.location=(WX*2.0+x*1.6,YW+4.2,z);R.append(o)
    return R
def fwtick(R,p):
    for k,o in enumerate(R):x=p-.05-k*.24;x=x%1.25 if x>0 else -1;q=0. if x<0 or x>.95 else 1-(1-x/.95)**3;o.scale=((.62*q if q>0 else .0001),)*3
def confetti(n,seed,box_,cols=((.9,.1,.08),(.95,.65,.1),(.1,.5,.85),(.15,.7,.3),(.9,.3,.6))):
    rng=np.random.default_rng(seed);R=[]
    for k,c in enumerate(cols):
        m=n//len(cols);p=np.stack([rng.uniform(*box_[0],m),rng.uniform(*box_[1],m),rng.uniform(*box_[2],m)],1);a=rng.normal(0,1,(m,3));a/=np.linalg.norm(a,axis=1,keepdims=True);b=np.cross(a,rng.normal(0,1,(m,3)));b/=np.linalg.norm(b,axis=1,keepdims=True);a*=.011;b*=.007;R.append([c,p,a,b,rng.uniform(0,6.28,m)])
    return R
def confobj(R,flat=False):
    O=[]
    for c,p,a,b,ph in R:
        if flat:a=a*[1,1,0]/(np.linalg.norm(a[:,:2],axis=1,keepdims=True)+1e-6)*.011;b=np.stack([-a[:,1],a[:,0],0*a[:,0]],1)*.6
        v=np.stack([p-a-b,p+a-b,p+a+b,p-a+b],1).reshape(-1,3);O.append(mesh('conf',v,np.arange(len(v)).reshape(-1,4),solid('cf',c,.35,Coat_Weight=.4),smooth=False))
    return O
def star(parent=None,r=.075):
    m=solid('gold',(1.,.62,.12),.18,Metallic=1.,Emission_Color=(1.,.55,.12,1.),Emission_Strength=.35);pts=[]
    for i in range(10):a=math.pi/2+i*math.pi/5;q=r*(1 if i%2==0 else .46);pts.append((q*math.cos(a),0,q*math.sin(a)))
    v=pts+[(0,-r*.28,0),(0,r*.28,0)];t=[(i,(i+1)%10,10) for i in range(10)]+[((i+1)%10,i,11) for i in range(10)];return mesh('star',v,t,m,smooth=False,parent=parent)
# ------------------------------------------------ shots
def a():      # "I have never seen New Year" ... falls asleep standing and topples
    R=room(18);notable();nyc(.45);K=Kapi();c=Cam();keyl((0,1.05,.45));base=(.0,1.05,.016)
    t0=V[1]+1.55;fall=t0+1.05
    def k(t):
        sl=S(t0-.35,t0+.15,t);jerk=.0;f=0 if t<fall-.45 else min(1,((t-fall+.45)/.45)**2.2);bn=spring(t,fall,.10,3.5,6.);wake=S(V[2]-.35,V[2]-.05,t);sway=.05*math.sin((t-t0)*3.4)*sl*(1-f)
        g=(1-sl)
        wv=P(t,(V[0]-.2,0),(V[0]+.5,1),(V[0]+1.9,1),(V[0]+2.6,0))
        return dict(rot=(1.47*f*(-1) if False else (1.42*f+bn*(f>=1)),0,0) if False else (1.47*f+ (bn if f>=1 else 0),sway,0),hip=(0,(-1.25*f) if False else (1.45*f*-1),-.62*f),fL=(.6,-.0-1.45*f+1.35*f*1.0+.0,.26+.55*f) if f>0 else None,fR=(-.6,-1.45*f+1.35*f,.26+.55*f) if f>0 else None,tL=(1.47*f,0,0),tR=(1.47*f,0,0),
            lean=(.03*math.sin(t*2.1),0,.04*wob(t,2)),head=(-1.05*wake*f-.38*sl*(1-f)+.05*g*wob(t,3)-.10*talk(t)*0,.05*wob(t,4)*g+.10*sl*(1-f),.10*g*wob(t,5,.8)),
            face=face(t,.45*g+.05),lid=(max(.10*g,bk(t,1.6,3.0) if sl<.1 else 0,sl*(1-.62*wake)),.0+.1*wake),brow=(.45*g*wv-.2*wake,.0),eyes=(.05*wob(t,6),0),
            hL=(1.75+.25*wv,.75*wv+.25,1.75+.95*wv+.12*wob(t,7,1.2)*wv) if f<=0 else (1.9,-.75*f-.2,1.75-.95*f+0),hR=(-1.75-.15*wv,.65*wv+.25,1.75+.55*wv+.12*wob(t,8,1.2)*wv) if f<=0 else (-1.9,-.75*f-.2,1.75-.95*f))
    K.root.location=base;K.root.rotation_euler=(0,0,math.pi)
    def u(t):
        tick(R,t,18.0);z=S(0,V[1]+1.,t);dn=S(fall-.35,fall+.12,t);kn=.5*math.exp(-((t-fall)/.10)**2) if t>fall-.05 else 0;up=S(V[2]-.7,V[2]+.1,t)
        c(P(t,(0,(.10,-.62,.55)),(V[1]+1.,(.05,-.28,.55)),(fall+.1,(.04,-.42,.42)),(V[2],(.0,-.30,.50))),P(t,(0,(0,1.05,.42)),(V[1]+1.,(0,1.05,.50)),(fall+.1,(0,1.15,.22)),(V[2],(0,1.25,.20))),42,None,t,kn)
    actors((K,k));return u,c.objs+robjs(R)
def b():      # the plan: do not blink
    R=room(19);notable();nyc(.45);K=Kapi();c=Cam(2.4);keyl((0,1.05,.5),11);s=V[3]
    def k(t):
        w=S(s+2.05,s+2.3,t);tr=w*(.03*math.sin(t*47)+.02*math.sin(t*61));return dict(head=(.03+.05*w,.0+tr*.4,.12*(1-w)*math.sin(t*1.7)+tr*.3),lean=(.05*(1-w),0,0),hoff=(0,.10*w,0),face=dict(jaw=.62*talk(t),smile=.6*(1-w)-.12*w,wide=.2*w),lid=(P(t,(s-.4,.22),(s,.12),(s+2.05,.10),(s+2.25,-.32)),-.0-.0*w),brow=(P(t,(s,.1),(s+2.0,.3),(s+2.25,1.05)),0),eyes=(tr*.5,0),
            hL=P(t,(s-.2,(1.75,.3,1.7)),(s+.35,(1.15,1.35,3.1)),(s+1.8,(1.15,1.35,3.1)),(s+2.3,(1.35,.9,2.3))),hR=(-1.75,.3,1.7),wL=(0,0,0),sq=.05*spring(t,s+2.1,1,3,4))
    K.root.location=(0,1.05,.016);K.root.rotation_euler=(0,0,math.pi)
    def u(t):tick(R,t,19.);z=S(s+1.7,s+3.6,t);c((.0,-.10+.34*z,.56),(0,1.05,.47+.03*z),42,None,t)
    actors((K,k));return u,c.objs+robjs(R)
def cc():     # the bird becomes the star
    R=room(20);notable();nyc(.45);K=Kapi();c=Cam(3.);TX,TY,TZ=R['tree'];B=bird();B['root'].scale=(1.5,)*3;kp=V3(.42,2.0,.016);keyl((.45,1.95,.5),11);area((.2,1.2,1.9),(TX,TY,1.95),.4,8,(1,.86,.66));K.root.location=tuple(kp);yaw=math.pi+.35;K.root.rotation_euler=(0,0,yaw);th=V[5]+1.45;land=th+.62
    Mr=lambda t:Matrix.Translation(kp)@Euler((0,0,yaw+turn(t))).to_matrix().to_4x4()
    turn=lambda t:1.75*S(V[5]+.55,V[5]+1.1,t)
    def k(t):
        cr=S(V[5]+.95,th-.08,t)*(1-S(th-.08,th+.08,t));ext=S(th-.10,th+.06,t)*(1-S(land+.3,land+.8,t));bnc=.06*math.sin(t*2.2)
        h=P(t,(V[4]-.2,(.42,1.55,2.35)),(V[5]-.1,(.42,1.55,2.35)),(V[5]+.5,(.42,1.65,2.95)),(V[5]+1.0,(.42,1.45,2.6)),(th-.09,(.42,1.30,1.75)),(th+.05,(.55,1.25,5.0)),(land+.3,(.75,.9,4.6)),(land+.9,(1.4,.6,1.9)))
        up=S(th+.05,land,t);return dict(yaw=turn(t),hip=(0,0,-.38*cr+.20*ext+bnc*.1),fL=(.6,0,.26+.0*ext),lean=(.10-.18*ext-.12*up,0,0),head=(-.10*(t<V[5])+.42*up+.10*S(V[5]+.6,V[5]+1.,t),.06*wob(t,1),.12*wob(t,2)*(1-up)),face=dict(jaw=.62*talk(t)+.18*S(land,land+.1,t),smile=.25+.6*S(V[5],V[5]+.3,t),wide=0),lid=(max(.12-.10*up,bk(t,V[4]+.9,V[5]+.5)),0),brow=(-.1+.7*S(V[5]-.1,V[5]+.2,t),.18*(1-S(V[5]-.2,V[5]+.1,t))),hL=h*V3(1,1,1),hR=h*V3(-1,1,1),wL=(0,0,.3),wR=(0,0,-.3))
    def u(t):
        tick(R,t,20.3);
        if t<th:
            K.pose(**k(t));a=(K.wL[2]+K.wR[2])/2*.1;p=Mr(t)@Vector((a[0],a[1],a[2]-.005));B['root'].location=p;B['root'].rotation_euler=(0,.06*math.sin(t*3),yaw+turn(t))
        else:
            q=min(1,(t-th)/(land-th));K.pose(**k(th));a=(K.wL[2]+K.wR[2])/2*.1;p=Mr(th)@Vector(a.tolist());e=Vector((TX,TY,TZ-.085));B['root'].location=p.lerp(e,q)+Vector((0,0,.62*4*q*(1-q)*.45));B['root'].rotation_euler=(0,2*math.pi*q+spring(t,land,.35,2.5,3.5),yaw+1.75*(1-q)+.15)
        B['head'].rotation_euler=(.1*math.sin(t*1.7),.35*S(land+.5,land+.6,t),.4*math.sin(t*1.3)*(t<th));B['jaw'].rotation_euler=(-.35*max(0,math.sin((t-land)*20))*(land+.35<t<land+.8),0,0)
        z=S(th-.15,land+.1,t);c(P(t,(V[4]-.3,(.10,.62,.52)),(V[5]+.6,(.16,.70,.55)),(land,(-.10,.10,1.05)),(land+1.4,(.05,.45,1.45))),P(t,(V[4]-.3,(.42,2.0,.42)),(V[5]+.6,(.44,2.0,.45)),(land,(.86,2.3,1.42)),(land+1.4,(.98,2.5,1.85))),P(t,(V[5]+.6,40),(land,34),(land+1.4,46)),None,t)
    actors((K,k,True));return u,c.objs+robjs(R)+[B['root'],B['head'],B['jaw']]
def d():      # by the window: he sent a turtle
    R=room(21);notable();nyc(.45);K=Kapi();c=Cam(3.);bxm((WX+.05,YW-.36,.21),(3.4,2.4,2.1),.12,wood('stool',(.22,.09,.035)));K.root.location=(WX+.05,YW-.36,.432);keyl((WX,YW-.36,.95),9,1);s=V[7]
    def k(t):q=S(s-.55,s-.10,t);return dict(head=(.04+.03*wob(t,1),.04*wob(t,2)+.08*q,.30*wob(t,4,.5)*(1-q)+.85*q),lean=(0,0,.25*q),face=dict(jaw=.6*talk(t),smile=.15-.35*q),lid=(max(.14+.34*q,bk(t,V[6]+1.0,s-.35)),.06*q),brow=(.3-.5*q,0),eyes=(.25*q,0),hL=(1.45,.75,1.75),hR=(-1.0,1.55,2.75) if False else (-1.45,.8,1.75))
    def yw(t):return math.pi-1.0+.0*t
    K.root.rotation_euler=(0,0,math.radians(118))
    def u(t):tick(R,t,21.);z=S(s-.6,s+1.6,t);c((WX+1.02-.12*z,YW-1.42+.18*z,1.02),(WX+.06,YW-.32,.93+.02*z),42,None,t)
    actors((K,k));return u,c.objs+robjs(R)
def dress(root):pass
def e():      # knock, Gena the Santa
    R=room(22);notable();nyc(.45);K=Kapi();G=Gena();c=Cam(3.2);keyl((-.15,1.05,.5),13);kn=V[8]-.75
    K.root.location=(-.34,1.05,.016);K.root.rotation_euler=(0,0,math.pi+.45);x0,x1=1.35,.30;a0,a1=V[8]+.75,V[9]-.05
    def k(t):
        j=sum(math.exp(-((t-x)/.05)**2) for x in(kn,kn+.27,kn+.54));q=S(V[9]-.6,V[9]-.1,t);r=S(V[11]+.6,V[11]+.9,t);return dict(hip=(0,0,.05*j),head=(.10+.20*q+.02*wob(t,1),.12*S(V[10]-.1,V[10]+.2,t)*(1-r),(.55*S(kn+.1,kn+.35,t))+.05*wob(t,2)-.75*r*S(V[11]+1.0,V[11]+1.3,t)),lean=(0,0,.15*S(kn+.3,kn+.6,t)),face=dict(jaw=.6*talk(t),smile=.1+.25*q*(t<V[10]-.2)-.25*r),lid=(max(P(t,(kn-.1,.14),(kn+.05,-.12),(V[8]+.5,.05),(V[11]+.9,.05),(V[11]+1.2,.48)),bk(t,V[9]+.8,V[11]+.3)),.05*r),brow=(P(t,(kn-.1,.1),(kn+.05,.9),(V[8]+1,.5),(V[10],.2),(V[11]+1.2,-.3)),-.10*S(V[10]-.2,V[10],t)),eyes=(.15*q*(1-r),.10*q*(1-r)),hL=(1.7,.35,1.75),hR=P(t,(V[10]-.2,(-1.7,.35,1.75)),(V[10]+.15,(-1.35,1.5,2.9)),(V[10]+1.1,(-1.35,1.5,2.9)),(V[10]+1.6,(-1.7,.35,1.75))))
    G.root.rotation_euler=(0,0,math.pi-.55)
    def ph(t):return (t-a0)/(a1-a0)
    def g(t):
        p=min(1,max(0,ph(t)));w=p*3*2*math.pi*(0<p<1);on=float(0<p<1);l=lambda s:(s*.6,.55*math.sin(w+(0 if s>0 else math.pi))*on,.26+.40*max(0,math.cos(w+(0 if s>0 else math.pi)))*on);gr=S(V[11]-.35,V[11]-.05,t)
        return dict(hip=(0,0,.10*abs(math.sin(w))*on+.03*math.sin(t*2)),rot=(0,.10*math.sin(w)*on+.09*math.sin(t*1.6)*gr,0),fL=l(1),fR=l(-1),lean=(.0,0,.10*math.sin(w)*on),head=(-.16+.03*wob(t,5)-.05*gr,.08*math.sin(t*1.5)*gr,-.10+.05*wob(t,6)),face=dict(jaw=.75*talk(t,'G')+.03,smile=.7-.9*gr),lid=(max(.18+.22*gr,bk(t,V[9]-.2,V[10]+.9,V[11]+1.35)),.05+.1*gr),brow=(.35*(1-gr),.1*gr),eyes=(-.15,-.15),hL=P(t,(V[9]-.2,(1.9,.5,1.9)),(V[9]+.2,(2.3,1.0,3.3)),(V[9]+1.,(2.3,1.0,3.3)),(V[9]+1.6,(1.9,.6,1.9)),(V[11]-.2,(1.9,.6,1.9)),(V[11]+.2,(.75,1.65,2.0))),hR=P(t,(V[9]-.2,(-1.9,.5,1.9)),(V[9]+.2,(-2.3,1.0,3.3)),(V[9]+1.,(-2.3,1.0,3.3)),(V[9]+1.6,(-1.9,.6,1.9)),(V[11]-.2,(-1.9,.6,1.9)),(V[11]+.2,(-.75,1.65,2.0))))
    def u(t):
        tick(R,t,22.);p=S(a0,a1,t)*.4+.6*min(1,max(0,ph(t)));G.root.location=(lerp(x0,x1,p),1.18,.016);j=sum(math.exp(-((t-x)/.05)**2) for x in(kn,kn+.27,kn+.54))
        z=S(V[8]+.9,V[9],t);c(P(t,(CUT['e'][0],(-.35,-.10,.55)),(V[8]+.8,(-.32,-.05,.55)),(V[9]+.1,(-.05,-.98,.60)),(CUT['e'][1],(-.03,-.72,.60))),P(t,(CUT['e'][0],(-.32,1.05,.46)),(V[8]+.8,(-.30,1.05,.47)),(V[9]+.1,(-.02,1.1,.47)),(CUT['e'][1],(-.01,1.1,.50))),40,None,t,.25*j)
    actors((K,k),(G,g));return u,c.objs+robjs(R)+[G.root]
def f():      # the gift: a mandarin. Behind him: a mountain of mandarins
    R=room(22,table=True);nyc(.45);K=Kapi();G=Gena();c=Cam(3.2);keyl((-.1,1.3,.5),13);notable();rng=np.random.default_rng(6)
    m0=mandarin(None,.040);m0.location=(0,-3,0)
    KX=V3(-.36,1.15,.016);K.root.location=tuple(KX);kyaw=math.pi+.50;K.root.rotation_euler=(0,0,kyaw);G.root.location=(.32,1.25,.016);G.root.rotation_euler=(0,0,math.pi-.62)
    # the mountain
    src=[o for o in m0.children_recursive if o.type=='MESH'];pl=[];r=.040;cx,cy=-1.02,2.12
    for lv in range(8):
        n=max(1,int(26*(1-lv/8)**1.6)+ (lv<7));R_=.46*(1-lv/8.2)
        for i in range(n):
            q=math.sqrt((i+.5)/n)*R_;an=i*2.39996+lv;pl.append((cx+q*math.cos(an),cy+q*math.sin(an)*.8,.016+r*.86+lv*r*1.40))
    for x,y,z in pl:
        M_=Matrix.Translation((x,y,z))@Euler((rng.uniform(-.7,.7),rng.uniform(-.7,.7),rng.uniform(0,6))).to_matrix().to_4x4()
        for o in src:n=D.objects.new('mt',o.data);C.scene.collection.objects.link(n);n.matrix_world=M_@m0.matrix_world.inverted()@o.matrix_world if False else M_@Matrix.Translation(o.location)@o.rotation_euler.to_matrix().to_4x4()
    gf=gift((0,0,0),.62,((.60,.03,.04),(.85,.62,.20)),0.);s=V[12];gv=s+.55;op=s+1.75;pop=op+.28;hd=pop+.62
    def k(t):
        q=S(gv+.1,gv+.6,t);o=S(op,op+.2,t);d_=S(op+.35,op+.75,t)*0;lk=S(pop,pop+.1,t);h=P(t,(gv-.1,(1.7,.4,1.8)),(gv+.45,(.78,1.75,2.15)),(op-.05,(.78,1.75,2.15)),(op+.15,(1.35,1.45,2.9)),(V[13]+.2,(1.35,1.45,2.9)),(V[13]+.6,(1.6,.7,2.2)));h2=P(t,(gv-.1,(-1.7,.4,1.8)),(gv+.45,(-.78,1.75,2.15)),(op+.5,(-.78,1.75,2.15)),(V[13]+.2,(-1.35,1.45,2.9)),(V[13]+.6,(-1.6,.7,2.2)))
        jw=max(.62*talk(t),.45*S(op,op+.15,t)*(1-S(V[13]-.2,V[13],t)));sq=-.10*math.exp(-((t-hd)/.07)**2);return dict(sq=sq,head=(.12*(t<gv)-.28*q*(1-S(op+.1,pop+.1,t))+.30*S(pop,pop+.2,t)*(1-S(hd-.1,hd+.05,t))+.04*S(hd,hd+.3,t),.03*wob(t,1),.05*wob(t,2)-.35*S(V[13]-.1,V[13]+.2,t)*0),lean=(.0,0,0),face=dict(jaw=jw,smile=.4+.6*S(op,op+.2,t)),lid=(max(.08-.2*S(op,op+.2,t)*(1-S(V[13]+.2,V[13]+.6,t)),bk(t,gv+.2,hd+.02,V[13]+1.1)),0),brow=(.2+.7*S(op,op+.2,t),0),eyes=(.05,-.12*q*(1-lk)),hL=h,hR=h2,wL=(0,0,.35),wR=(0,0,-.35))
    def g(t):
        w=S(s-.1,gv+.3,t)*(1-S(gv+.6,gv+1.1,t));h=P(t,(s-.4,(.95,1.55,1.9)),(gv,(.95,1.9,2.0)),(gv+.45,(.95,2.05,2.0)),(gv+1.,(1.8,.6,1.9)));pr=S(V[13]+.2,V[13]+.6,t);return dict(head=(-.14-.06*w,.0+.06*wob(t,3)*pr,-.05+.04*wob(t,5)+.42*pr*S(V[13]+1.,V[13]+1.5,t)),lean=(-.06*w,0,0),hip=(0,0,.03*math.sin(t*2)),face=dict(jaw=.7*talk(t,'G')+.02,smile=.7),lid=(max(.20,bk(t,s+.4,op+.6,V[13]+.5,V[13]+1.35)),.05),brow=(.3+.3*pr,0),eyes=(-.12+.5*pr*S(V[13]+1.,V[13]+1.4,t),-.15),hL=h,hR=h*V3(-1,1,1),wL=(0,0,.35),wR=(0,0,-.35))
    MK=Matrix.Translation(KX)@Euler((0,0,kyaw)).to_matrix().to_4x4();MG=lambda:Matrix.Translation(G.root.location)@G.root.rotation_euler.to_matrix().to_4x4()
    def u(t):
        tick(R,t,22.);K.pose(**k(t));kw=MK@Vector(((K.wL[2]+K.wR[2])/2*.1).tolist());hm=MK@Matrix.Translation((K.hM[1]*.1).tolist())@Matrix(K.hM[0].tolist()).to_4x4();G.pose(**g(t));gw=MG()@Vector(((G.wL[2]+G.wR[2])/2*.128).tolist());q=S(gv+.1,gv+.5,t);kw0=MK@Vector((0,.262,.235)) ;p=gw.lerp(kw0,q);hold=t>op;gf['root'].location=p+Vector((0,0,.0));gf['root'].rotation_euler=(0,0,lerp(math.pi-.62,kyaw,q));o=S(op,op+.25,t)
        gf['lid'].location=(.075*o,.0,.057+.05*math.sin(math.pi*min(1,o*.8))-.02*o);gf['lid'].rotation_euler=(0,1.35*o,.2*o)
        top=hm@Vector((0,.005,.158));a=p+Vector((0,0,.05));v=(t-pop)/(hd-pop)
        if v<0:m0.location=a if t>op-.1 else (0,-3,0);
        elif v<1:m0.location=a.lerp(top,v)+Vector((0,0,.30*4*v*(1-v)*.62));m0.rotation_euler=(5*(1-v),0,0)
        else:m0.location=top;m0.rotation_euler=(hm.to_euler().x,hm.to_euler().y,.3)
        pn=S(V[13]+.55,V[13]+1.5,t);c(P(t,(s-.5,(.02,-.85,.62)),(op,(-.10,-.22,.64)),(V[13]+.5,(-.08,-.20,.66)),(V[13]+1.6,(-.04,-1.45,.82))),P(t,(s-.5,(-.02,1.15,.48)),(op,(-.18,1.15,.50)),(V[13]+.5,(-.24,1.15,.54)),(V[13]+1.6,(-.34,1.45,.46))),40,1.8 if False else None,t)
    actors((K,k,True),(G,g,True));return u,c.objs+robjs(R)+[gf['root'],gf['lid'],m0]
def gg():     # one minute to midnight
    R=room(24);notable();nyc(.45);K=Kapi();G=Gena();B=bird();B['root'].scale=(1.5,)*3;MKY=monkey();MKY['root'].scale=(1.7,)*3;c=Cam(3.4);keyl((0,1.7,.5),13);s=V[16];mid=s+1.75;fl=flash();CF=confetti(500,3,((-.9,.9),(.9,2.6),(1.7,3.0)));co=confobj(CF);m0=mandarin(None,.040)
    K.root.location=(.0,1.55,.016);K.root.rotation_euler=(0,0,math.pi);G.root.location=(.50,2.02,.016);G.root.rotation_euler=(0,0,math.pi-.25);FW=fireworks()
    def k(t):
        q=S(V[14]-.2,V[14]+.2,t);tn=S(V[14]+1.6,V[15]+.3,t)*(1-S(s-.1,s+.1,t));tr=tn*(.05*math.sin(t*43)+.03*math.sin(t*59));cl=S(s+1.0,s+1.18,t);sl=S(s+1.35,s+1.85,t);sn=.02*math.sin((t-s)*3.2)*sl
        tw=.55*max(0,math.sin(t*9))*max(0,math.sin(t*3.7))*tn
        return dict(sq=.0+sn,head=(.04-.42*sl+tr*.3,.14*sl+tr*.5,tr*.4+.05*wob(t,1)*(1-tn)),lean=(-.06*sl,0,0),face=dict(jaw=.62*talk(t),smile=.7*(1-tn)*(1-sl)-.15*tn+.15*sl,wide=.25*tn),lid=((max(P(t,(V[14]+1.4,.10),(V[14]+2.,-.30)) if t<s-.1 else P(t,(s-.1,-.30),(s+.4,.12)),cl),.0),(max(P(t,(V[14]+1.4,.10),(V[14]+2.,-.30)) if t<s-.1 else P(t,(s-.1,-.30),(s+.4,.12)),cl,tw),.0)),brow=(P(t,(V[14]+1.4,.3),(V[14]+2.,1.05),(s-.1,1.05),(s+.4,.3),(s+1.3,-.1)),0),eyes=(tr,0),hL=P(t,(V[14]-.1,(1.75,.3,1.75)),(V[14]+.3,(1.6,1.0,2.7)),(V[14]+1.6,(1.2,1.2,2.5)),(s+1.3,(1.2,1.1,2.4)),(s+1.8,(1.75,.25,1.65))),hR=P(t,(V[14]-.1,(-1.75,.3,1.75)),(V[14]+.3,(-1.6,1.0,2.7)),(V[14]+1.6,(-1.2,1.2,2.5)),(s+1.3,(-1.2,1.1,2.4)),(s+1.8,(-1.75,.25,1.65))))
    def g(t):
        p=max(0,t-mid);hp=abs(math.sin(p*7.))*S(mid,mid+.05,t);cn=S(V[15]-.2,V[15]+.1,t);return dict(hip=(0,0,1.1*hp),fL=(.6,0,.26+1.0*hp),fR=(-.6,0,.26+1.0*hp),head=(-.10+.12*S(mid,mid+.2,t),0,.15*(1-cn)*wob(t,3)),face=dict(jaw=max(.75*talk(t,'G'),.8*S(mid,mid+.1,t)),smile=.8),lid=(max(.16,bk(t,V[14]+.7,V[15]+1.4)),.0),brow=(.4,0),hL=P(t,(V[15]-.2,(1.8,.6,1.9)),(V[15]+.1,(1.7,1.2,3.0)),(mid-.1,(1.7,1.2,3.0)),(mid+.1,(2.0,.5,4.9))),hR=P(t,(mid-.1,(-1.8,.6,1.9)),(mid+.1,(-2.0,.5,4.9))))
    KM=Matrix.Translation((.0,1.55,.016))@Euler((0,0,math.pi)).to_matrix().to_4x4()
    def u(t):
        tick(R,t,23+59/60+min(.0,(t-mid)/60/15.) if t<mid else 24.);p=max(0,t-mid);R['mh'].rotation_euler=(0,2*math.pi*(59.0+min(1,max(0,(t-V[14])/(mid-V[14]))))/60-R['mh0'],0);R['hh'].rotation_euler=(0,2*math.pi*(-.003+0)-R['hh0'],0)
        K.pose(**k(t));hm=KM@Matrix.Translation((K.hM[1]*.1).tolist())@Matrix(K.hM[0].tolist()).to_4x4();m0.location=hm@Vector((0,.005,.158));m0.rotation_euler=hm.to_euler()
        hp=abs(math.sin(p*8+1))*(p>0);B['root'].location=(.32,1.45,.016+.16*hp);B['root'].rotation_euler=(0,0,math.pi-.2);B['head'].rotation_euler=(0,.2*math.sin(t*2),.3*math.sin(t*1.1));B['jaw'].rotation_euler=(-.35*max(0,math.sin(t*20))*(p>0),0,0);hp=abs(math.sin(p*6.5+2))*(p>0);MKY['root'].location=(-.44,1.75,.016+.22*hp);MKY['root'].rotation_euler=(0,0,math.pi+.3);MKY['head'].rotation_euler=(.05*math.sin(t*2),.1*math.sin(t*1.7),.3*math.sin(t*1.2))
        for i,o in enumerate(co):o.location=(.05*math.sin(t*3+i),0,(1.4 if p<=0 else .0)-.75*p);o.rotation_euler=(0,.05*math.sin(t*2+i),0)
        x=(p*2.6)%1;kf=int(p*2.6)%4;fl.data.energy=(260*math.exp(-x*4.) if p>0 else 0);fl.data.color=((1,.45,.3),(.45,.7,1.),(1.,.8,.35),(.6,1.,.55))[kf]
        fwtick(FW,p)
        c(P(t,(CUT['g'][0],(.0,-.30,.62)),(V[14]+1.6,(.0,-.10,.60)),(V[15]+.2,(.0,.42,.60)),(s-.05,(.0,.62,.58)),(s+1.2,(.0,.60,.58)),(mid+.15,(-.04,-.85,.70))),P(t,(CUT['g'][0],(.02,1.8,.80)),(V[14]+1.6,(.02,1.8,.75)),(V[15]+.2,(.0,1.55,.50)),(s+1.2,(.0,1.55,.49)),(mid+.15,(-.10,1.8,.70))),P(t,(V[14]+1.6,34),(V[15]+.2,42),(s+1.2,44),(mid+.15,33)),P(t,(CUT['g'][0],1.75),(V[14]+1.6,1.55),(V[15]+.2,1.0),(s+1.2,.86),(mid+.15,2.1)),t)
    actors((K,k,True),(G,g));return u,c.objs+robjs(R)+[B['root'],B['head'],B['jaw'],MKY['root'],MKY['head'],m0]+FW+co+[(fl.data,'energy'),(fl.data,'color')]
def h():      # morning
    R=room(8,True);notable();comp((3.,14.),(1.,.92,.80),.05,.22,1.6,.7,sky=1.);K=Kapi();G=Gena();B=bird();B['root'].scale=(1.5,)*3;MKY=monkey();MKY['root'].scale=(1.7,)*3;T=turtle();T['root'].scale=(1.9,)*3;st=star(T['root'],.075);st.location=(0,-.005,.112);st.rotation_euler=(0,-.10,math.pi/2+.15);c=Cam(3.6);area((-.7,-.3,1.3),(0,1.2,.4),.6,24,(1,.95,.88));m0=mandarin(None,.040)
    confobj([[c_,p*[1,1,0]+[0,0,.0185],a_,b_,h_] for c_,p,a_,b_,h_ in confetti(420,5,((-1.4,1.4),(.0,2.6),(0,1)))],True)
    K.root.location=(-.12,1.25,.016);K.root.rotation_euler=(0,0,math.pi);G.root.location=(.62,1.62,.016);G.root.rotation_euler=(0,0,math.pi-.35);s=V[17];sl2=V[21]+1.75
    def k(t):
        w=S(s-.55,s-.2,t);lk=S(V[18]-.1,V[18]+.25,t)*(1-S(V[19]-.25,V[19]+.05,t));tt_=S(V[20]-.5,V[20]-.15,t)*(1-S(V[21]-.1,V[21]+.3,t));z=S(sl2,sl2+.4,t);sn=.02*math.sin(t*3.1)*(1-w)
        return dict(sq=sn,head=(-.40*(1-w)+.02*wob(t,1)-.16*tt_-.38*z,.14*(1-w)-.05*tt_,.42*lk-.62*tt_+.04*wob(t,2)),lean=(-.05*(1-w),0,.12*lk-.18*tt_),face=dict(jaw=.62*talk(t),smile=.2+.55*w*(1-S(V[18],V[18]+.3,t))+.35*S(V[19]-.1,V[19]+.2,t)*(1-z)),lid=(max(P(t,(s-.6,1.),(s-.25,-.05),(s+1.,.08),(V[18]+.9,.08),(V[18]+1.2,.42),(V[20]-.4,.35),(V[20]-.1,-.05),(V[21],.30)),bk(t,V[18]+.3,V[20]+.9),z),.0),brow=(P(t,(s-.6,-.1),(s-.2,.7),(V[18]+.9,.5),(V[18]+1.2,-.25),(V[20]-.3,-.2),(V[20]-.1,.8),(V[21],.0)),0),eyes=(.2*lk-.25*tt_,-.15*tt_),
            hL=P(t,(s-.4,(1.75,.25,1.65)),(s,(2.0,.7,3.2)),(s+1.1,(2.0,.7,3.2)),(s+1.6,(1.75,.3,1.75)),(V[19]-.2,(1.75,.3,1.75)),(V[19]+.1,(1.7,.9,2.6)),(V[19]+1.2,(1.7,.9,2.6)),(V[19]+1.6,(1.75,.3,1.75))),hR=P(t,(s-.4,(-1.75,.25,1.65)),(s,(-2.0,.7,3.2)),(s+1.1,(-2.0,.7,3.2)),(s+1.6,(-1.75,.3,1.75)),(V[20]-.1,(-1.75,.3,1.75)),(V[20]+.2,(-1.6,1.1,2.3)),(V[20]+1.4,(-1.6,1.1,2.3)),(V[21],(-1.75,.3,1.75))))
    def g(t):    # sits on the floor, exhausted
        w=S(V[18]-.35,V[18]-.05,t)*(1-S(V[19]+.6,V[19]+1.0,t));b=.03*math.sin(t*1.9);return dict(hip=(0,-.2,-.88+b*.5),rot=(.16,0,0),fL=(.80,1.40,.40),fR=(-.80,1.40,.40),tL=(.95,0,-.25),tR=(.95,0,.25),head=(-.42+.36*w+b,.16*(1-w),.28*w),face=dict(jaw=.75*talk(t,'G')+.05*(1-w)*(1+math.sin(t*1.9)),smile=.1),lid=(lerp(1.,.50,w),.1*w),brow=(-.2+.2*w,.0),eyes=(.1,0),hL=(1.7,.8,.75),hR=(-1.7,.8,.75))
    GM=lambda:Matrix.Translation(G.root.location)@G.root.rotation_euler.to_matrix().to_4x4()
    KM=Matrix.Translation(K.root.location)@Euler((0,0,math.pi)).to_matrix().to_4x4()
    def u(t):
        tick(R,t,8.+7/60);K.pose(**k(t));hm=KM@Matrix.Translation((K.hM[1]*.1).tolist())@Matrix(K.hM[0].tolist()).to_4x4();m0.location=hm@Vector((0,.005,.158));m0.rotation_euler=hm.to_euler()
        MKY['root'].location=(.30,1.58,.016);MKY['root'].rotation_euler=(-.15,.25,math.pi+.5);MKY['head'].rotation_euler=(-.45+.02*math.sin(t*1.7),.35,0);B['root'].location=(-.52,1.62,.016);B['root'].rotation_euler=(0,.0,math.pi+.4);B['head'].rotation_euler=(-.5+.02*math.sin(t*2),.2,.5)
        w=V[20]-1.55;x=lerp(-1.05,-.25,min(1,max(0,(t-w)/5.2)));T['root'].location=(x,.80,.040+.004*abs(math.sin(t*5)));T['root'].rotation_euler=(.02*math.sin(t*5),.035*math.sin(t*5+1),-math.pi/2-.25);T['head'].rotation_euler=(.10,0,-.6*S(V[21]-.4,V[21],t))
        c(P(t,(CUT['h'][0],(.12,-1.0,.62)),(s-.2,(.10,-.85,.62)),(V[19]+1.2,(.10,-.62,.60)),(V[20]+.2,(-.16,-.72,.48)),(CUT['h'][1],(-.12,-.45,.50))),P(t,(CUT['h'][0],(.16,1.3,.42)),(V[19]+1.2,(.16,1.3,.43)),(V[20]+.2,(-.18,1.2,.33)),(CUT['h'][1],(-.14,1.2,.40))),P(t,(CUT['h'][0],35),(V[19]+1.2,38),(V[20]+.2,38),(CUT['h'][1],42)),None,t)
    actors((K,k,True),(G,g));return u,c.objs+robjs(R)+[MKY['root'],MKY['head'],B['root'],B['head'],T['root'],T['head'],m0]
SHOTS=dict(a=a,b=b,c=cc,d=d,e=e,f=f,g=gg,h=h)
def patch(shot,f0,f1,i,n,out,yaw0,only):   # re-render only the talking heads on in-between frames
    from film import FPS
    import time as tm,json
    from bpy_extras.object_utils import world_to_camera_view as wv
    r=C.scene.render;W_,H_=r.resolution_x,r.resolution_y;J=[]
    def dv(f,w):return max(abs(talk((f+1)/FPS,w)-talk((f-1)/FPS,w)),2*abs(talk(f/FPS,w)-.5*(talk((f+1)/FPS,w)+talk((f-1)/FPS,w))))
    for f in range(f0+1,f1-1):
        if os.path.exists(f'{out}/{f:05d}.png'):continue
        w=[A_ for A_ in UPD if dv(f,'G' if isinstance(A_[0],Gena) else 'K')>.08]
        if w:J.append((f,w))
    print('PATCH',shot,len(J),flush=True);os.makedirs(out+'p',exist_ok=True)
    if only:J=[j for j in J if j[0]>=int(only[0])][:1]
    for f,w in J[i::n]:
        p=f'{out}p/{f:05d}.png'
        if os.path.exists(p):continue
        t0=tm.time();C.scene.frame_set(f);t=f/FPS
        for A_ in UPD:
            fn=lambda q,A_=A_:{k:v for k,v in A_[1](q).items() if k!='yaw' and v is not None};A_[0].set(t,fn);y=A_[1](t).get('yaw')
            if y is not None:A_[0].root.rotation_euler.z=yaw0[id(A_[0])]+y
        C.view_layer.update();P_=[]
        for A_ in w:
            K_=A_[0];R_,h_=K_.hM;M=K_.root.matrix_world;g_=isinstance(K_,Gena)
            for x in(-1.75,1.75):
                for yy in(-1.3,2.9 if g_ else 1.8):
                    for z in(-2.6 if g_ else -2.35,.9 if g_ else 1.1):v=wv(C.scene,C.scene.camera,M@Vector((R_@np.array([x,yy,z])+h_).tolist()));P_.append((v.x,v.y))
        P_=np.array(P_);a,b=np.clip(P_.min(0)-.02,0,1),np.clip(P_.max(0)+.02,0,1)
        if b[0]-a[0]<.02 or b[1]-a[1]<.02:continue
        r.use_border=True;r.use_crop_to_border=False;r.border_min_x,r.border_min_y=a;r.border_max_x,r.border_max_y=b;r.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True)
        json.dump([a[0]*W_,(1-b[1])*H_,b[0]*W_,(1-a[1])*H_],open(p[:-4]+'.json','w'));os.replace(p+'.tmp.png',p);print('PT',shot,f,round((b[0]-a[0])*(b[1]-a[1]),2),round(tm.time()-t0,1),flush=True)
def go3():
    from film import FPS
    a_=sys.argv;shot=a_[1];w=int(a_[2]);spp=int(a_[3]);out=a_[4];ts=a_[5:];import time as tm;reset(w,w*16//9,spp);t0=tm.time();u,ob=SHOTS[shot]();f0,f1=bake(shot,u,ob);C.scene.render.use_motion_blur=True;os.makedirs(out,exist_ok=True)
    yaw0={id(A_[0]):A_[0].root.rotation_euler.z for A_ in UPD}
    if ts[0]=='patch':return patch(shot,f0,f1,int(ts[1]),int(ts[2]),out,yaw0,ts[3:])
    if ts[0]=='plan':
        i,n=int(ts[1]),int(ts[2]);F=FULL.get(shot,[]);fr=[f for f in range(f0,f1) if f%2==0 or f==f1-1 or f==f0 or F=='all' or any(p<=f/FPS<=q for p,q in F)][i::n]
    else:fr=[int(round(float(x)*FPS)) for x in ts]
    print('BUILD',shot,round(tm.time()-t0,1),flush=True)
    for f in fr:
        p=f'{out}/{f:05d}.png'
        if ts[0]=='plan' and os.path.exists(p):continue
        t0=tm.time();C.scene.frame_set(f);t=f/FPS
        for A_ in UPD:
            fn=lambda q,A_=A_:{k:v for k,v in A_[1](q).items() if k!='yaw' and v is not None};A_[0].set(t,fn);y=A_[1](t).get('yaw')
            if y is not None:A_[0].root.rotation_euler.z=yaw0[id(A_[0])]+y
        C.scene.render.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True);os.replace(p+'.tmp.png',p);print('FR',shot,f,round(tm.time()-t0,1),flush=True)
if __name__=='__main__':go3()
