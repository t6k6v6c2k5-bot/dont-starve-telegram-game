"""Film 3: Kapi tries to stay awake until midnight."""
import film
from film import *
CUT=dict(y1=(0,12.8),y2=(12.8,22.6),y3=(22.6,35.6),y4=(35.6,46.4),y5=(46.4,58.6));FULL=dict(y3=[(23.9,24.6)]);film.CUT=CUT
YW=3.5;WX=-1.0;WZ0,WZ1=.85,1.95;WW=.56
def quad(v,mat,name='q',uv=False):return mesh(name,np.array(v,float),[(0,1,2,3)],mat,smooth=False)
def bxm(c,b,r,mat,parent=None,rot=None,h=.06):
    Q=Surf(lambda p:box(p,(0,0,0),b,r),tuple(-q-.15 for q in b),tuple(q+.15 for q in b),h);o=mesh('bx',Q.v,Q.t,mat,None,.1,parent=parent);o.location=c
    if rot:o.rotation_euler=rot
    return o
def boxmap(m,st=1.):
    for n in m.node_tree.nodes:
        if n.type=='TEX_IMAGE':n.projection='BOX';n.projection_blend=.2
        if n.type=='NORMAL_MAP':n.inputs['Strength'].default_value=st
    return m
def wood(name='wood',c=(.30,.15,.06),sc=3.):
    t=NT(name);tc=t.n('TexCoord').outputs['Object'];mp=t.n('Mapping',{0:tc,'Scale':(1.,9.,9.)}).outputs[0];n=t.noise(sc,8,mp,dist=1.2);return t.done(t.n('BsdfPrincipled',{'Base Color':t.ramp(n,[(.3,tuple(.45*q for q in c)),(.7,c)]),'Roughness':.38,'Normal':t.bump(n,.12,.002),'Coat Weight':.25,'Coat Roughness':.2}))
