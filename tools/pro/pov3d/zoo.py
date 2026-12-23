from lib import *
def feather(name,L,W,col,mat,parent,loc,rot,cup=.15,n=9,tipc=None):
    u=np.linspace(0,1,n);w=W*np.sin(np.pi*np.clip(u*.93+.07,0,1))**.6*(1-.25*u);v=[];t=[];c=[]
    for i in range(n):
        for s in(-1,-.5,0,.5,1):
            v.append((s*w[i],u[i]*L,-cup*W*s*s-cup*L*.35*u[i]**2));k=.75+.5*(abs(s)<.1)-.25*(abs(s)>.9);cc=np.array(col)*k
            if tipc is not None and abs(s)>.9:cc=np.array(tipc)
            c.append(cc)
    for i in range(n-1):
        for j in range(4):a=i*5+j;t.append((a,a+1,a+6,a+5))
    o=mesh(name,v,t,mat,np.clip(c,0,1),parent=parent);o.location=loc;o.rotation_euler=rot;return o
def bird(parent=None,seed=2,nb=30000):
    """great kiskadee, metres, +Y forward, feet at z=0"""
    rng=np.random.default_rng(seed);r=empty('bird',parent);b=empty('bbody',r,(0,0,.030));hd=empty('bhead',b,(0,.018,.034))
    fm=D.materials.get('feath') or hairmat(.45,.6,'feath');wm=D.materials.get('wing') or skinmat('wing',.55,900,.1);bk=D.materials.get('beak') or solid('beak',(.012,.011,.011),.3,Coat_Weight=.5)
    B=Surf(lambda p:smin(ell(p,(0,0,0),(2.7,3.7,2.85)),ell(p,(0,1.7,2.3),(1.9,1.9,2.0)),1.6),(-3.4,-4.6,-3.6),(3.4,4.6,5),.16)
    mesh('bb',B.v,B.t,wm,np.tile([.25,.15,.02],(len(B.v),1)),.01,parent=b)
    p,n=B.sample(nb,rng);yel=np.array([.78,.47,.0]);br=np.array([.10,.052,.022]);up=ss(.1,.9,n[:,2]*.7+p[:,2]*.18-.12*(p[:,1]>1.5)+.1)[:,None]*(p[:,1]<2.0)[:,None];wh=(ss(1.0,2.0,p[:,2])*ss(.4,1.2,p[:,1]))[:,None]
    c=yel*(1-up)+br*up;c=c*(1-wh)+np.array([.85,.83,.78])*wh;fur('bf',p,n,.85,np.stack([0*p[:,0],-1+0*p[:,0],-.7+0*p[:,0]],1),c,fm,.00042,.10,4,.12,scale=.01,parent=b,rng=rng)
    H=Surf(lambda p:smin(ell(p,(0,0,.9),(1.75,1.85,1.65)),ell(p,(0,1.1,.75),(1.0,1.2,.85)),.7),(-2.4,-2.6,-1.4),(2.4,2.9,3),.12);mesh('hh',H.v,H.t,wm,np.tile([.05,.04,.035],(len(H.v),1)),.01,parent=hd)
    p,n=H.sample(nb//2,rng);z=p[:,2]-.12*p[:,1];blk=np.array([.018,.014,.012]);wt=np.array([.88,.86,.82]);c=np.where((z>1.55)[:,None],blk,np.where((z>1.12)[:,None],wt,np.where((z>.35)[:,None],blk,wt)));cr=(np.abs(p[:,0])<.35)&(z>2.1);c[cr]=[.85,.42,.01]
    fur('hf',p,n,.42+.25*(z>1.9),np.stack([p[:,0]*.1,-np.ones(len(p)),-.25+.35*(z>1.9)],1),c,fm,.0003,.12,4,.1,scale=.01,parent=hd,rng=rng)
    # beak: two halves
    for k,(zz,q) in enumerate(((0,1),(0,-1))):
        G=Surf(lambda p:smax(ell(p,(0,0,0),(.62,2.6,.55)),(-p[2] if q>0 else p[2])-.02,.05),(-.8,-2.8,-.7),(.8,2.8,.7),.09);o=mesh('bk%d'%k,G.v,G.t,bk,None,.01,parent=hd);o.location=(0,.0195,.0072+(.0006 if q>0 else -.0006))
        if k:r['jaw']=o.name
    em=D.materials.get('beye') or eyemat((.035,.014,.006),.62,ir=.9);em.name='beye'
    for s in(1,-1):o=sphere(.0043,hd,(s*.0134,.0122,.0098),em,seg=32);o.rotation_euler=(0,0,-s*.75)
    for s in(1,-1):
        w=empty('w',b,(s*.0225,.012,.010));w.rotation_euler=(-.12,s*.10,s*.05)
        for row,(m,L,W) in enumerate(((7,.060,.0062),(8,.036,.0060),(9,.021,.0056))):
            for i in range(m):u=i/(m-1);feather('fe',L*(1-.18*u),W,br*(1.3-.25*row+.2*rng.random()),wm,w,(s*(.0018+.0011*row+.001*u),-.004*row*0-.006*u+.004*row,-.018*u+.010-.001*row),(math.pi-.12-.10*u,s*(1.25),s*(.03+.10*u)),.2,tipc=(.38,.20,.08))
    for i in range(7):feather('ta',.052,.0060,br*1.2,wm,b,((i-3)*.0022,-.030,-.004-abs(i-3)*.0006),(math.pi+.22,0,(i-3)*.055),.1,tipc=(.34,.17,.06))
    for s in(1,-1):
        for a,c_,ra in(((s*.010,.004,.006),(s*.010,.004,-.024),.0013),((s*.010,.004,-.0285),(s*.010,.020,-.029),.0011),((s*.010,.004,-.0285),(s*.016,.016,-.029),.0010),((s*.010,.004,-.0285),(s*.005,.016,-.029),.0010),((s*.010,.004,-.0285),(s*.010,-.008,-.029),.0010)):
            G=Surf(lambda p:cap(p,np.array(a)*100,np.array(c_)*100,ra*100,ra*80),tuple(np.minimum(a,c_)*100-.4),tuple(np.maximum(a,c_)*100+.4),.05);mesh('ft',G.v,G.t,bk,None,.01,parent=b)
    return dict(root=r,body=b,head=hd,jaw=D.objects[r['jaw']])
def scales(name,rough=.5,sc=95,b=.8,dist=.003,coat=.25,spec=.4):
    t=NT(name);a=t.n('Attribute',attribute_name='col');tc=t.n('TexCoord').outputs['Object'];v=t.n('TexVoronoi',{'Vector':tc,'Scale':sc},feature='SMOOTH_F1');v.inputs['Smoothness'].default_value=.35;e=t.n('TexVoronoi',{'Vector':tc,'Scale':sc},feature='DISTANCE_TO_EDGE').outputs[0];h=t.n('MapRange',{'Value':e,'From Min':0,'From Max':.12}).outputs[0]
    n=t.noise(14,6,tc);m=t.n('MixRGB',{'Fac':h,'Color1':(.25,.22,.18),'Color2':(1,1,1)},blend_type='MIX');c=t.n('MixRGB',{'Fac':1,'Color1':a.outputs[0],'Color2':m},blend_type='MULTIPLY');c2=t.n('MixRGB',{'Fac':.7,'Color1':c,'Color2':t.ramp(n,[(.3,(.35,.35,.35)),(.7,(1.35,1.3,1.1))])},blend_type='MULTIPLY')
    return t.done(t.n('BsdfPrincipled',{'Base Color':c2,'Roughness':rough,'Normal':t.bump(h,b,dist,t.bump(t.noise(160,3,tc),.25,.001)),'Coat Weight':coat,'Coat Roughness':.2,'Specular IOR Level':spec}))
def caiman(parent=None):
    """decimetres*0.1, +Y forward, water line about z=0"""
    r=empty('gena',parent);sm=scales('gsk',.62,135,.55,.0022,.04,.22)
    def f(p):
        q=[np.abs(p[0]),p[1],p[2]];w=.50+.10*np.cos((p[1]-2.6)*1.5)*(p[1]>1.4)
        d=box(p,(0,-.35,.02),(.78,.85,.36),.3);d=smin(d,smax(box([p[0]/np.maximum(w/.5,.6),p[1],p[2]],(0,1.5,-.02),(.52,1.75,.24),.22),p[2]-.42+.09*p[1],.2),.35)
        d=smin(d,ell(q,(.40,-.02,.40),(.25,.36,.27)),.14);d=smin(d,ell(q,(.13,2.95,.20),(.15,.2,.13)),.12);d=smin(d,ell(q,(.62,.7,.02),(.25,.8,.2)),.2)
        d=smax(d,-ell(q,(.47,.05,.44),(.16,.19,.14)),.05)
        lip=np.maximum(np.abs(p[2]+.10-.05*np.sin(p[1]*3.4)-.10*ss(.6,-.4,p[1]))-.016,-.3-p[1]);d=smax(d,-np.maximum(lip,-(d+.09)),.03)
        d=smin(d,cap(p,(0,-.8,-.15),(0,-4,-.25),.62,1.0),.4);d=smin(d,cap(p,(0,-4,-.25),(0,-11,-.35),1.0,.35),.5)
        y=p[1];k=.62;top=np.interp(y,[-11,-4,-.8],[.0,.76,.48]);yy=(y/k-np.floor(y/k))*k-k/2
        for x in(.18,.52):d=smin(d,np.maximum(ell([q[0],yy,p[2]],(x,0,top-x*.22),(.09,.24,.13)),np.maximum(y+1.4,-9-y)),.10)
        return d
    S=Surf(f,(-1.6,-11.5,-1.5),(1.6,3.5,1.2),.05);z=S.v[:,2];u=ss(-.25,.25,z)[:,None];c=np.array([.17,.15,.07])*(1-u)+np.array([.030,.042,.010])*u;bd=(np.sin(S.v[:,1]*2.6)>.55)[:,None]*u*.45;mesh('gm',S.v,S.t,sm,c*(1-bd),.1,parent=r)
    em=eyemat((.80,.50,.03),.55,slit=True,ir=.93);lm=scales('glid',.5,230,.5,.001);lids=[]
    for s in(1,-1):
        o=sphere(.0205,r,(s*.0445,.010,.0450),em,seg=40);o.rotation_euler=(.12,0,-s*.55)
        th=np.linspace(0,np.pi/2,12);ph=np.linspace(0,2*np.pi,33);v=np.array([[np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)] for a in th for b in ph])*.0219;t=[[i*33+j,i*33+j+1,(i+1)*33+j+1,(i+1)*33+j] for i in range(11) for j in range(32)]
        pv=empty('gl',r,(s*.0445,.010,.0450));pv.rotation_euler=(0,0,-s*.38);l=mesh('gld',v,t,lm,np.tile([.10,.10,.04],(len(v),1)),parent=pv);l.rotation_euler=(.75,0,0);lids.append(l)
    tm=solid('tooth',(.78,.70,.52),.25,Coat_Weight=.5)
    for s in(1,-1):
        for i in range(13):
            y=.45+i*.2;w=(.50+.10*math.cos((y-2.6)*1.5)*(y>1.4))*1.04;L=.10+.06*(i%3==1)
            bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=.0038,radius2=.0006,depth=L*.1);o=C.object;o.parent=r;o.location=(s*w*.1,y*.1,(-.10+.05*math.sin(y*3.4)-L*.45)*.1);o.rotation_euler=(math.pi,0,0);o.data.materials.append(tm)
            for q in o.data.polygons:q.use_smooth=True
    return dict(root=r,lids=lids)
