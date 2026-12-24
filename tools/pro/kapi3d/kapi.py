"""Kapi, the channel's hero: upright cartoon capybara, white tee with blue trim, tuft, big eyes.
Units dm, +Y forward, +Z up, feet on z=0. Skinned with numpy every frame (mesh + hair)."""
from zoo import *
V3=lambda *a:np.array(a,float)
# ---- rest skeleton (dm) ----
HIP=V3(0,0,1.45);CH=V3(0,0,2.45);NK=V3(0,.02,3.35);HD=V3(0,.12,4.35)          # HD = centre of the head
SH=V3(.82,0,3.0);EL=V3(1.66,0,2.74);WR=V3(2.42,.04,2.54);HA=V3(2.85,.06,2.44)
LG=V3(.56,.02,1.30);KN=V3(.60,.10,.72);AN=V3(.60,.0,.26);FT=V3(.60,.55,.14)
def mx(v,s):return v*V3(s,1,1)
# ---- body ----
def torso(p):
    d=smin(ell(p,(0,.06,1.90),(1.12,1.0,1.12)),ell(p,(0,0,2.75),(.86,.72,.80)),.7);return smin(d,cap(p,(0,0,2.9),(0,.05,3.6),.55,.52),.3)
def arm(q):return smin(cap(q,SH*.9+V3(0,0,.02),EL,.36,.29),cap(q,EL,WR,.29,.23),.12)
FNG=[(-.17,.20),(-.02,.27),(.13,.22)]
def hand(q):
    ax=(HA-WR)/np.linalg.norm(HA-WR);up=V3(0,1,0);sd=np.cross(ax,up);r=[q[i]-WR[i] for i in range(3)];l=[sum(r[i]*a[i] for i in range(3)) for a in (up,ax,sd)]   # l0 across, l1 along, l2 thickness
    d=smin(ell(l,(0,.26,0),(.27,.32,.19)),cap(l,(0,-.1,0),(0,.2,0),.22,.2),.1)
    for x,y in FNG:d=smin(d,cap(l,(x*.9,.40,0),(x*1.25,.40+y,-.03),.105,.095),.06)
    return smin(d,cap(l,(.18,.16,-.02),(.36,.38,-.06),.10,.09),.08)
def leg(q):return cap(q,LG,AN+V3(0,0,.05),.58,.34)
def foot(q):
    d=ell(q,(.60,.30,.17),(.33,.55,.21))
    for x in(-.19,0,.19):d=smin(d,ell(q,(.60+x,.76,.15),(.115,.19,.13)),.05)
    return smax(d,-q[2],.04)
def body_sdf(p):
    q=[np.abs(p[0]),p[1],p[2]];d=smin(torso(p),arm(q),.22);d=smin(d,hand(q),.08);d=smin(d,leg(q),.35);return smin(d,foot(q),.12)
SLV=.68   # sleeve end (dm from the shoulder)
def shirt_sdf(p):
    q=[np.abs(p[0]),p[1],p[2]];ax=(EL-SH)/np.linalg.norm(EL-SH);al=sum((q[i]-SH[i])*ax[i] for i in range(3))
    wr=.030*np.sin(p[2]*5.2+p[0]*2.1+1.3*np.sin(p[1]*2.3))*ss(2.7,1.6,p[2])+.018*np.sin(p[0]*7+p[2]*3)
    d=smin(torso(p)-.13-.10*ss(2.2,1.2,p[2])+wr*.6,smax(cap(q,SH*.9,EL+ax*.4,.46,.50)+wr*.4,al-SLV,.05),.14)
    hem=1.22+.05*np.sin(np.arctan2(p[1],p[0])*3);d=smax(d,hem-p[2],.05);d=smax(d,-(np.sqrt((p[0]/.66)**2+((p[1]-.12)/.60)**2)-1)*.6 if False else p[2]-3.42+.30*ss(.1,.7,p[1]),.05)
    return np.maximum(d,-(d+.10))        # shell
# ---- head (origin at head centre) ----
MC=.84                                    # half width of the mouth
def mz(x):return -.62+.22*(np.abs(x)/MC)**2.2
def face_sdf(p):
    X=np.abs(p[0]);q=[X,p[1],p[2]]
    d=ell(p,(0,-.02,.16),(1.30,1.14,1.16));d=smin(d,ell(q,(.52,.10,-.38),(.86,.84,.72)),.45)
    d=smin(d,box(q,(0,1.02,-.20),(.80,1.02,.62),.46),.42);d=smin(d,ell(q,(0,.92,-.84),(.66,.84,.34)),.24)
    d=smin(d,ell(q,(.66,.66,.98),(.44,.36,.18)),.25)                       # brow
    d=smax(d,-ell(q,(.36,2.02,.16),(.11,.17,.075)),.06);d=smax(d,-box(q,(0,2.05,-.30),(.014,.2,.22),.012),.05)
    d=smax(d,-ell(q,(.68,.78,.52),(.44,.43,.45)),.06)                     # orbit
    lip=np.maximum(np.maximum(np.abs(p[2]-mz(p[0]))-.045,.85-p[1]),X-MC+.06);d=smax(d,-lip,.05)
    d=smax(d,-ell(p,(0,1.22,-.62),(.62,.52,.17)),.05)                     # mouth cavity
    e=smin(ell(q,(.90,-.26,1.17),(.235,.14,.28)),cap(q,(.80,-.2,.85),(.88,-.24,1.05),.18,.16),.1);e=smax(e,-ell(q,(.93,-.12,1.20),(.15,.11,.19)),.05);return smin(d,e,.10)