def room(hours,morning=False,table=True,seed=3):
    rng=np.random.default_rng(seed);R={}
    if morning:hdri('kiara_1_dawn',math.radians(200),.42)
    else:hdri('rogland_clear_night',.4,.5,tint=(.55,.75,1.4))
    fl=texmat('parq','herringbone_parquet',.55,(1.05,.85,.68),wet=.35);wl=boxmap(texmat('wall','plastered_wall',.6,(.46,.60,.56) ),.5);wd=wood('trim',(.62,.58,.50));dk=wood('dark',(.20,.085,.03))
    terrain(lambda X,Y:X*0,-2.4,2.4,-1.6,YW,2,fl,'floor')
    a,b=WX-WW,WX+WW
    for q in([(-2.4,YW,0),(a,YW,0),(a,YW,2.6),(-2.4,YW,2.6)],[(b,YW,0),(2.4,YW,0),(2.4,YW,2.6),(b,YW,2.6)],[(a,YW,0),(b,YW,0),(b,YW,WZ0),(a,YW,WZ0)],[(a,YW,WZ1),(b,YW,WZ1),(b,YW,2.6),(a,YW,2.6)],[(-2.4,-1.6,0),(-2.4,YW,0),(-2.4,YW,2.6),(-2.4,-1.6,2.6)],[(2.4,-1.6,0),(2.4,-1.6,2.6),(2.4,YW,2.6),(2.4,YW,0)],[(-2.4,-1.6,2.6),(-2.4,YW,2.6),(2.4,YW,2.6),(2.4,-1.6,2.6)],[(-2.4,-1.6,0),(-2.4,-1.6,2.6),(2.4,-1.6,2.6),(2.4,-1.6,0)]):quad(q,wl)
    bxm((0,YW-.012,.07),(24,.16,.72),.05,wd)
    zc=(WZ0+WZ1)/2;hh=(WZ1-WZ0)/2
    for x,z,bx_,bz in((a,zc,.45,hh*10+.4),(b,zc,.45,hh*10+.4),(WX,WZ1,WW*10+.45,.45),(WX,zc,.16,hh*10),(WX,zc+.10,WW*10,.14)):bxm((x,YW-.02,z),(bx_,.35,bz),.06,wd)
    bxm((WX,YW-.09,WZ0-.03),(WW*10+1.2,1.3,.28),.1,wd)
    # outside
    sn=NT('snow');nn=sn.noise(9,6,sn.n('TexCoord').outputs['Object']);sn=sn.done(sn.n('BsdfPrincipled',{'Base Color':(.82,.87,.95),'Roughness':.6,'Normal':sn.bump(nn,.35,.03),'Subsurface Weight':.2,'Subsurface Radius':(.02,.03,.04),'Subsurface Scale':1.}))
    terrain(lambda X,Y:.42+.16*hills(X,Y)+.05*(Y-3.5),-9,7,YW+.05,16,120,sn,'snowg');fir=A('fir_sapling')
    for i in range(11):x=rng.uniform(-6,3);inst(fir[rng.integers(3)],(x,rng.uniform(6.2,12),.45),rng.uniform(0,6),rng.uniform(1.6,3.4))
    bxm((WX,YW+.07,WZ0+.012),(WW*10-.3,.7,.35),.3,sn)
    if not morning:sun((.75,-.35,.4),1.1,.02,(.55,.72,1.))
    fk=[]
    fm=solid('flake',(.95,.97,1.),.5,Emission_Color=(.8,.9,1.,1.),Emission_Strength=.25 if not morning else .1)
    for k in range(2):
        P_=np.c_[rng.uniform(-4,2,420),rng.uniform(YW+.25,YW+3.5,420),rng.uniform(0,3,420)];ic=np.array([(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)],float);T_=np.array([(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)]);v=(P_[:,None]+ic[None]*rng.uniform(.004,.010,(420,1,1))).reshape(-1,3);t=(T_[None]+np.arange(420)[:,None,None]*6).reshape(-1,3);fk.append(mesh('flk',v,t,fm))
    R['flakes']=fk
    # clock with working hands
    ck=empty('clock',None,(.02,YW-.24,0));ck.scale=(.93,)*3
    for o in A('vintage_grandfather_clock_01'):
        if 'wdg' in o.name:continue
        n=D.objects.new(o.name+'_c',o.data);C.scene.collection.objects.link(n);n.parent=ck;n.location=o.location
        if 'Minute' in o.name:R['mh']=n
        if 'Hour' in o.name:R['hh']=n
    hm=solid('hand',(1.,.72,.25),.3,Metallic=.6,Emission_Color=(1.,.72,.30,1.),Emission_Strength=.9)
    for q in('mh','hh'):
        o=R[q];o.data=o.data.copy();o.data.materials.clear();o.data.materials.append(hm)
        v=np.array([q_.co[:] for q_ in o.data.vertices]);f_=v[np.argmax(v[:,0]**2+v[:,2]**2)];R[q+'0']=math.atan2(f_[0],f_[2]);print('HAND',q,round(math.degrees(R[q+'0']),1),flush=True);o.location.y-=.012;o.scale=(1.2,1,1.2)
    # tree
    TX,TY=1.02,2.55;tr=empty('tree',None,(TX,TY,.16));f=inst(sorted(fir,key=lambda o:o.name)[0],(0,0,0),1.,1.42);f.parent=tr;cy=Surf(lambda p:np.maximum(np.sqrt(p[0]**2+p[1]**2)-(1.55+.18*p[2]),np.abs(p[2])-1.0)-.08,(-2.2,-2.2,-1.3),(2.2,2.2,1.3),.09);mesh('pot',cy.v,cy.t,wood('potw',(.32,.12,.05)),None,.1).location=(TX,TY,.11);R['tree']=(TX,TY,2.02)
    cols=[((1.,.62,.18),26.),((1.,.10,.06),18.),((.15,.95,.30),12.),((.20,.45,1.),20.)];k=.10 if morning else 1.;lm=[]
    for i,(c,st) in enumerate(cols):
        t=NT(f'lamp{i}');vv=t.n('Value');vv.outputs[0].default_value=st*k;lm.append((vv,st*k));t=t.done(t.n('Emission',{'Color':c,'Strength':vv}));o=sphere(.0095,None,mat=t,seg=12);o.hide_render=True;o.location.z=-3;lm[-1]+=(o,)
    prof=lambda z:.50*(1-(z-.28)/1.72)**.85+.02
    for i in range(130):
        u=i/129;z=.42+1.45*u;an=u*2*math.pi*8.5;r=prof(z)*rng.uniform(.86,1.0);o=D.objects.new('lp',lm[0 if rng.random()<.5 else rng.integers(1,4)][2].data);C.scene.collection.objects.link(o);o.location=(TX+r*math.cos(an),TY+r*math.sin(an),z+.02*math.sin(i*1.7))
    bm=[solid(f'ball{i}',c,.12,Metallic=.85,Coat_Weight=1.) for i,c in enumerate(((.75,.03,.03),(.85,.52,.10),(.75,.75,.78),(.03,.22,.42)))];bb=[]
    for m in bm:o=sphere(.034,None,mat=m,seg=32);o.hide_render=True;o.location.z=-3;bb.append(o)
    for i in range(46):
        z=rng.uniform(.40,1.75);an=rng.uniform(0,6.28);r=prof(z)*1.02;o=D.objects.new('bl',bb[rng.integers(4)].data);C.scene.collection.objects.link(o);o.location=(TX+r*math.cos(an),TY+r*math.sin(an),z-.03);o.scale=(rng.uniform(.75,1.15),)*3
    R['lamps']=[l[:2] for l in lm]
    # presents
    pp=[((.60,.03,.04),(.85,.62,.20)),((.04,.22,.12),(.85,.80,.70)),((.78,.72,.60),(.60,.03,.04)),((.05,.12,.30),(.80,.80,.82))]
    for i,(x,y,s,q) in enumerate(((.62,2.05,1.25,0),(1.05,1.92,1.0,1),(.78,1.78,.72,2),(1.42,2.05,1.1,3),(1.30,1.72,.65,0))):gift((x,y,s*.1),s,pp[q],rng.uniform(-.5,.5))
    # wall garland and rug
    for i in range(44):u=i/43;x=-2.3+4.6*u;z=2.32-.16*abs(math.sin(u*math.pi*3.));o=D.objects.new('wg',lm[0][2].data);C.scene.collection.objects.link(o);o.location=(x,YW-.03,z);o.scale=(1.3,)*3
    rg=NT('rug');uv=rg.n('SeparateXYZ',{0:rg.n('TexCoord').outputs['Object']});rr=rg.math('SQRT',rg.math('ADD',rg.math('MULTIPLY',uv.outputs[0],uv.outputs[0]),rg.math('MULTIPLY',uv.outputs[1],uv.outputs[1])));bd=rg.math('GREATER_THAN',rg.math('SINE',rg.math('MULTIPLY',rr,30.)),.55);rg=rg.done(rg.n('BsdfPrincipled',{'Base Color':rg.n('MixRGB',{'Fac':bd,'Color1':(.34,.030,.028),'Color2':(.72,.62,.46)}),'Roughness':.95,'Normal':rg.bump(rg.noise(420,2,rg.n('TexCoord').outputs['Object']),.8,.006)}))
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1.25,depth=.016);o=C.object;o.location=(0,1.1,.008);o.data.materials.append(rg)
    inst(A('Sofa_01')[0],(-1.62,1.75,0),1.45,1.)
    if table:
        for o in(bxm((0,.76,.205),(4.4,2.3,.20),.12,dk),):pass
        for x in(-.36,.36):
            for y in(.60,.92):bxm((x,y,.095),(.24,.24,.95),.08,dk)
    # light
    if morning:
        s_=sun((0,0,0),4.5,.02,(1.,.80,.55));s_.rotation_euler=Vector((.42,-.80,-.42)).to_track_quat('-Z','Y').to_euler();area((WX,YW-.15,zc),(0,.9,.2),1.05,42,(.86,.93,1.));area((0,-.4,2.4),(0,1.6,.3),1.8,62,(1,.95,.88));R['fire']=None
    else:
        fi=area((-2.0,.55,.55),(.2,1.3,.35),.7,48,(1,.50,.18));R['fire']=fi;area((-.15,2.35,2.25),(.02,YW-.3,1.60),.15,5.,(1,.86,.62));area((.15,-.9,2.2),(0,1.6,.4),.8,40,(1,.74,.48));area((TX-.35,TY-.85,1.5),(TX,TY,.9),.5,10,(1,.72,.40));area((WX,YW+.12,zc),(0,1.4,.2),1.,16,(.50,.68,1.));area((.5,2.0,2.2),(0,YW,1.4),.4,9,(1,.78,.50))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    R['hours']=hours;return R