def turtle(parent=None):
    r=empty('turtle',parent);sm=scales('tshell',.55,2.9,.7,.03,.1);sk=skinmat('tskin',.4,60,.4,coat=.4)
    S=Surf(lambda p:smax(ell(p,(0,0,0),(.62,.78,.50)),-p[2]-.02,.08),(-.8,-1,-.2),(.8,1,.7),.03);o=mesh('ts',S.v,S.t,sm,np.tile([.16,.115,.035],(len(S.v),1)),1,parent=r);o.scale=(.1,)*3;hd=empty('thead',r,(0,.075,.012))
    H=Surf(lambda p:smin(ell(p,(0,.28,.10),(.17,.23,.15)),cap(p,(0,-.3,-.02),(0,.2,.06),.11,.11),.08),(-.3,-.5,-.25),(.3,.6,.35),.014);st=(np.sin(H.v[:,0]*52)>.35)[:,None];mesh('th',H.v,H.t,sk,np.where(st,[.62,.44,.05],[.05,.085,.03]),.1,parent=hd)
    em=eyemat((.30,.22,.03),.6)
    for s in(1,-1):o=sphere(.0042,hd,(s*.0145,.035,.0145),em,seg=24);o.rotation_euler=(0,0,-s*.9)
    for x,y in((.5,.45),(-.5,.45),(.48,-.5),(-.48,-.5)):G=Surf(lambda p:ell(p,(x*1.12,y*1.1,.0),(.24,.16,.10)),(x*1.12-.3,y*1.1-.25,-.15),(x*1.12+.3,y*1.1+.25,.15),.02);st=(np.sin(G.v[:,0]*40)>.5)[:,None];mesh('tl',G.v,G.t,sk,np.where(st,[.55,.38,.05],[.05,.08,.03]),.1,parent=r)
    return dict(root=r,head=hd)