KF=np.array([.50,.222,.078]);DK=np.array([.050,.022,.013])
def jaww(p):
    X=np.abs(p[:,0]);k=ss(MC-.12,MC+.35,X);k=np.maximum(k,ss(.80,.15,p[:,1]));b=.03+.75*k;return ss(-1,1,(mz(np.minimum(X,MC))-p[:,2])/b*1.-0.*k)*ss(-.55,.55,p[:,1])*(1-.55*k)
def nosek(p):      # dark muzzle patch
    return ss(1.12,.90,np.sqrt((p[:,0]/.80)**2+((p[:,2]-.02)/.50)**2)+.50*ss(1.75,1.25,p[:,1]))*ss(1.1,1.35,p[:,1])
def expr(p,e,jw):
    """face deformation: e = dict(jaw, smile, puff)"""
    o=p.copy();j=e.get('jaw',0.);s=e.get('smile',0.);w=e.get('wide',0.);u=e.get('puff',0.)
    a=(-.045-.0*s)*(1-min(1,j*4))+.52*j;a=jw*a;c,sn=np.cos(a),np.sin(a);y=p[:,1]-.15;z=p[:,2]+.45;o[:,1]=.15+y*c+z*sn;o[:,2]=-.45-y*sn+z*c
    X=np.abs(p[:,0]);sg=np.sign(p[:,0]);g=np.exp(-((X-MC)**2/.10+(p[:,2]+.40)**2/.10+(p[:,1]-1.25)**2/.35));o[:,2]+=.20*s*g;o[:,0]+=sg*(.10*max(s,0)+.12*w)*g
    g=np.exp(-((X-.95)**2+(p[:,2]+.25)**2+(p[:,1]-.55)**2)/.16);n=np.stack([sg*.9,.3+0*X,.2+0*X],1);o+=n*(g*(.10*max(s,0)+.24*u))[:,None]
    if w<0:m=jw*0+np.exp(-((p[:,2]+.6)**2/.12))*ss(.7,1.2,p[:,1]);o[:,0]*=1+.45*w*m;o[:,1]+=-.22*w*m
    return o
_kc={}
def parts():
    if not _kc:
        t0=__import__('time').time();_kc.update(b=Surf(body_sdf,(-3.5,-1.2,-.1),(3.5,1.3,3.9),.045),s=Surf(shirt_sdf,(-2.3,-1.4,1.0),(2.3,1.4,3.6),.034),f=Surf(face_sdf,(-1.6,-1.4,-1.5),(1.6,2.35,1.6),.030));print('PARTS',round(__import__('time').time()-t0,1),flush=True)
    return _kc
BONES=['hip','chest']+[a+b for a in('ua','fa','ha','th','sh','ft') for b in('L','R')]
SEG=dict(hip=(V3(0,0,1.0),V3(0,0,1.9),.95),chest=(V3(0,0,2.35),V3(0,0,3.4),.75))
for s,k in((1,'L'),(-1,'R')):
    SEG.update({'ua'+k:(mx(SH+V3(.12,0,-.12),s),mx(EL,s),.30),'fa'+k:(mx(EL,s),mx(WR,s),.26),'ha'+k:(mx(WR+.06*(HA-WR),s),mx(HA+.6*(HA-WR),s),.2),'th'+k:(mx(LG,s),mx(KN,s),.50),'sh'+k:(mx(KN,s),mx(AN,s),.40),'ft'+k:(mx(AN,s),mx(FT,s),.22)})
def weights(p,cloth=False):
    W=[]
    for b in BONES:a,c,r=SEG[b];d=cap([p[:,i] for i in range(3)],a,c,r,r);W.append(d+(9 if (b[-1]=='L' and b!='hip' and p.shape and False) else 0))
    W=np.stack(W,1);tk=ss(.22,.0,torso([p[:,i] for i in range(3)])-(.13 if cloth else 0))*ss(.15,.75,np.linalg.norm(np.stack([np.abs(p[:,0]),p[:,1],p[:,2]],1)-SH,axis=1))
    for i,b in enumerate(BONES):
        if b in('hip','chest'):continue
        W[:,i]+=np.where((p[:,0]>0)==(b[-1]=='L'),0,2.*ss(0,.3,np.abs(p[:,0])))
        if b[:2] in('ua','fa','ha'):W[:,i]+=.9*tk
        if cloth and b[:2] in('sh','ft','ha'):W[:,i]+=9
        if cloth and b[:2]=='th':W[:,i]+=.25
        if cloth and b[:2]=='fa':W[:,i]+=.35
    W=np.exp(-(W-W.min(1,keepdims=True))/.11);W[W<.01]=0;return (W/W.sum(1,keepdims=True)).astype(np.float32)