def tick(R,t,h):
    R['mh'].rotation_euler=(0,2*math.pi*(h%1)-R['mh0'],0);R['hh'].rotation_euler=(0,2*math.pi*((h%12)/12)-R['hh0'],0)
    for k,o in enumerate(R['flakes']):o.location=(.25*math.sin(t*.5+k*2),0,-(t*(.32+.10*k))%3.0-1.5+ (1.5 if k else 0))
    for i,(v,st) in enumerate(R['lamps']):v.outputs[0].default_value=st*(.62+.38*math.sin(t*2.2+i*1.7))
    if R['fire']:R['fire'].data.energy=30*(1+.16*math.sin(t*9.1)*math.sin(t*5.3)+.10*math.sin(t*17))
def robjs(R):return [R['mh'],R['hh']]+R['flakes']+[(v.outputs[0],'default_value') for v,_ in R['lamps']]+([(R['fire'].data,'energy')] if R['fire'] else [])
def gift(loc,s,c,rz,lid=False):
    e=empty('gift',None,loc);e.rotation_euler=(0,0,rz);p=solid('gp',c[0],.42,Coat_Weight=.35,Coat_Roughness=.15);rb=solid('gr',c[1],.22,Coat_Weight=.7);b=1.;bxm((0,0,0),(b,b,b*.92),.03,p,e,h=.09).scale=(s,)*3;L=empty('glid',e,(0,0,.092*s))
    for q in((1.012,.16,.93),(.16,1.012,.93)):bxm((0,0,0),q,.01,rb,e,h=.05).scale=(s,)*3
    bxm((0,0,.012*s),(1.06,1.06,.17),.03,p,L,h=.06).scale=(s,)*3
    for q in((1.072,.17,.185),(.17,1.072,.185)):bxm((0,0,.012*s),q,.01,rb,L,h=.04).scale=(s,)*3
    for a in(.6,-.6,math.pi-.6,math.pi+.6):
        G=Surf(lambda p:np.maximum(np.abs(np.sqrt(((p[1]-.42)/.42)**2+(p[2]/.24)**2)-1)*.24-.028,np.abs(p[0])-.13+.09*np.abs(p[1]-.42)/.42)-.012,(-.3,-.1,-.35),(.3,1.,.35),.025);o=mesh('bow',G.v,G.t,rb,None,.1*s,parent=L);o.location=(0,0,.052*s);o.rotation_euler=(.35,0,a)
    return dict(root=e,lid=L)
