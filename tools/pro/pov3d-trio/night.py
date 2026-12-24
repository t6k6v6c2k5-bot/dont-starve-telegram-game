"""Film 1: who steals Kapi's mandarins. One night set, four camera setups."""
import film
from film import *
CUT=dict(n1=(0,12.4),n2=(12.4,25.2),n3=(25.2,40.6),n4=(40.6,53.4))
FULL=dict(n1=[(4.2,5.0)],n3=[(29.2,31.6)],n4=[(41.0,41.8),(49.6,50.6)])
film.CUT=CUT
gz=lambda x,y:.05*hills(x,y)
def moonset(HR=20):
    hdri('rogland_clear_night',math.radians(HR),.34,tint=(.55,.75,1.3));C.scene.view_settings.exposure=.75;sun((-.75,.42,.3),.9,.012,(.50,.68,1.))
def meadow(rng,path,area=(-2.4,2.4,-.2,5.5),n=62000,H=(.18,.48)):
    terrain(gz,-9,9,-3,15,220,texmat('mud','mud_forest',.8,(.6,.65,.5)))
    blades(n,area,rng,H,.0032,path,gz);blades(30000,(-7,7,area[3]-.6,13),rng,(.3,.7),.0055,None,gz);blades(9000,(-.7,.7,-.2,4.),rng,(.03,.09),.002,None,gz)
    z=lambda x,y:float(gz(x,y));rj=lambda x,y:bool(path(np.float64(x),np.float64(y))) or abs(x)<.45
    scatter(A('fern_02'),30,(-3,3,1.8,7),rng,(.8,1.7),z,rj);scatter(A('calathea_orbifolia_01'),20,(-3,3,2,6),rng,(.9,1.9),z,rj);scatter([o for o in A('periwinkle_plant','LOD0')],24,(-1.6,1.6,.6,4.5),rng,(1.4,2.4),z,rj);scatter(A('nettle_plant','tall_a_LOD1'),14,(-2.4,2.4,1.5,5),rng,(1.6,2.6),z,rj)
    for i in range(20):
        x=rng.uniform(-10,10);tree(x,rng.uniform(7.5,14),0,rng.uniform(1.8,3.4),rng.uniform(0,6),'dc'[rng.integers(2)])
    jac(-6,13,0,.45,1.);jac(6.5,14,0,.5,3.)
class Torch:
    """hand torch held beside the cheek: spot with a hot core and a faint halo"""
    def __init__(s,P):
        s.L=[]
        for e,a,b,sz in((70,.46,.45,.012),(16,1.15,.9,.02)):
            l=D.lights.new('torch','SPOT');l.spot_size=a;l.spot_blend=b;l.shadow_soft_size=sz;l.color=(1,.90,.72);l.energy=e;o=link(D.objects.new('torch',l),P.r,(.045,.03,.235));o.visible_glossy=True;s.L.append((o,l,e))
    def aim(s,yaw,pitch,k):
        for o,l,e in s.L:o.rotation_euler=(math.pi/2+pitch,0,-yaw);l.energy=e*k
    @property
    def objs(s):return [o for o,*_ in s.L]+[(l,'energy') for _,l,_ in s.L]
def flies(n,rng,area,st=110.):
    fm=NT('fire');fm=fm.done(fm.n('Emission',{'Color':(1.,.80,.22),'Strength':st}));fb=sphere(.0050,None,mat=fm,seg=10);fb.hide_render=True;ff=[]
    for i in range(n):o=D.objects.new('ff',fb.data);C.scene.collection.objects.link(o);ff.append((o,rng.uniform(*area[:2]),rng.uniform(*area[2:4]),rng.uniform(*area[4:]),rng.uniform(0,6)))
    return ff
def fly(ff,t):
    for o,x,y,z,ph in ff:o.location=(x+.2*math.sin(t*.7+ph),y+.15*math.cos(t*.6+ph*2),z+.08*math.sin(t*.9+ph*3));k=.2+.9*max(0,math.sin(t*2.1+ph*4))**2;o.scale=(k,)*3