def Rm(e):return np.array(Euler(e,'XYZ').to_matrix())
def frame_from(a,b,pole):
    y=b-a;y=y/np.linalg.norm(y);z=pole-y*(pole@y);n=np.linalg.norm(z);z=z/n if n>1e-6 else V3(0,0,1);return np.stack([np.cross(y,z),y,z],1)
def ik(a,t,l1,l2,pole):
    d=t-a;L=np.linalg.norm(d);u=d/L;st=max(1.,L/(l1+l2-.02));l1*=st;l2*=st;L=max(L,abs(l1-l2)+.02);x=(l1*l1-l2*l2+L*L)/(2*L);h=math.sqrt(max(0,l1*l1-x*x));w=pole-u*(pole@u);w=w/(np.linalg.norm(w)+1e-9);return a+u*x+w*h,a+u*L
class Kapi:
    ex=staticmethod(expr);EY=(.68,.72,.52);BR=(.66,1.17,.86);LID0=1.02;LC=KF*.50
    def __init__(s,nh=90000,nb=70000,seed=1,shirt=True,hair=1.,scale=.1):
        rng=np.random.default_rng(seed);P=parts();s.sc=scale;s.root=empty('kapi');s.items=[];s.hm=hairmat(.42,.45,'kapihair');s.W0=0
        sm=skinmat('kapiskin',.5,70,.25,coat=.15,dist=.0008)
        # body
        b=P['b'];nv=b.v;al=np.abs(nv[:,0]);dk=np.maximum(ss(2.18,2.42,al),ss(.50,.30,nv[:,2]));c=KF*.7*(1-dk[:,None])+DK*dk[:,None]
        s.add('body',mesh('k_b',nv,b.t,sm,c,1,parent=s.root),nv,weights(nv))
        ax=(EL-SH)/np.linalg.norm(EL-SH)
        def bd(c,n):
            X=np.abs(c[:,0]);under=((c[:,2]>1.30)&(((np.stack([X,c[:,1],c[:,2]],1)-SH)@ax)<SLV-.12)) if shirt else (0*X>1);return (~under)*(1-.8*ss(2.36,2.52,X))*(1-.8*ss(.42,.3,c[:,2]))*(1-.95*ss(.10,.03,c[:,2]))
        p,n=b.sample(nb,rng,bd);X=np.abs(p[:,0]);dk=np.maximum(ss(2.12,2.46,X),ss(.55,.32,p[:,2]));L=.22*(1-.72*dk);sd=np.sign(p[:,0]);armk=(X>1.05)[:,None]*(p[:,2]>2.)[:,None]
        fl=np.where(armk,np.stack([sd*.95,0*X,-.3+0*X],1),np.stack([0*X,-.1+0*X,-1+0*X],1));fl=np.where((p[:,2]<.4)[:,None],np.stack([0*X,1+0*X,-.1+0*X],1),fl)
        s.hair('k_bf',p,n,L,fl,KF*(1-dk[:,None])+DK*1.1*dk[:,None],s.root,weights(p),rad=.0042)
        if shirt:
            q=P['s'];X=np.abs(q.v[:,0]);al=(np.stack([X,q.v[:,1],q.v[:,2]],1)-SH)@ax;tr=np.maximum(ss(SLV-.17,SLV-.15,al)*(cap([X,q.v[:,1],q.v[:,2]],SH*.9,EL+ax*.4,.56,.56)<0)*(X>1.30),ss(3.42-.30*ss(.1,.7,q.v[:,1])-.17,3.42-.30*ss(.1,.7,q.v[:,1])-.15,q.v[:,2])*(X<.95));c=np.array([.80,.80,.78])*(1-tr[:,None])+np.array([.015,.10,.52])*tr[:,None]
            t=NT('tee');at=t.n('Attribute',attribute_name='col');tc=t.n('TexCoord').outputs['Object'];wv=t.n('TexVoronoi',{'Vector':tc,'Scale':34.}).outputs[0];fo=t.noise(1.6,3,tc,dist=.8);tm=t.done(t.n('BsdfPrincipled',{'Base Color':at.outputs[0],'Roughness':.85,'Normal':t.bump(wv,.10,.01,t.bump(fo,.10,.12)),'Sheen Weight':.25,'Subsurface Weight':.08,'Subsurface Radius':(.05,.05,.05),'Subsurface Scale':1.}))
            s.add('shirt',mesh('k_s',q.v,q.t,tm,c,1,parent=s.root),q.v,weights(q.v,True))
        # head
        s.head=empty('k_head',s.root);f=P['f'];p=f.v;nk=nosek(p)[:,None];X=np.abs(p[:,0]);inm=((np.abs(p[:,2]-mz(p[:,0]))<.17)&(p[:,1]>.55)&(X<MC+.02)&(f.n[:,1]<.55)).astype(float)
        cav=np.maximum(ss(1.10,.95,np.sqrt((p[:,0]/.62)**2+((p[:,1]-1.22)/.54)**2+((p[:,2]+.62)/.19)**2)),inm*ss(-.02,-.07,f.f([p[:,i] for i in range(3)])*0+face_out(p)))[:,None]
        ein=ss(1.15,.9,np.sqrt(((X-.93)/.15)**2+((p[:,1]+.12)/.12)**2+((p[:,2]-1.20)/.19)**2))[:,None]
        c=KF*.75*(1-nk)+DK*nk;c=c*(1-ein)+np.array([.62,.20,.16])*ein;c=c*(1-cav)+np.array([.16,.012,.014])*cav;s.jw=jaww(p);s.add('face',mesh('k_f',p,f.t,sm,c,1,parent=s.head),p,None,s.jw)
        def fd(c,n):X=np.abs(c[:,0]);e=ss(1.12,.98,np.sqrt(((X-.68)/.44)**2+((c[:,1]-.78)/.43)**2+((c[:,2]-.52)/.45)**2));ii=(np.abs(c[:,2]-mz(c[:,0]))<.075)&(c[:,1]>.75)&(X<MC-.05);cv=ss(1.15,1.,np.sqrt((c[:,0]/.62)**2+((c[:,1]-1.22)/.54)**2+((c[:,2]+.62)/.19)**2));ei=ss(1.2,1.,np.sqrt(((X-.93)/.15)**2+((c[:,1]+.12)/.12)**2+((c[:,2]-1.20)/.19)**2));return (1-e)*(~ii)*(1-cv)*(1-.93*nosek(c))*(1-.85*ei)*(1+.8*ss(.4,1.2,c[:,1]))
        p,n=f.sample(nh,rng,fd);X=np.abs(p[:,0]);nk=nosek(p);front=ss(.75,1.35,p[:,1]);L=.24-.15*front;chk=np.exp(-(((X-1.25)/.30)**2+((p[:,2]+.45)/.34)**2+((p[:,1]-.05)/.45)**2));L=L*(1-.8*nk)+.26*chk;L=np.where((p[:,2]>1.02)&(X>.64)&(p[:,1]<.1),.09,L);L=L*(1-.6*ss(.68,.46,np.sqrt((X-.68)**2+(p[:,2]-.52)**2)+9*(p[:,1]<.4)))
        fl=np.stack([p[:,0]*.55,-.9+0*X,-.45-.35*(p[:,2]<0)],1);k=front[:,None];fl=fl*(1-k)+np.stack([p[:,0]*1.1,-.35+0*X,-.55+0*X],1)*k;lt=(.38*ss(.75,1.25,p[:,1])*ss(-.05,-.45,p[:,2]))[:,None]
        c=(KF*(1-lt)+np.array([.60,.33,.14])*lt)*(1-nk[:,None])+DK*1.15*nk[:,None];ed=((p[:,2]>1.02)&(X>.64)&(p[:,1]<.1))[:,None];c=np.where(ed,KF*.45,c)
        s.hair('k_hf',p,n,L,fl,c,s.head,None,rad=.0044,jw=jaww(p),lift=.42)
        # tuft
        m=2600;a=rng.normal(0,.13,m);q=np.stack([a,.42+rng.normal(0,.12,m),0*a+1.18],1);d=face_sdf([q[:,i] for i in range(3)])[:,None];g=f.grad(q,.03);q=q-g*d;lk=np.round(a*14)/14;fl=np.stack([lk*4.5+.15,.55+.0*a,.9+0*a],1);s.hair('k_tf',q,g,.62*np.exp(-(a/.2)**2)+.12,fl,KF*.95,s.head,None,rad=.0060,jw=0*a,lift=1.0,clump=.92,seg=7)
        # whiskers skipped: the channel's Kapi has none. Brows
        s.mkbrow();s.mkeyes();s.mktongue()
        s.root.scale=(scale,)*3;s.last=None
    def mkbrow(s):
        s.brow=[];bm=solid('brow',(.022,.010,.006),.75)
        for sd in(1,-1):
            B=Surf(lambda p:smin(cap(p,(-.23,0,-.05),(0,0,.045),.040,.062),cap(p,(0,0,.045),(.23,0,-.06),.062,.030),.05),(-.36,-.12,-.18),(.36,.12,.18),.018);o=mesh('brow',B.v*V3(1,.8,1),B.t,bm,None,1,parent=s.head);s.brow.append((o,sd))
    def mkeyes(s):
        # eyes
        t=NT('keye');nn=t.n('SeparateXYZ',{0:t.n('TexCoord').outputs['Object']});x,y,z=nn.outputs[0],nn.outputs[1],nn.outputs[2];r=t.math('DIVIDE',t.math('SQRT',t.math('ADD',t.math('MULTIPLY',x,x),t.math('MULTIPLY',z,z))),.44);r=t.math('ADD',r,t.math('MULTIPLY',t.math('LESS_THAN',y,0),2.));gz=t.math('MULTIPLY_ADD',z,-1.1,.5);ic=t.n('MixRGB',{'Fac':gz,'Color1':(.075,.024,.008),'Color2':(.42,.17,.05)});cr=t.ramp(r,[(0,(0,0,0)),(.44,(0,0,0)),(.47,(1,1,1)),(1,(1,1,1))]);cr2=t.ramp(r,[(0,(0,0,0)),(.62,(0,0,0)),(.66,(1,1,1)),(1,(1,1,1))]);cc=t.n('MixRGB',{'Fac':cr,'Color1':(.004,.003,.003),'Color2':ic});cc=t.n('MixRGB',{'Fac':cr2,'Color1':cc,'Color2':(.86,.85,.82)});em=t.done(t.n('BsdfPrincipled',{'Base Color':cc,'Roughness':.16,'Coat Weight':1.,'Coat Roughness':.02,'Subsurface Weight':.05,'Subsurface Radius':(.02,.01,.01),'Subsurface Scale':1.}))
        s.eye=[];lm=skinmat('klid',.95,90,.5,dist=.012)
        for sd in(1,-1):
            pv=empty('k_eye',s.head,(sd*s.EY[0],s.EY[1],s.EY[2]));e=sphere(.435,pv,mat=em,seg=64);ld=[]
            for up in(1,-1):
                th=np.linspace(0,np.pi/2*1.04,18);ph=np.linspace(0,2*np.pi,49);v=np.array([[np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),up*np.cos(a)] for a in th for b in ph])*(.460 if up>0 else .453);tt=np.array([[i*49+j,i*49+j+1,(i+1)*49+j+1,(i+1)*49+j] for i in range(17) for j in range(48)])
                rimk=ss(1.45,1.60,np.repeat(th,49))[:,None];o=mesh('k_lid',v,tt if up>0 else tt[:,::-1],lm,s.LC*(1-rimk)+DK*.7*rimk,1,parent=s.head);o.location=pv.location;ld.append(o)
            s.eye.append((sd,pv,e,ld))
    def mktongue(s):
        # tongue
        T=Surf(lambda p:ell(p,(0,0,0),(.40,.42,.09))+.03*np.exp(-(p[0]/.06)**2),(-.6,-.6,-.25),(.6,.6,.25),.03);s.tng=mesh('k_t',T.v,T.t,solid('tongue',(.55,.10,.09),.35,Coat_Weight=.4,Subsurface_Weight=.2),None,1,parent=s.head)
    def add(s,k,o,p,W=None,jw=None):s.items.append([k,o,np.asarray(p,np.float32),W,jw])
    def hair(s,name,p,n,L,fl,c,par,W,rad,jw=None,lift=.35,clump=.40,seg=5):
        L=np.asarray(L);o=fur(name,p,n,L,fl,np.broadcast_to(c,(len(p),3)),s.hm,rad*1.,lift,seg,clump,parent=par,rng=np.random.default_rng(len(p)),droop=.08);m=len(p);q=np.empty(m*seg*3,np.float32);o.data.attributes['position'].data.foreach_get('vector',q);q=q.reshape(m,seg,3)
        s.items.append(['hair',o,q,W,jw,np.asarray(p,np.float32)])
    def pose(s,**k):
        """k: hip(xyz offset dm) rot(e) lean(e: chest) head(e) hoff | hL,hR hand targets (root space dm) wL,wR hand euler | fL,fR feet, tL,tR foot euler | face dict | eyes (yaw,pitch) lid(0 open..1) brow(h,angle)"""
        B={};g=lambda n,d:k.get(n,d);H=np.array(g('hip',(0,0,0)),float);R0=Rm(g('rot',(0,0,0)));P0=HIP+H;f=lambda R,piv,to:(R,to-R@piv);sq=g('sq',0.)
        Sq=np.diag([1-.5*sq,1-.5*sq,1+sq]);A=R0@Sq;B['hip']=f(A,HIP,P0);R1=R0@Rm(g('lean',(0,0,0)));pc=P0+A@(CH-HIP);B['chest']=f(R1@Sq,CH,pc);nk=pc+R1@Sq@(NK-CH)
        hR=R1@Rm(g('head',(0,0,0))) if not g('hw',False) else Rm(g('head',(0,0,0)));hc=nk+hR@(HD-NK)+np.array(g('hoff',(0,0,0)));s.hM=(hR,hc)
        for sd,c in((1,'L'),(-1,'R')):
            sh=pc+R1@Sq@(mx(SH,sd)-CH);t=g('h'+c,None);t=np.array(t,float) if t is not None else sh+V3(sd*.75,.25,-1.45);po=np.array(g('p'+c,(sd*.6,-1.,-.35)),float);l1=np.linalg.norm(EL-SH);l2=np.linalg.norm(WR-EL);e,w=ik(sh,t,l1,l2,po);r=V3(0,1,0)
            for n,a0,b0,a1,b1 in(('ua',SH,EL,sh,e),('fa',EL,WR,e,w)):
                a0,b0=mx(a0,sd),mx(b0,sd);F0=frame_from(a0,b0,V3(0,-1,0));F1=frame_from(a1,b1,po);st=np.linalg.norm(b1-a1)/np.linalg.norm(b0-a0);B[n+c]=f(F1@np.diag([1,st,1])@F0.T,a0,a1)
            Rf=B['fa'+c][0];Rh=Rf@Rm(g('w'+c,(0,0,0))) if g('W'+c,None) is None else Rm(g('W'+c))@frame_from(mx(WR,sd),mx(HA,sd),V3(0,0,1)).T;B['ha'+c]=f(Rh,mx(WR,sd),w);s.__dict__['w'+c]=(Rh,w,Rh@(mx(HA,sd)-mx(WR,sd))+w)
            hp=P0+A@(mx(LG,sd)-HIP);t=g('f'+c,None);t=np.array(t,float) if t is not None else mx(AN,sd);po=np.array(g('k'+c,(sd*.25,1.,.2)),float);l1=np.linalg.norm(KN-LG);l2=np.linalg.norm(AN-KN);e,w=ik(hp,t,l1,l2,po);RF=Rm(g('t'+c,(0,0,0)))
            for n,a0,b0,a1,b1 in(('th',LG,KN,hp,e),('sh',KN,AN,e,w)):
                a0,b0=mx(a0,sd),mx(b0,sd);F0=frame_from(a0,b0,V3(0,1,0));F1=frame_from(a1,b1,po);st=np.linalg.norm(b1-a1)/np.linalg.norm(b0-a0);B[n+c]=f(F1@np.diag([1,st,1])@F0.T,a0,a1)
            B['ft'+c]=f(RF,mx(AN,sd),w)
        RR=np.stack([B[b][0] for b in BONES]).astype(np.float32);TT=np.stack([B[b][1] for b in BONES]).astype(np.float32);e=g('face',{});out=[]
        for it in s.items:
            o,p,W,jw=it[1:5]
            if W is not None:
                M=np.einsum('nb,bij->nij',W,RR);T=W@TT
                q=np.einsum('nij,nj->ni',M,p)+T if p.ndim==2 else np.einsum('nij,nkj->nki',M,p)+T[:,None]
            elif p.ndim==2:q=s.ex(p,e,jw)
            else:q=p+(s.ex(it[5],e,jw)-it[5])[:,None]
            out.append(q.astype(np.float32))
        s.head.matrix_basis=Matrix.Translation(hc)@Matrix(hR.tolist()).to_4x4();return out
    def face(s,eyes=(0,0),lid=(.12,.0),brow=(0,0),jaw=0,**k):
        ly,lp=eyes
        for sd,pv,e,ld in s.eye:
            pv.rotation_mode='XYZ';e.rotation_euler=(lp,0,ly-sd*.22);l=lid if np.isscalar(lid[0]) else lid[0 if sd>0 else 1]
            tl=l[2]*sd if len(l)>2 else 0
            for o,up in zip(ld,(1,-1)):
                u=l[0] if up>0 else l[1];o.rotation_mode='XYZ';o.rotation_euler=((.72-1.02*0-up*0) if False else (up*(1.02-1.50*u) if up>0 else -(1.05-1.05*u)),tl if up>0 else 0,-sd*.22)
        bh,ba=brow[:2];bx=brow[2] if len(brow)>2 else 0
        for o,sd in s.brow:x=sd*s.BR[0];z=s.BR[1]+.16*bh+(bx*sd*.12);y=s.BR[2]-.55*(z-s.BR[1]+.05);o.location=(x,y,z);o.rotation_euler=(-.55,sd*(.16+ba)*1.,-sd*.32)
        a=.52*jaw+.02;s.tpos(jaw,a)
    def tpos(s,jaw,a):s.tng.location=(0,1.20-.1*jaw,-.70-.42*jaw);s.tng.rotation_euler=(-a,0,0)
    def set(s,t,fn,fps=24,blur=True):
        """fn(t)->pose dict; writes geometry for time t and velocities for motion blur"""
        h=.25/fps;k0,k1,k=fn(t-h),fn(t+h),fn(t);
        a=s.pose(**k0) if blur else None;b=s.pose(**k1) if blur else None;q=s.pose(**k);f=dict(k.get('face',{}));s.face(k.get('eyes',(0,0)),k.get('lid',(.12,.0)),k.get('brow',(0,0)),f.get('jaw',0))
        for i,it in enumerate(s.items):
            o,d=it[1],it[1].data;at=d.attributes['position'].data;at.foreach_set('vector',q[i].ravel())
            if blur:
                v=d.attributes.get('velocity') or d.attributes.new('velocity','FLOAT_VECTOR','POINT');v.data.foreach_set('vector',((b[i]-a[i])/(2*h)).ravel())
            d.update() if hasattr(d,'update') else None;d.update_tag()