def santa(par,at,s=1.,rot=(0,0,0)):
    r=empty('santa',par,at);r.scale=(s,)*3;r.rotation_euler=rot;fe=NT('felt');tc=fe.n('TexCoord').outputs['Object'];fe=fe.done(fe.n('BsdfPrincipled',{'Base Color':(.58,.012,.014),'Roughness':.9,'Normal':fe.bump(fe.noise(260,3,tc),.5,.002),'Sheen Weight':.4}))
    H=Surf(lambda p:smin(smin(cap(p,(0,0,0),(0,-.08,.75),.66,.44),cap(p,(0,-.08,.75),(.42,-.15,1.25),.44,.22),.2),cap(p,(.42,-.15,1.25),(.98,-.15,.95),.22,.10),.12),(-.9,-.95,-.75),(1.3,.8,1.7),.05);mesh('hat',H.v,H.t,fe,None,.1,parent=r)
    rng=np.random.default_rng(3);wm=D.materials.get('capyhair') or hairmat(name='capyhair');Tr=Surf(lambda p:np.sqrt((np.sqrt(p[0]**2+p[1]**2)-.62)**2+(p[2]+.05)**2)-.17,(-.95,-.95,-.4),(.95,.95,.3),.05);bs=solid('trimw',(.8,.78,.74),.9);mesh('trim',Tr.v,Tr.t,bs,None,.1,parent=r);p,n=Tr.sample(9000,rng);fur('trf',p,n,.13,n*0+[0,0,-1],np.tile([.85,.83,.78],(len(p),1)),wm,.0004,1.2,4,.2,curl=.4,scale=.1,parent=r,rng=rng)
    Pm=Surf(lambda p:ell(p,(1.02,-.15,.84),(.17,.17,.17)),(.8,-.4,.6),(1.25,.1,1.1),.03);mesh('pom',Pm.v,Pm.t,bs,None,.1,parent=r);p,n=Pm.sample(5000,rng);fur('pmf',p,n,.13,n[:,[1,2,0]],np.tile([.85,.83,.78],(len(p),1)),wm,.0004,1.4,4,.1,scale=.1,parent=r,rng=rng);return r