def mfur(o_name,p,n,L,fl,c,par,rng):fur(o_name,p,n,L,fl,c,D.materials.get('capyhair') or hairmat(name='capyhair'),.0003,.35,4,.3,scale=.1,parent=par,rng=rng)
def marm(name='marm'):
    """monkey arm reaching along +Y, wrist at origin"""
    r=empty(name);rng=np.random.default_rng(8);sk=skinmat('armskin',.5,120,.15)
    tips=[(-.13,.42),(-.045,.50),(.045,.50),(.13,.42)]
    def f(p):
        d=smin(cap(p,(0,-5,.5),(0,-.05,0),.17,.10),ell(p,(0,.10,-.01),(.13,.17,.065)),.1)
        for x,y in tips:d=smin(d,smin(cap(p,(x*.6,.18,0),(x*.95,y*.72,.035),.040,.034),cap(p,(x*.95,y*.72,.035),(x,y,-.06),.034,.026),.02),.03)
        return smin(d,cap(p,(.09,.02,-.02),(.22,.22,-.07),.04,.028),.04)
    S=Surf(f,(-.4,-5.2,-.35),(.4,.7,.9),.018);u=ss(-.05,.12,S.v[:,1])[:,None];mesh('am',S.v,S.t,sk,np.array([.25,.14,.05])*(1-u)+np.array([.06,.04,.032])*u,.1,parent=r)
    p,n=S.sample(16000,rng,lambda c,nn:1-ss(-.12,.05,c[:,1]));mfur('amf',p,n,.12,np.stack([0*p[:,0],1+0*p[:,0],-.2+0*p[:,0]],1),np.tile([.42,.22,.035],(len(p),1)),r,rng);return r
def peelmat():
    t=NT('peel');g=t.n('NewGeometry').outputs['Backfacing'];tc=t.n('TexCoord').outputs['Object'];v=t.n('TexVoronoi',{'Vector':tc,'Scale':500.}).outputs[0]
    return t.done(t.n('BsdfPrincipled',{'Base Color':t.n('MixRGB',{'Fac':g,'Color1':(.86,.25,.008),'Color2':(.85,.66,.40)}),'Roughness':.42,'Normal':t.bump(v,.35,.0006),'Coat Weight':.2}))
def peel(loc,rz,s=1.):
    """a curled strip of mandarin skin"""
    n=26;V=[];T=[]
    for i in range(n):
        u=i/(n-1);a=u*4.4;w=.011*math.sin(math.pi*min(1,u*.92+.05))**.6
        for j in range(5):q=(j/4-.5)*2;R=.026-.004*u;V.append((math.cos(a)*R*(1-.12*q*q),math.sin(a)*R*(1-.12*q*q),w*q+.020*u))
    for i in range(n-1):
        for j in range(4):k=i*5+j;T.append((k,k+1,k+6,k+5))
    o=mesh('peel',V,T,D.materials.get('peel') or peelmat());o.location=loc;o.rotation_euler=(1.3,.3,rz);o.scale=(s,)*3;return o