def face_out(p):return face_full([p[:,i] for i in range(3)])
def face_full(p):
    q=[np.abs(p[0]),p[1],p[2]];d=ell(p,(0,-.02,.16),(1.30,1.14,1.16));d=smin(d,ell(q,(.52,.10,-.38),(.86,.84,.72)),.45);d=smin(d,box(q,(0,1.02,-.20),(.80,1.02,.62),.46),.42);return smin(d,ell(q,(0,.92,-.84),(.66,.84,.34)),.24)

# ---------------- Gena: cartoon crocodile on the same skeleton ----------------
GN=np.array([.085,.20,.040]);GB=np.array([.42,.46,.17])
def gmz(y):return -.40+.045*np.sin(y*2.7+.6)
def croc_sdf(p):
    q=[np.abs(p[0]),p[1],p[2]]
    d=ell(p,(0,-.10,.0),(1.12,1.05,.98));d=smin(d,box(q,(0,1.25,-.34),(.74,1.55,.42),.36),.55);d=smin(d,ell(q,(.36,2.55,-.22),(.44,.36,.36)),.25)
    d=smin(d,ell(q,(.22,2.62,.12),(.17,.19,.15)),.12);d=smin(d,ell(q,(.56,.40,.80),(.50,.46,.50)),.22);d=smin(d,ell(q,(.75,.2,-.45),(.5,.7,.42)),.3)
    d=smax(d,-ell(q,(.23,2.76,.18),(.075,.10,.06)),.04);d=smax(d,-ell(q,(.56,.70,.88),(.44,.42,.44)),.05)
    lip=np.maximum(np.abs(p[2]-gmz(p[1]))-.035,.15-p[1]);d=smax(d,-np.maximum(lip,-(d+.13)),.04);d=smax(d,-box(q,(0,1.45,-.42),(.52,1.15,.07),.07),.04)
    for y,z in((-.55,.86),(-.90,.52),(-1.05,.12)):d=smin(d,ell(q,(.22,y,z),(.12,.18,.16)),.08)
    return d