def beard(G):
    """white beard and moustache on the caiman jaw"""
    rng=np.random.default_rng(8);wm=D.materials.get('capyhair') or hairmat(name='capyhair');n=15000;y=rng.uniform(1.2,3.22,n);sd=rng.choice([-1,1],n);w=(.50+.10*np.cos((y-2.6)*1.5))*np.sqrt(np.clip((3.36-y)/.55,0,1))**.7;x=sd*w*rng.uniform(.55,1.03,n);z=-.14-.06*rng.random(n);p=np.stack([x,y,z],1);nr=np.stack([x*.6,np.where(y>2.9,.8,.1),-.5+0*x],1);nr/=np.linalg.norm(nr,axis=1,keepdims=True);L=.62+.75*ss(1.4,3.1,y)*rng.uniform(.75,1.1,n)
    fur('beard',p,nr,L,np.stack([x*.15,.25+0*x,-1+0*x],1),np.tile([.86,.84,.80],(n,1)),wm,.00055,.25,7,.55,curl=.10,scale=.1,parent=G['root'],rng=rng,droop=.35)
    n=4200;s=rng.choice([-1,1],n);u=rng.random(n);p=np.stack([s*(.06+.34*u),3.12-.42*u+.0*u,.10-.10*u],1)+rng.normal(0,.025,(n,3));fl=np.stack([s*1.,-.25+0*u,-.35+0*u],1);fur('must',p,np.tile([0.,.7,.7],(n,1)),.42,fl,np.tile([.86,.84,.80],(n,1)),wm,.0005,.35,6,.5,curl=.12,scale=.1,parent=G['root'],rng=rng,droop=.3)
def pile(n=14,at=(0,.80,.225)):
    M=[];r=.0275;k=0
    for lv,ps in enumerate(([(-1.5,-.8),(-.5,-.9),(.5,-.85),(1.5,-.8),(-1.1,.1),(0,0),(1.1,.1),(-.6,.95),(.6,.95)],[(-.6,-.4),(.55,-.35),(0,.5)],[(0,-.05)])):
        for x,y in ps:m=mandarin();m.location=(at[0]+x*2*r*1.02,at[1]+y*2*r,at[2]+r*.86+lv*r*1.45);m.rotation_euler=(.25*math.sin(k*2.1),.25*math.cos(k*3.3),k*1.9);M.append(m);k+=1
    return M
def spin(P,t,yaw=0,pitch=0,h=.33,nod=0):P.head((0,-.02,h+.004*math.sin(t*1.5)-.02*nod),yaw,.012*math.sin(t*1.5)+pitch-.16*nod,.03*nod)
def nyc(glare=.55):comp((3.,14.),(1.,.62,.34),.06,glare,1.1,.7,sky=1.)
def y1():
    R=room(18);P=POV(18,7.,.9,down=-.10);nyc();M=pile();rng=np.random.default_rng(1)
    def u(t):
        nod=.8*S(6.4,7.1,t)*(1-S(7.35,7.55,t));lk=.0+.10*S(2.4,3.2,t)*(1-S(6.,6.6,t));P.look(.015*wob(t,1,.6)+.03*lk,.012*wob(t,2,.6)+.05*S(2.4,3.2,t)*(1-S(5.8,6.4,t))-.03*S(10.2,10.9,t),0);spin(P,t,.02*wob(t,3,.5),-.05*S(10.2,10.9,t),nod=nod);tick(R,t,18.0+t*.002);P.cam.data.dof.focus_distance=2.6-1.75*S(10.,10.8,t)
    return u,P.objs+robjs(R)+[(P.cam.data.dof,'focus_distance')]