def monkey(parent=None):
    """squirrel monkey sitting, decimetres*.1, +Y forward"""
    rng=np.random.default_rng(5);r=empty('monkey',parent);hm=D.materials.get('capyhair') or hairmat(name='capyhair');sk=skinmat('mskin',.45,120,.15,sss=.2);gold=np.array([.42,.22,.035]);grey=np.array([.20,.17,.10]);wh=np.array([.80,.74,.62])
    B=Surf(lambda p:smin(smin(ell(p,(0,0,.55),(.36,.32,.58)),ell([np.abs(p[0]),p[1],p[2]],(.26,.18,.2),(.17,.36,.17)),.15),smin(cap([np.abs(p[0]),p[1],p[2]],(.30,.05,.88),(.42,.30,.50),.12,.085),cap([np.abs(p[0]),p[1],p[2]],(.42,.30,.50),(.24,.50,.14),.085,.06),.05),.08),(-.7,-.5,-.15),(.7,.8,1.3),.03);mesh('mb',B.v,B.t,sk,np.tile([.1,.07,.04],(len(B.v),1)),.1,parent=r)
    p,n=B.sample(26000,rng);g=ss(.15,.35,np.abs(p[:,0]))*ss(.75,.5,p[:,2]);c=grey*(1-g[:,None])+gold*g[:,None]*1.2;be=(ss(.12,.28,p[:,1])*ss(.22,.12,np.abs(p[:,0]))*(p[:,2]>.25))[:,None];c=c*(1-be)+wh*be;fur('mf',p,n,.14,np.stack([0*p[:,0],-.2+0*p[:,0],-1+0*p[:,0]],1),c,hm,.0003,.35,4,.3,scale=.1,parent=r,rng=rng)
    hd=empty('mhead',r,(0,.012,.128))
    H=Surf(lambda p:smin(smin(ell(p,(0,0,0),(.33,.36,.33)),ell(p,(0,.28,-.10),(.16,.16,.13)),.12),smax(ell([np.abs(p[0]),p[1],p[2]],(.34,-.03,.04),(.10,.06,.13)),-ell([np.abs(p[0]),p[1],p[2]],(.36,.03,.04),(.06,.05,.09)),.02),.04),(-.6,-.5,-.45),(.6,.6,.45),.018)
    mz=ss(.24,.34,H.v[:,1]-.3*np.abs(H.v[:,0]))*ss(.06,-.02,H.v[:,2]);mesh('mh',H.v,H.t,sk,np.array([.45,.26,.18])*(1-mz[:,None])+np.array([.02,.015,.013])*mz[:,None],.1,parent=hd)
    p,n=H.sample(22000,rng,lambda c,nn:1-.96*ss(.27,.33,c[:,1]-.3*np.abs(c[:,0]))*ss(.02,-.02,c[:,2]));X=np.abs(p[:,0]);face=ss(.10,.2,p[:,1])*ss(.20,.12,p[:,2]-.25*(X-.15)*(X>.1));cr=np.array([.05,.045,.02]);c=cr*(1-face[:,None])+wh*face[:,None];ey=np.sqrt((X-.125)**2+(p[:,2]-.055)**2)<.095;k=~(ey&(p[:,1]>.15));fur('mhf',p[k],n[k],(.10-.05*face)[k],np.stack([p[:,0],-1+0*p[:,0],.2+0*p[:,0]],1)[k],c[k],hm,.00025,.3,4,.2,scale=.1,parent=hd,rng=rng)
    em=eyemat((.20,.09,.02),.55,ir=.95)
    for s in(1,-1):o=sphere(.0088,hd,(s*.0128,.0268,.0065),em,seg=32);o.rotation_euler=(0,0,-s*.2)
    pts=[np.array([.25*math.sin(a*1.2),-.28-.55*a+.10*a*a,.12+.0*a-.35*math.sin(a*.9)]) for a in np.linspace(0,2.6,9)]
    G=Surf(lambda p:np.minimum.reduce([cap(p,a,b,.06,.06) for a,b in zip(pts[:-1],pts[1:])]),(-.5,-1.4,-.5),(.6,0,.4),.03);mesh('mt',G.v,G.t,sk,np.tile([.1,.08,.05],(len(G.v),1)),.1,parent=r);p,n=G.sample(9000,rng);c=np.where((p[:,1]<-.85)[:,None],[.02,.018,.015],grey);fur('mtf',p,n,.11,np.stack([0*p[:,0],-1+0*p[:,0],0*p[:,0]],1),c,hm,.0003,.4,4,.2,scale=.1,parent=r,rng=rng)
    return dict(root=r,head=hd)