def cjaw(p):return ss(-1,1,(gmz(p[:,1])-p[:,2])/(.03+.5*ss(.75,.0,p[:,1])))*ss(-.35,.35,p[:,1])
def cexpr(p,e,jw):
    o=p.copy();j=e.get('jaw',0.);s=e.get('smile',0.);a=jw*(-.022*(1-min(1,4*j))+.36*j);c,sn=np.cos(a),np.sin(a);y=p[:,1]-.0;z=p[:,2]+.35;o[:,1]=y*c+z*sn;o[:,2]=-.35-y*sn+z*c
    X=np.abs(p[:,0]);g=np.exp(-((X-.75)**2/.12+(p[:,2]+.40)**2/.08+(p[:,1]-.55)**2/.12));o[:,2]+=.20*s*g;o[:,0]+=np.sign(p[:,0])*.08*max(0,s)*g;return o
def tail_sdf(p):
    d=cap(p,(0,-.6,1.45),(0,-1.7,.62),.66,.46);d=smin(d,cap(p,(0,-1.7,.62),(0,-3.1,.26),.46,.24),.3);d=smin(d,cap(p,(0,-3.1,.26),(.7,-4.0,.16),.24,.09),.2)
    for i in range(8):u=i/7;y=-1.2-2.4*u;z=np.interp(-y,[1.2,1.7,3.1,3.7],[1.50,1.08,.50,.32]);d=smin(d,ell(p,(0,y,z),(.07,.17,.19-.08*u)),.07)
    return d