def y2():
    R=room(20,table=False);P=POV(20,8.,1.5,down=-.08);nyc();B=bird();MK=monkey();TX,TY,TZ=R['tree'];B['root'].scale=(1.5,)*3;MK['root'].scale=(1.7,)*3
    # monkey tangled in fairy lights
    lm=[o for o in D.objects if o.name.startswith('lp')][:1];gm=ledm((1.,.62,.18),22.)
    base=sphere(.0060,None,mat=gm,seg=12);base.hide_render=True;base.location.z=-3
    for i in range(46):u_=i/45;a=u_*2*math.pi*4.2;z=.012+.085*u_;r=.043-.010*u_+.006*math.sin(a*1.3);o=D.objects.new('mg',base.data);C.scene.collection.objects.link(o);o.parent=MK['root'];o.location=(r*math.cos(a),.004+r*math.sin(a)*1.05,z)
    area((-.70,.75,1.3),(-1.42,1.72,.55),.4,9,(1,.82,.6))
    ball=sphere(.021,MK['root'],(0,.062,.045),D.materials['ball0'],'mball',32)
    C.view_layer.update();hit=C.scene.ray_cast(C.evaluated_depsgraph_get(),(-1.42,1.72,1.4),(0,0,-1));mz=hit[1].z if hit[0] else .42;print('SOFA',hit[0],round(mz,3),hit[4].name if hit[4] else None,flush=True)
    def u(t):
        up=S(12.9,14.6,t)*(1-S(17.0,17.8,t));wn=S(18.0,18.9,t);y=.55*S(12.8,16.2,t)-.15*wn
        P.head((lerp(.36,.0,wn),y+.02,.34+.004*math.sin(t*1.5)),lerp(-.30,.60,wn),.24*up+.10*wn+.02,0);P.look(lerp(-.0,-.06,wn)+.015*wob(t,1,.6),.16*up+.10*wn+.012*wob(t,2,.6),0)
        B['root'].location=(TX,TY,TZ-.035+.004*math.sin(t*2));B['root'].rotation_euler=(0,.05*math.sin(t*1.3),math.pi+.30);e=S(15.3,15.4,t);B['head'].rotation_euler=(.10*S(16.,16.1,t),.35*e-.5*S(16.2,16.3,t),.25-.5*e);B['jaw'].rotation_euler=(-.3*max(0,math.sin((t-15.6)*22))*(15.6<t<16.0),0,0)
        MK['root'].location=(-1.42,1.72,mz);MK['root'].rotation_euler=(0,.03*math.sin(t*1.5),math.pi+.80);MK['head'].rotation_euler=(-.12+.14*math.sin(t*2.1),.12*math.sin(t*1.3),.4*math.sin(t*1.1));tick(R,t,20.4);P.cam.data.dof.focus_distance=2.2-.45*wn
    return u,P.objs+robjs(R)+[B['root'],B['head'],B['jaw'],MK['root'],MK['head'],(P.cam.data.dof,'focus_distance')]
def ledm(c,st):t=NT('led');return t.done(t.n('Emission',{'Color':c,'Strength':st}))
def y3():
    R=room(22);P=POV(18,7.,.9,down=-.10);nyc();G=caiman();G['root'].scale=(1.8,)*3;santa(G['root'],(0,-.035,.075),.92,(-.30,0,.0));beard(G);gf=gift((0,.70,.0),.72,((.60,.03,.04),(.85,.62,.20)),.25);m=mandarin();area((.25,.25,.95),(0,1.1,.35),.3,6.5,(1,.85,.66))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    def u(t):
        kn=sum(math.exp(-((t-x)/.05)**2) for x in(23.05,23.35,23.65));lk=S(23.2,23.6,t)*(1-S(24.6,25.1,t));P.look(-.30*lk+.015*wob(t,1,.6)+.004*kn,.012*wob(t,2,.6)+.02-.05*S(29.4,30.1,t)*(1-S(34.4,35.2,t)),0);spin(P,t,-.05*lk,0)
        en=S(24.7,26.0,t);gv=S(28.4,29.0,t);G['root'].location=(.03*(1-en)-.55*(1-en),lerp(1.55,1.34,en),lerp(-.05,.345,en)+.006*math.sin(t*1.4)-.02*gv*(1-S(29.0,29.6,t)));G['root'].rotation_euler=(.04+.05*math.sin(t*.9)-.10*gv*(1-S(29.2,29.8,t)),.05*math.sin(t*.8),math.pi+.35*(1-en)-.05)
        bl=blink(t,26.6,28.0,31.0,33.4)
        for l in G['lids']:l.rotation_euler.x=.75-1.95*bl
        s=S(28.5,29.1,t);gf['root'].location=(.0,lerp(1.02,.68,s),.225+.066+.09*math.sin(math.pi*s)*(s<1));gf['root'].rotation_euler=(0,0,.25+.5*(1-s));k=1 if t>28.45 else .001;gf['root'].scale=(k,)*3
        op=S(30.9,31.4,t);gf['lid'].location=(.13*op,.02*op,.066+.075*math.sin(math.pi*min(1,op*.75)));gf['lid'].rotation_euler=(0,1.25*op,.2*op);C.view_layer.update();rs=S(31.3,32.1,t);b=gf['root'].matrix_world.translation;m.location=(b.x,b.y,b.z+.045+.075*rs+.004*math.sin(t*2)*rs);m.rotation_euler=(0,.1*math.sin(t),t*.5);k=1.15 if t>30.9 else .001;m.scale=(k,)*3
        tick(R,t,22.);P.cam.data.dof.focus_distance=1.25-.42*S(29,29.6,t)
    return u,P.objs+robjs(R)+[G['root'],gf['root'],gf['lid'],m,(P.cam.data.dof,'focus_distance')]+G['lids']