def tele(P,loc,yaw,pitch,roll,t):P.head(loc,yaw,pitch,roll)
def n1():
    moonset();rng=np.random.default_rng(3);path=lambda x,y:(np.abs(x)<.40)&(y<1.15);meadow(rng,path)
    P=POV(20,7.,.62,down=-.16);comp((4,40),(.045,.075,.15),.42,.6,1.,.7,sky=.3);area((-.9,.2,1.1),(0,.6,.2),.5,2.6,(.55,.72,1.));area((.8,1.6,.9),(0,.5,.1),.3,2.,(1,.72,.42))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    lg=A('dead_tree_trunk')[0];d=lg.dimensions
    # a flat stone as the pantry shelf
    k=A('rock_moss_set_02');Sl=Surf(lambda p:smin(box(p,(0,0,0),(3.3,1.0,.55),.45),ell(p,(1.2,.3,-.1),(1.6,1.1,.6)),.4)+.05*np.sin(p[0]*3.1)*np.sin(p[1]*4.3+1)*1.,(-3.8,-1.6,-1),(3.8,1.8,1),.06);st=mesh('slab',Sl.v,Sl.t,texmat('slabm','brown_mud_leaves_01',1.6,(.95,1.,1.)),None,.1);[setattr(n_,'projection','BOX') or setattr(n_,'projection_blend',.35) for n_ in D.materials['slabm'].node_tree.nodes if n_.type=='TEX_IMAGE'];[setattr(n_.inputs['Strength'],'default_value',.5) for n_ in D.materials['slabm'].node_tree.nodes if n_.type=='NORMAL_MAP'];st.location=(0,.72,.115)
    M=[mandarin() for _ in range(5)];xs=[-.20,-.10,.0,.10,.20];arm=marm();T=Torch(P);ff=flies(14,rng,(-1.6,1.6,1.6,4.5,.4,1.1))
    G=.172+.024
    def u(t):
        b=math.sin(t*1.5);P.head((0,-.02,.24+.004*b),.02*wob(t,3,.5),.02+.008*b,0)
        lk=-.16*S(6.6,7.0,t)*(1-S(7.6,8.0,t))+.20*S(8.0,8.4,t)*(1-S(9.4,9.9,t));P.look(.015*wob(t,1,.6)+lk*1.2+.10*S(4.25,4.6,t)*(1-S(5.3,5.7,t)),.012*wob(t,2,.6)+.12*S(9.9,10.8,t)-.03,0)
        for i,(m,x) in enumerate(zip(M,xs)):m.location=(x,.655+.012*math.sin(i*2.3),G);m.rotation_euler=(.1*math.sin(i),.1*math.cos(i*2),i*1.7)
        # the hand sneaks in from the right behind the slab
        r=S(4.05,4.45,t);g=S(4.55,5.0,t);px,py=.215,.665;hx=lerp(.56,px+.012,r);hx=lerp(hx,.75,g);hz=G+.030+.05*(1-r)+.03*g;arm.location=(hx,py+.05*(1-r)+.12*g,hz);arm.rotation_euler=(-.25,0,math.pi/2+.15);k=1 if 3.9<t<5.2 else .001;arm.scale=(k*1.15,)*3
        if t>4.5:M[4].location=(px+(hx-(px+.012)),py+.12*g,G+.03*g+.0)
        if t>5.05:M[4].scale=(.001,)*3
        else:M[4].scale=(1,)*3
        on=(t>10.6)*(1 if not(10.72<t<10.8) else .1);T.aim(.02+.06*wob(t,5,.8),-.12+.12*S(10.6,11.4,t),on);fly(ff,t)
    return u,P.objs+M+[arm]+T.objs+[f[0] for f in ff]