class Gena(Kapi):
    ex=staticmethod(cexpr);EY=(.56,.62,.90);BR=(.56,1.50,.74);LC=GN*1.1
    def __init__(s,scale=.128,coat=True,seed=2):
        rng=np.random.default_rng(seed);P=parts();s.sc=scale;s.root=empty('gena3');s.items=[];s.hm=D.materials.get('kapihair') or hairmat(.42,.45,'kapihair');wh=hairmat(.6,.6,'whair')
        t=NT('croc');at=t.n('Attribute',attribute_name='col');tc=t.n('TexCoord').outputs['Object'];v=t.n('TexVoronoi',{'Vector':tc,'Scale':7.5},feature='DISTANCE_TO_EDGE').outputs[0];h=t.n('MapRange',{'Value':v,'From Max':.12}).outputs[0];cm=t.n('MixRGB',{'Fac':t.math('MULTIPLY_ADD',h,.35,.65),'Color1':(.02,.03,.01),'Color2':at.outputs[0]});sm=t.done(t.n('BsdfPrincipled',{'Base Color':cm,'Roughness':.48,'Normal':t.bump(h,.45,.02),'Coat Weight':.2,'Coat Roughness':.2}));s.sm=sm
        b=P['b'];p=b.v;be=ss(.2,.7,p[:,1])*ss(.9,.5,np.abs(p[:,0]))*ss(.7,1.2,p[:,2]);c=GN*(1-be[:,None])+GB*be[:,None];s.add('body',mesh('g_b',p,b.t,sm,c,1,parent=s.root),p,weights(p))
        T=Surf(tail_sdf,(-1.,-4.3,-.05),(1.1,.3,2.3),.05);W=np.zeros((len(T.v),len(BONES)),np.float32);W[:,0]=1;s.add('tail',mesh('g_t',T.v,T.t,sm,np.tile(GN,(len(T.v),1)),1,parent=s.root),T.v,W)
        if coat:
            q=P['s'];X=np.abs(q.v[:,0]);fe=NT('coat');tc=fe.n('TexCoord').outputs['Object'];fe=fe.done(fe.n('BsdfPrincipled',{'Base Color':(.56,.012,.014),'Roughness':.9,'Normal':fe.bump(fe.noise(26,3,tc),.4,.02),'Sheen Weight':.4}));s.add('coat',mesh('g_s',q.v,q.t,fe,None,1,parent=s.root),q.v,weights(q.v,True))
            ax=(EL-SH)/np.linalg.norm(EL-SH);p,n=q.sample(60000,rng);X=np.abs(p[:,0]);al=(np.stack([X,p[:,1],p[:,2]],1)-SH)@ax;m=(p[:,2]<1.42)|((al>SLV-.16)&(X>1.35)&(cap([X,p[:,1],p[:,2]],SH*.9,EL+ax*.4,.56,.56)<0))|((np.abs(p[:,0])<.10)&(p[:,1]>.2));p,n=p[m][:16000],n[m][:16000];s.hair('g_tr',p,n,.17,np.stack([0*p[:,0],0*p[:,0],-1+0*p[:,0]],1),np.array([.84,.82,.78]),s.root,weights(p,True),rad=.0050,lift=1.2)
            bt=solid('blt',(.02,.016,.014),.4);Z=1.95
            f=lambda p:np.maximum(np.abs(torso(p)-.20)-.05,np.abs(p[2]-Z)-.13);U=Surf(f,(-1.6,-1.5,1.7),(1.6,1.5,2.2),.035);s.add('belt',mesh('g_bl',U.v,U.t,bt,None,1,parent=s.root),U.v,weights(U.v,True))
            U=Surf(lambda p:np.maximum(box(p,(0,1.33,Z),(.24,.06,.20),.04),-box(p,(0,1.33,Z),(.14,.2,.10),.03)),(-.4,1.1,1.6),(.4,1.6,2.3),.022);s.add('bkl',mesh('g_bk',U.v,U.t,solid('bkl',(.85,.58,.16),.25,Metallic=.9),None,1,parent=s.root),U.v,weights(U.v,True))
        s.head=empty('g_head',s.root);f=Surf(croc_sdf,(-1.5,-1.5,-1.3),(1.5,3.2,1.6),.034);p=f.v;s.jw=cjaw(p);be=ss(-.30,-.55,p[:,2]);c=GN*(1-be[:,None])+GB*be[:,None]
        cav=ss(.0,-.08,face_c(p))[:,None]*(np.abs(p[:,2]-gmz(p[:,1]))<.12)[:,None]*(p[:,1]>.1)[:,None];c=c*(1-cav)+np.array([.20,.02,.02])*cav;s.add('face',mesh('g_f',p,f.t,sm,c,1,parent=s.head),p,None,s.jw)
        tm=solid('tooth3',(.86,.80,.66),.25,Coat_Weight=.5)
        for sd in(1,-1):
            for i in range(9):
                y=.75+i*.235;w=.735 if y<2.2 else .735+.06*np.sin((y-2.2)*3);bpy.ops.mesh.primitive_cone_add(vertices=14,radius1=.055,radius2=.010,depth=.19 if i%3!=1 else .25);o=C.object;o.parent=s.head;o.location=(sd*w,y,gmz(y)-.075);o.rotation_euler=(math.pi,0,0);o.data.materials.append(tm)
                for q in o.data.polygons:q.use_smooth=True
        for x in(-.30,0,.30):bpy.ops.mesh.primitive_cone_add(vertices=14,radius1=.055,radius2=.010,depth=.17);o=C.object;o.parent=s.head;o.location=(x,2.83-.4*x*x,gmz(2.8)-.06);o.rotation_euler=(math.pi,0,0);o.data.materials.append(tm)
        if coat:                                        # beard on the lower jaw, moustache
            n0=16000;p,n=f.sample(70000,rng,lambda c,nn:(c[:,2]<gmz(c[:,1])-.10)*(c[:,1]>1.1));L=.45+.75*ss(1.2,2.8,p[:,1]);p,n,L=p[:n0],n[:n0],L[:n0];n=np.stack([p[:,0]*.9,.35+0*L,.05+0*L],1);n/=np.linalg.norm(n,axis=1,keepdims=True);s.hair('g_bd',p,n,L,np.stack([p[:,0]*.10,-.10+0*L,-1+0*L],1),np.array([.86,.84,.80]),s.head,None,rad=.0062,jw=cjaw(p),lift=.12,clump=.55,seg=7)
        s.mkbrow();s.mkeyes();s.mktongue();s.tng.scale=(1,2,1);s.root.scale=(scale,)*3
        if coat:from_ny=__import__("ny");h=from_ny.santa(s.head,(0,-.22,.98),7.6,(-.12,.10,0));h.name='g_hat';s.hat=h
    def tpos(s,jaw,a):s.tng.location=(0,1.35,-.50-.46*jaw);s.tng.rotation_euler=(-.36*jaw,0,0)
def face_c(p):
    q=[np.abs(p[:,0]),p[:,1],p[:,2]];d=ell([p[:,i] for i in range(3)],(0,-.10,.0),(1.12,1.05,.98));d=smin(d,box(q,(0,1.25,-.34),(.74,1.55,.42),.36),.55);d=smin(d,ell(q,(.36,2.55,-.22),(.44,.36,.36)),.25);return smin(d,ell(q,(.75,.2,-.45),(.5,.7,.42)),.3)