def crew(asleep=0.):
    X=[]
    for i,(x,y,yaw,s,tn) in enumerate(((-.62,1.55,-2.55,.95,1.25),(.50,1.62,2.6,1.,1.05),(-.18,1.95,3.05,.92,1.45),(.16,1.32,2.95,.46,1.6))):c=capy(f'f{i}',None,36000,42000,seed=40+i,tone=tn,lid=.45);c['root'].scale=(s,)*3;X.append((c,x,y,yaw,s))
    santa(X[1][0]['head'],(0,-.045,.110),.62,(-.15,.15,0));return X
def crewup(X,t,a,lean=1.):
    for i,(c,x,y,yaw,s) in enumerate(X):b=math.sin(t*1.25+i*1.3);c['root'].location=(x,y,s*(.40-.12*a)+.004*b);c['root'].rotation_euler=(0,0,yaw);c['head'].rotation_euler=(.05+.03*b-.22*a,.05*wob(t,i,.4)+(.30*a*(-1)**i)*lean,.18*wob(t,i+3,.35)*(1-a));lids(c,max(.30+.7*a,blink(t,36.9+.9*i,40.2+.6*i,43+.5*i) if a<.5 else 0))
def y4():
    R=room(24);P=POV(18,8.,1.6,down=-.08);nyc();X=crew();M=pile(9)
    def u(t):
        n1=.9*S(41.0,41.7,t)*(1-S(41.95,42.1,t));n2=1.*S(44.8,46.0,t);nod=max(n1,n2);z=S(36.2,37.6,t)*(1-S(39.8,40.8,t));P.look(.012*wob(t,1,.6),.03+.012*wob(t,2,.6)+.235*z,0);spin(P,t,.02*wob(t,3,.5),.07*z,nod=nod);P.cam.data.lens=18+17*z;tick(R,t,23+58/60+(t-35.6)/3600.);crewup(X,t,0);P.cam.data.dof.focus_distance=1.7+1.6*z
    return u,P.objs+robjs(R)+sum([[c['root'],c['head']]+lidobjs(c) for c,*_ in X],[])+[(P.cam.data.dof,'focus_distance'),(P.cam.data,'lens')]
def snowy(m):
    m=m.copy();t=m.node_tree;b=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED']
    if not b:return m
    b=b[0];i=b.inputs['Base Color'];N=t.nodes.new;g=N('ShaderNodeNewGeometry');x=N('ShaderNodeSeparateXYZ');t.links.new(g.outputs['Normal'],x.inputs[0]);r_=N('ShaderNodeMapRange');t.links.new(x.outputs[2],r_.inputs[0]);r_.inputs[1].default_value=.15;r_.inputs[2].default_value=.75;q=N('ShaderNodeMixRGB');t.links.new(r_.outputs[0],q.inputs[0])
    if i.links:t.links.new(i.links[0].from_socket,q.inputs[1])
    q.inputs[2].default_value=(.85,.90,.97,1);t.links.new(q.outputs[0],i);return m