def n2():
    moonset();rng=np.random.default_rng(5);path=lambda x,y:(np.abs(x-.10*np.sin(y*1.1))<.15)|((x+.02)**2/.36+(y-3.35)**2/.42<1);meadow(rng,path,(-2.,2.,-.2,7.5),70000)
    P=POV(18,6.,1.1,down=-.14);comp((4,34),(.040,.070,.145),.42,.6,1.,.7,sky=.3);area((-.9,.2,1.4),(0,.8,.3),.6,1.6,(.55,.72,1.))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    T=Torch(P);ff=flies(16,rng,(-1.8,1.8,2.2,6,.4,1.3))
    em=NT('ey');em=em.done(em.n('Emission',{'Color':(1.,.82,.25),'Strength':60.}));E=[sphere(.0115,None,mat=em,seg=16) for _ in range(2)]
    pl=[(.05,2.05,1.),(-.06,2.55,1.1),(.09,3.0,.9),(.0,3.5,1.)];PL=[peel((x+.10*math.sin(y*1.1),y,float(gz(x,y))+.03),i*2.1,s*2.1) for i,(x,y,s) in enumerate(pl)]
    B=bird();lg=inst(A('dead_tree_trunk')[0],(-.9,4.6,.05),.35,.62,(.05,.1));TT=turtle();TT['root'].scale=(1.6,)*3
    perch=Surf(lambda p:cap(p,(-3.4,.2,-.4),(3.4,-.1,.4),.16,.11)+.02*np.sin(p[0]*7),(-3.8,-.5,-.8),(3.8,.6,.8),.03);pr=mesh('perch',perch.v,perch.t,texmat('barkm','mud_forest',4.,(.75,.6,.45)),None,.1);pr.location=(-.27,3.12,.50)
    B['root'].scale=(1.7,)*3
    def u(t):
        # 12.4-16.6 eyes; 16.6-19.2 trail; 19.2-21.8 bird; 21.8-25.2 turtle
        y=.0+1.15*S(15.9,19.4,t)+.95*S(19.0,20.4,t)*1.0+.25*S(21.8,23.2,t);w=S(15.9,16.3,t)*(1-S(20.0,20.4,t));stp=math.sin(t*8.)*w
        dn=.24*S(16.6,17.1,t)*(1-S(19.0,19.5,t));bl=-.34*0
        pi=.03+.10*S(19.3,19.8,t)*(1-S(21.7,22.1,t))-.25*S(21.9,22.4,t)
        P.head((.10*math.sin(y*1.1)+.010*stp,y,.36+.010*abs(stp)),.10*math.cos(y*1.1)*-.5,-.03-.34*dn+pi,.025*stp)
        ya=.24*S(19.2,19.7,t)*(1-S(21.7,22.1,t))*1.1-.20*S(21.9,22.4,t)
        P.look(-ya+.02*wob(t,1,.7),.012*wob(t,2,.7),.01*stp)
        k=1.;k*=.05 if 12.5<t<12.56 else 1;T.aim(-ya*1.1+.04*wob(t,5,.8),-.10+.02*wob(t,6,.8),k*(1-.72*S(19.4,19.8,t)*(1-S(21.7,22.0,t))))
        sp=S(14.75,15.7,t);e0=1-.0*sp
        for i,(o,s) in enumerate(zip(E,(-1,1))):
            bk=1-.95*blink(t,13.5,14.35)
            o.location=(s*.035+sp*s*.55+.10*sp*math.sin(t*5+i*2),2.35+.25*sp,.42+sp*(.35+.12*i)+.10*sp*math.cos(t*4+i));o.scale=(1-.55*sp,1-.55*sp,(1-.55*sp)*bk)
            if t>18.6:o.scale=(.001,)*3
        fly(ff,t);b=.02*math.sin(t*1.6)
        B['root'].location=(-.27,3.105,.525);B['root'].rotation_euler=(0,0,math.pi+.25);B['body'].rotation_euler=(.05+b,0,0);B['head'].rotation_euler=(.62+b,.30,.45);B['body'].scale=(1+.02*math.sin(t*1.6),)*3
        q=max(0,t-21.4);TT['root'].location=(-.16+.055*q,3.30+.02*q,float(gz(.1,3.1))+.055);TT['root'].rotation_euler=(.03*math.sin(t*5),.04*math.sin(t*5+1),-1.25);TT['head'].rotation_euler=(.12,0,.9*S(23.0,23.3,t)*(1-S(24.3,24.6,t)))
        P.cam.data.dof.focus_distance=lerp(2.2,1.2,S(16.6,17.2,t))+.45*S(19.2,19.8,t)-.55*S(21.9,22.5,t)
    return u,P.objs+T.objs+E+[f[0] for f in ff]+[B['root'],B['body'],B['head'],TT['root'],TT['head'],(P.cam.data.dof,'focus_distance')]