def fishmat():
    t=NT('fish');a=t.n('Attribute',attribute_name='col');tc=t.n('TexCoord').outputs['Object'];mp=t.n('Mapping',{0:tc,'Scale':(.6,1.3,2.)}).outputs[0];v=t.n('TexVoronoi',{'Vector':mp,'Scale':13.},feature='DISTANCE_TO_EDGE').outputs[0];h=t.n('MapRange',{'Value':v,'From Max':.1}).outputs[0];gl=t.math('GREATER_THAN',t.n('TexWhiteNoise',{'Vector':t.n('TexVoronoi',{'Vector':tc,'Scale':30.}).outputs['Position']}).outputs[0],.75)
    return t.done(t.n('BsdfPrincipled',{'Base Color':a.outputs[0],'Metallic':.45,'Roughness':t.math('SUBTRACT',.36,t.math('MULTIPLY',gl,.22)),'Normal':t.bump(h,.22,.02),'Coat Weight':.08,'Coat Roughness':.1}))
def fish(parent=None,seed=0):
    """red-bellied piranha ~18cm, +Y forward. returns root + tail pivot"""
    rng=np.random.default_rng(seed);r=empty('fish',parent);fm=D.materials.get('fish') or fishmat()
    def f(p):
        q=[np.abs(p[0]),p[1],p[2]];d=ell(p,(0,0,0),(.24,.92,.62));d=smin(d,ell(p,(0,.62,-.10),(.22,.36,.38)),.2)
        d=smax(d,-np.maximum(np.maximum(np.abs(p[2]+.17+.5*(p[1]-.95)**2*0-.12*np.abs(p[0]))-.012,.72-p[1]),-(d+.12)),.03);d=smin(d,cap(p,(0,-.8,.0),(0,-1.12,0),.12,.07),.12);return d
    S=Surf(f,(-.4,-1.3,-.8),(.4,1.15,.8),.03);y,z=S.v[:,1],S.v[:,2];rd=(ss(.05,-.3,z)*ss(-.6,0,y))[:,None];c=np.array([.26,.29,.31])*(1-rd)+np.array([.75,.075,.012])*rd;c=c*(1-.6*ss(.15,.5,z))[:,None];o=mesh('fb',S.v,S.t,fm,c,1,parent=r);o.scale=(.09,)*3
    t=NT('fin');at=t.n('Attribute',attribute_name='col');w=t.n('TexWave',{'Vector':t.n('TexCoord').outputs['Object'],'Scale':9.,'Distortion':1.},bands_direction='Z');fmn=t.done(t.n('MixShader',{0:.4,1:t.n('BsdfPrincipled',{'Base Color':at.outputs[0],'Roughness':.4,'Normal':t.bump(w,.6,.03)}),2:t.n('BsdfTranslucent',{'Color':at.outputs[0]})}))
    def fin(pts,c,par,loc=(0,0,0)):
        pts=np.array(pts,float)
        for _ in range(3):nx=np.roll(pts,-1,0);pts=np.stack([.82*pts+.18*nx,.18*pts+.82*nx],1).reshape(-1,2)
        cen=pts.mean(0);v=[(0,*q) for q in pts]+[(0,*cen)];n=len(pts);o=mesh('fin',v,[(i,(i+1)%n,n) for i in range(n)],fmn,np.tile(c,(n+1,1)),1,parent=par);o.scale=(.09,)*3;o.location=loc;return o
    fin([(.1,.5),(-.05,.98),(-.3,.9),(-.5,.45),(-.1,.45)],[.10,.10,.11],r);fin([(-.15,-.5),(-.4,-.95),(-.62,-.6),(-.72,-.22),(-.3,-.35)],[.6,.08,.02],r);tp=empty('ftail',r,(0,-.095,0));fin([(.05,.07),(-.5,.62),(-.42,.2),(-.40,0),(-.42,-.2),(-.5,-.62),(.05,-.07)],[.09,.09,.10],tp)
    for s in(1,-1):o=fin([(.05,.05),(-.10,.12),(-.38,-.02),(-.30,-.2),(-.05,-.1)],[.6,.12,.03],r,(s*.021,.03,-.018));o.rotation_euler=(0,0,-s*.5)
    em=D.materials.get('feye') or eyemat((.5,.09,.02),.5,ir=.88);em.name='feye'
    for s in(1,-1):o=sphere(.0105,r,(s*.0125,.056,.008),em,seg=28);o.rotation_euler=(0,0,-s*1.25)
    return dict(root=r,tail=tp)