def y5():
    R=room(14,True);P=POV(18,8.,1.6,down=-.08);comp((3.,14.),(1.,.92,.80),.05,.22,1.6,.7,sky=1.);X=crew();MK=monkey();MK['root'].scale=(1.45,)*3;B=bird();B['root'].scale=(1.25,)*3;T=turtle();T['root'].scale=(1.7,)*3;fs=inst(sorted(A('fir_sapling'),key=lambda o:o.name)[2],(0,0,.043),0,.36);fs.parent=T['root'];fm=fs.data.copy();fs.data=fm;[fm.materials.__setitem__(i,snowy(m)) for i,m in enumerate(fm.materials)];b1=sphere(.0135,T['root'],(0,0,.318),D.materials['ball1'],'topb',24);[sphere(.0085,T['root'],(.05*math.cos(a)*q,.05*math.sin(a)*q,h),D.materials[f'ball{i%4}'],'sb',20) for i,(a,q,h) in enumerate(((-2.2,1.,.13),(-1.2,1.1,.12),(-1.7,.8,.19),(-2.6,.6,.22),(-.7,.7,.21),(-1.6,.45,.26)))];area((-.15,.25,.95),(.15,.75,.45),.3,5,(1,.95,.88));sn=D.materials['snow'];rng=np.random.default_rng(4)
    for i in range(9):a=rng.uniform(0,6.28);o=sphere(.012,T['root'],(.035*math.cos(a),.045*math.sin(a),.040),sn,seg=16);o.scale=(1.5,1.4,.5)
    for i in range(7):o=mandarin();o.location=(rng.uniform(-.35,.35),rng.uniform(.62,.92),.225+.024);o.rotation_euler=tuple(rng.uniform(-1,1,3))
    G=caiman();G['root'].scale=(1.3,)*3;santa(G['root'],(.012,-.035,.070),.9,(-.2,.45,.2));beard(G)
    def u(t):
        q=t-46.4;P.head((0,-.02,.33+.004*math.sin(t*1.5)-.02*(1-S(47.0,47.8,t))),-.10*S(52.4,53.3,t)*(1-.8*S(54.,57.,t)),.012*math.sin(t*1.5)-.10*(1-S(46.9,47.8,t))-.03*S(52.4,53.3,t),.03*(1-S(47,47.8,t)));P.look(.015*wob(t,1,.6)+.06*math.sin(q*.8)*(1-S(52,52.6,t))+.06*S(52.4,53.3,t),.012*wob(t,2,.6),0);crewup(X,t,1.)
        C.view_layer.update();h=X[0][0]['head'].matrix_world;MK['root'].location=h@Vector((0,-.05,.085));MK['root'].rotation_euler=(.10,.12,-2.6);MK['head'].rotation_euler=(.55+.02*math.sin(t*1.3),.35,.2);h=X[2][0]['head'].matrix_world;B['root'].location=h@Vector((0,-.05,.092));B['root'].rotation_euler=(0,0,math.pi-.2);B['head'].rotation_euler=(.6+.02*math.sin(t*1.5),.3,.4)
        G['root'].location=(-.40,1.30,.150+.004*math.sin(t*1.1));G['root'].rotation_euler=(.02,.06,math.pi+.50)
        for l in G['lids']:l.rotation_euler.x=.75-1.95
        w=t-52.0;x=lerp(.72,.10,min(1,max(0,w/5.6)));T['root'].location=(x,.745,.225+.012+.003*abs(math.sin(t*5)));T['root'].rotation_euler=(.02*math.sin(t*5),.035*math.sin(t*5+1),math.pi/2+.20);T['head'].rotation_euler=(.08,0,1.0*S(55.0,55.4,t)*(1-S(57.6,58.,t)));k=1 if t>51.6 else .001;T['root'].scale=(1.7*k,)*3
        tick(R,t,14.05);P.cam.data.dof.focus_distance=1.6-.80*S(52.6,53.4,t)
    return u,P.objs+robjs(R)+sum([[c['root'],c['head']]+lidobjs(c) for c,*_ in X],[])+[MK['root'],MK['head'],B['root'],B['head'],G['root'],T['root'],T['head'],(P.cam.data.dof,'focus_distance')]+G['lids']
SHOTS=dict(y1=y1,y2=y2,y3=y3,y4=y4,y5=y5)
from runner import go
if __name__=='__main__':go(SHOTS,CUT,FULL)