def n3():
    moonset(60);rng=np.random.default_rng(15);path=lambda x,y:(np.abs(x-.03)<np.where(y<1.5,.42,.24)+.03*np.sin(y*3));meadow(rng,path,(-2.2,2.2,-.2,6.),70000,(.22,.58))
    P=POV(18,6.5,1.3,down=-.12);comp((3.5,30),(.035,.062,.135),.45,.6,1.,.7,sky=.3);a1=area((-.9,.1,1.3),(0,.7,.3),.6,1.7,(.55,.72,1.));a2=area((.5,1.9,.9),(0,.8,.2),.3,1.2,(.55,.72,1.))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    fl=area((.12,.30,.86),(0,.95,.30),.16,1.,(1,.90,.74));fl.data.energy=0;T=Torch(P);ff=flies(12,rng,(-1.8,1.8,2.2,6,.5,1.3));G=caiman();G['root'].scale=(1.5,)*3;m=mandarin();m.scale=(1.25,)*3
    gl=NT('glow');gl=gl.done(gl.n('Emission',{'Color':(1.,.62,.06),'Strength':24.}));E=[]
    for s in(1,-1):o=sphere(.0175,G['root'],(s*.0475,.024,.0465),gl,'eg',20);E.append(o)
    def u(t):
        # 25.2-29.2 far glowing eyes; 29.2 torch dies; 31.2 back on: face to face; 34.4-36 gives mandarin
        P.head((.0,0+.03*math.sin(t*.6),.30+.004*math.sin(t*2.6)),0,-.02,0);jolt=math.exp(-max(0,t-31.25)*4)*(t>31.25);P.look(.018*wob(t,1,.9)+.02*jolt*math.sin(t*40),.012*wob(t,2,.9)-.03-.10*S(34.6,35.4,t)*(1-S(37.6,38.4,t)),.02*jolt*math.sin(t*33))
        k=1.
        if t>28.9:k=0 if t>29.55 else (1 if math.sin(t*47)>.1 else .08)
        if 30.35<t<30.42 or 30.6<t<30.65:k=.35
        if t>31.2:k=1.
        T.aim(.05*wob(t,5,.8)*(1-S(31,31.3,t)),-.10+.02*wob(t,6,.8),k*(1-.45*(t>31.2)))
        fl.data.energy=7*(t>31.2);near=t>30.2;far=S(25.4,29.0,t);z=float(gz(0,2.3))
        y=lerp(3.4,2.75,far) if not near else .90;give=S(34.4,35.1,t)*(1-S(36.2,37.0,t));bk=S(37.2,39.6,t);y=y-.13*give+.75*bk
        G['root'].location=(.02+.012*math.sin(t*1.3),y,.135+.115*near+.015*math.sin(t*1.2)*(not near)+.012*give);G['root'].rotation_euler=(.10+.05*S(32.6,32.9,t)*(1-S(33.4,33.8,t))-.16*give,.05*S(33.,33.4,t)*(1-S(34,34.3,t)),math.pi)
        bl=max(blink(t,26.6,27.9,32.4,33.6),S(36.5,36.8,t)*(1-S(37.0,37.3,t)))
        for l in G['lids']:l.rotation_euler.x=.75-1.95*bl
        ek=0.001 if t>30.2 else (1-.98*blink(t,26.6,27.9))
        for o in E:o.scale=(ek if t>30.2 else 1,ek if t>30.2 else 1,ek)
        C.view_layer.update();M=G['root'].matrix_world;tip=M@Vector((0,.268,.048));nose=P.r.matrix_world@Vector((0,.168,.0965));e=S(35.0,35.5,t);p=tip.lerp(nose,e);p.z+=.04*math.sin(math.pi*e);m.location=p;m.rotation_euler=(-1.5*e+.12*math.sin((t-35.5)*9)*math.exp(-max(0,t-35.5)*2.5)*(t>35.5),.1,.4);k=.92 if near else .001;m.scale=(k,)*3
        fly(ff,t);P.cam.data.dof.focus_distance=lerp(2.6,.75,float(near))-.30*S(34.9,35.4,t)*(1-S(37.4,38.2,t))
    return u,P.objs+T.objs+[(fl.data,'energy'),G['root'],m]+G['lids']+E+[f[0] for f in ff]+[(P.cam.data.dof,'focus_distance')]