def mandarin(parent=None,r=.028):
    t=NT('mand');tc=t.n('TexCoord').outputs['Object'];v=t.n('TexVoronoi',{'Vector':tc,'Scale':620.}).outputs[0];n=t.noise(60,4,tc);c=t.n('MixRGB',{'Fac':n,'Color1':(.80,.19,.006),'Color2':(.95,.33,.012)});m=t.done(t.n('BsdfPrincipled',{'Base Color':c,'Roughness':.33,'Normal':t.bump(v,.35,.0006,t.bump(n,.25,.002)),'Subsurface Weight':.25,'Subsurface Radius':(.012,.004,.001),'Subsurface Scale':1.,'Coat Weight':.35,'Coat Roughness':.2}))
    e=empty('mand',parent);o=sphere(r,e,mat=m,seg=64);co=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',co);co=co.reshape(-1,3)/r;q=np.hypot(co[:,0],co[:,1]);co[:,2]*=.84;co[:,2]-=np.sign(co[:,2])*.07*np.exp(-(q/.2)**2);an=np.arctan2(co[:,1],co[:,0]);co*=(1+.012*np.cos(an*9)*np.exp(-(q/.5)**2))[:,None];o.data.vertices.foreach_set('co',(co*r).ravel())
    lm=skinmat('leaf',.55,0.1,0,coat=.05)
    for a,L in((.4,.042),(2.6,.033)):feather('lf',L,.0105,(.045,.16,.018),lm,e,(0,0,r*.76),(.35,0,a),.35,12)
    G=Surf(lambda p:cap(p,(0,0,0),(.12,.05,.6),.11,.08),(-.3,-.3,-.3),(.4,.4,.8),.04);mesh('stem',G.v,G.t,solid('stem',(.07,.09,.02),.7),None,.01,parent=e).location=(0,0,r*.72);return e