def n4():
    moonset(100);rng=np.random.default_rng(25);path=lambda x,y:(np.abs(x)<.62)&(y<1.8);meadow(rng,path,(-2.4,2.4,-.2,5.5),62000)
    P=POV(20,6.5,1.1,down=-.12);comp((3.5,30),(.035,.062,.135),.42,.6,1.,.7,sky=.3);area((-.9,.1,1.3),(0,.7,.3),.6,1.7,(.55,.72,1.));area((.7,1.9,1.0),(0,1.2,.2),.3,1.6,(.55,.72,1.))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    T=Torch(P);ff=flies(14,rng,(-1.8,1.8,2.2,6,.5,1.3));MK=monkey();MK['root'].scale=(1.65,)*3
    Bo=Surf(lambda p:smin(box(p,(0,0,0),(4.6,3.0,1.5),1.1),ell(p,(1.6,.6,-.3),(3.2,2.6,1.4)),.8)+.09*np.sin(p[0]*2.1+1)*np.sin(p[1]*2.7),(-5.2,-3.6,-2),(5.2,3.8,2),.12);bo=mesh('boul',Bo.v,Bo.t,texmat('boulm','brown_mud_leaves_01',1.2,(.95,1.,1.)),None,.1);bo.location=(0,1.30,.12);[setattr(n_,'projection','BOX') or setattr(n_,'projection_blend',.35) for n_ in D.materials['boulm'].node_tree.nodes if n_.type=='TEX_IMAGE'];MZ=.262
    for i in range(26):a=rng.uniform(0,6.28);r=rng.uniform(.12,.34);x=.0+r*math.cos(a);y=1.24+.4*r*math.sin(a);peel((x,y,MZ+.022+rng.uniform(0,.02)),rng.uniform(0,6),rng.uniform(.9,1.3))
    m=mandarin();mine=mandarin();arm=marm('marm2')
    # slice handed over
    def u(t):
        tn=S(40.7,41.15,t);y0=-1.05*(1-tn);P.head((0,0,.30+.004*math.sin(t*1.8)),y0*.6,-.02,0);nod=.04*math.sin((t-46.0)*3)*S(46,46.2,t)*(1-S(47,47.4,t))
        ld=S(47.4,48.2,t);P.look(-y0*.45+.012*wob(t,1,.7),.012*wob(t,2,.7)+.05+nod-.17*ld,0);T.aim(-y0*.5+.02*wob(t,5,.8)*(1-tn),-.02+.01*wob(t,6,.8)-.16*ld,.62-.50*S(48.3,48.9,t))
        fr=S(41.0,41.1,t)*(1-S(43.3,43.6,t));ch=(1-fr);cw=math.sin(t*17)*ch;MK['root'].location=(0,1.24,MZ+.012+.003*cw);MK['root'].rotation_euler=(0,0,math.pi+.08);MK['head'].rotation_euler=(-.05+.05*cw-.10*fr,.10*S(44.2,44.6,t)*(1-S(45.4,45.8,t)),(.55*(1-S(41.0,41.1,t)))-.35*S(44.0,44.4,t)*(1-S(45.2,45.6,t)))
        C.view_layer.update();M=MK['root'].matrix_world;m.location=M@Vector((0,.066,.052+.010*max(0,cw)));m.rotation_euler=(.2,.1*cw,t*.0);m.scale=(1.05,)*3
        # my last one, on the nose
        nose=P.r.matrix_world@Vector((0,.168,.0965));g=S(50.05,50.45,t);r=S(49.55,49.95,t);mine.location=nose+Vector((.40*g,.10*g,.12*g));mine.rotation_euler=(-1.5,.1,.4);k=.92 if t<50.5 else .001;mine.scale=(k,)*3
        a=nose+Vector((lerp(.36,.030,r)+.40*g,lerp(.14,.004,r)+.10*g,lerp(.10,.030,r)+.12*g));arm.location=a;arm.rotation_euler=(-.25,0,math.pi/2+.25);k=1.1 if 49.4<t<50.6 else .001;arm.scale=(k,)*3
        fly(ff,t);P.cam.data.dof.focus_distance=lerp(1.12,.30,ld)
    return u,P.objs+T.objs+[MK['root'],MK['head'],m,mine,arm]+[f[0] for f in ff]+[(P.cam.data.dof,'focus_distance')]
SHOTS=dict(n1=n1,n2=n2,n3=n3,n4=n4)
from runner import go
if __name__=='__main__':go(SHOTS,CUT,FULL)
