import bpy,math,os,numpy as np
from mathutils import Vector,Matrix,Euler
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
C=bpy.context;D=bpy.data;AS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'as')
# ---------- sdf ----------
def ell(p,c,r):
    q=[p[i]-c[i] for i in range(3)];k0=np.sqrt(sum((q[i]/r[i])**2 for i in range(3)));k1=np.sqrt(sum((q[i]/r[i]**2)**2 for i in range(3)))+1e-9;return k0*(k0-1)/k1
def box(p,c,b,r):
    q=[np.abs(p[i]-c[i])-b[i]+r for i in range(3)];return np.sqrt(sum(np.maximum(a,0)**2 for a in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-r
def cap(p,a,b,ra,rb):
    a=np.array(a,float);b=np.array(b,float);ba=b-a;t=np.clip(sum((p[i]-a[i])*ba[i] for i in range(3))/(ba@ba),0,1);return np.sqrt(sum((p[i]-a[i]-t*ba[i])**2 for i in range(3)))-(ra+(rb-ra)*t)
def smin(a,b,k):h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k):return -smin(-a,-b,k)
def ss(a,b,x):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
class Surf:
    def __init__(s,f,lo,hi,h):
        n=[int((hi[i]-lo[i])/h)+2 for i in range(3)];g=np.meshgrid(*[lo[i]+h*np.arange(n[i]) for i in range(3)],indexing='ij',sparse=False)
        s.f=f;vol=f([a.astype(np.float32) for a in g]).astype(np.float32);v,t,_,_=marching_cubes(vol,0,spacing=(h,)*3);s.v=v+np.array(lo);s.t=t[:,::-1];s.n=s.grad(s.v,h*.6)
        fn=np.cross(s.v[s.t[:,1]]-s.v[s.t[:,0]],s.v[s.t[:,2]]-s.v[s.t[:,0]])
        if (fn*s.n[s.t[:,0]]).sum()<0:s.t=s.t[:,::-1]
        s.area=np.linalg.norm(fn,axis=1)
    def grad(s,p,e):
        g=np.stack([s.f([p[:,j]+(e if i==j else 0) for j in range(3)])-s.f([p[:,j]-(e if i==j else 0) for j in range(3)]) for i in range(3)],1);return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
    def sample(s,n,rng,dens=None):
        w=s.area.copy()
        if dens is not None:w=w*dens(s.v[s.t].mean(1),s.n[s.t[:,0]])
        i=rng.choice(len(s.t),n,p=w/w.sum());a,b=rng.random(n),rng.random(n);m=a+b>1;a[m],b[m]=1-a[m],1-b[m];c=np.stack([1-a-b,a,b],1)[:,:,None];T=s.t[i]
        N=(s.n[T]*c).sum(1);return (s.v[T]*c).sum(1),N/np.linalg.norm(N,axis=1,keepdims=True)
def link(o,parent=None,loc=None,rot=None,sc=None):
    C.scene.collection.objects.link(o)
    if parent:o.parent=parent
    if loc is not None:o.location=loc
    if rot is not None:o.rotation_euler=rot
    if sc is not None:o.scale=(sc,)*3 if np.isscalar(sc) else sc
    return o
def empty(name='e',parent=None,loc=(0,0,0)):return link(D.objects.new(name,None),parent,loc)
def mesh(name,v,t,mat=None,col=None,scale=1,smooth=True,parent=None):
    m=D.meshes.new(name);v=np.asarray(v,np.float32)*scale;t=np.asarray(t,np.int32);k=t.shape[1]
    m.vertices.add(len(v));m.vertices.foreach_set('co',v.ravel());m.loops.add(t.size);m.loops.foreach_set('vertex_index',t.ravel());m.polygons.add(len(t));m.polygons.foreach_set('loop_start',np.arange(0,t.size,k,dtype=np.int32));m.update(calc_edges=True)
    m.polygons.foreach_set('use_smooth',np.full(len(t),smooth))
    if col is not None:a=m.attributes.new('col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[col,np.ones(len(v))].astype(np.float32).ravel())
    if mat:m.materials.append(mat)
    m.validate();return link(D.objects.new(name,m),parent)
def fur(name,p,nrm,L,flow,col,mat,rad=.0002,lift=.35,seg=5,clump=.0,curl=.0,scale=1,parent=None,rng=None,droop=0.):
    rng=rng or np.random.default_rng(1);n=len(p);L=np.broadcast_to(L,(n,))[:,None]*rng.uniform(.7,1.15,(n,1))
    fl=flow-(flow*nrm).sum(1,keepdims=True)*nrm;fl/=np.linalg.norm(fl,axis=1,keepdims=True)+1e-6
    j=rng.normal(0,1,(n,3));d=fl+nrm*lift+j*.16;d/=np.linalg.norm(d,axis=1,keepdims=True)
    P=np.zeros((n,seg,3),np.float32);bend=fl*.35-nrm*.18*lift+np.array([0,0,-droop])
    for k in range(seg):
        u=k/(seg-1);P[:,k]=p-nrm*L*.05+L*(d*u+bend*u*u*.5)+(j[:,[1,2,0]]*curl*L*np.sin(u*6+j[:,:1]*3) if curl else 0)
    if clump:
        from scipy.spatial import cKDTree
        m=max(1,n//14);c=rng.choice(n,m,False);_,q=cKDTree(p[c]).query(p);q=c[q]
        for k in range(1,seg):u=k/(seg-1);P[:,k]+=(P[q,k]-P[:,k])*clump*u**1.5
    cu=D.hair_curves.new(name);cu.add_curves([seg]*n)
    cu.attributes['position'].data.foreach_set('vector',(P*scale).ravel())
    r=np.linspace(1,.12,seg)[None]*rad*rng.uniform(.7,1.3,(n,1));a=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT');a.data.foreach_set('value',r.astype(np.float32).ravel())
    v=np.clip(np.broadcast_to(col,(n,3))*rng.uniform(.7,1.3,(n,1)),0,1);a=cu.attributes.new('col','FLOAT_COLOR','CURVE');a.data.foreach_set('color',np.c_[v,np.ones(n)].astype(np.float32).ravel())
    cu.materials.append(mat);return link(D.objects.new(name,cu),parent)
# ---------- materials ----------
class NT:
    def __init__(s,name):s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear();s.out=s.n('OutputMaterial')
    def n(s,k,ins=None,**kw):
        o=s.t.nodes.new('ShaderNode'+k)
        for a,b in kw.items():setattr(o,a,b)
        for a,b in (ins or {}).items():s.set(o.inputs[a],b)
        return o
    def set(s,i,b):
        if isinstance(b,bpy.types.NodeSocket):s.t.links.new(b,i)
        elif isinstance(b,bpy.types.Node):s.t.links.new(b.outputs[0],i)
        else:
            if hasattr(i.default_value,'__len__') and not np.isscalar(b) and len(b)==3 and len(i.default_value)==4:b=(*b,1)
            i.default_value=b
    def done(s,sh,disp=None):
        s.set(s.out.inputs['Surface'],sh)
        if disp is not None:s.set(s.out.inputs['Displacement'],disp)
        return s.m
    def ramp(s,f,stops):
        r=s.n('ValToRGB',{0:f});e=r.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for q,(p,c) in zip(e,stops):q.position=p;q.color=(*c,1) if len(c)==3 else c
        return r.outputs[0]
    def noise(s,scale,detail=4,vec=None,dim='3D',w=None,rough=.55,dist=0):
        o=s.n('TexNoise',{'Scale':scale,'Detail':detail,'Roughness':rough,'Distortion':dist},noise_dimensions=dim)
        if vec is not None:s.set(o.inputs['Vector'],vec)
        if w is not None:s.set(o.inputs['W'],w)
        return o.outputs[0]
    def math(s,op,a,b=0,c=None):
        o=s.n('Math',operation=op);s.set(o.inputs[0],a);s.set(o.inputs[1],b)
        if c is not None:s.set(o.inputs[2],c)
        return o.outputs[0]
    def bump(s,h,st=.3,dist=.01,nrm=None):
        o=s.n('Bump',{'Height':h,'Strength':st,'Distance':dist})
        if nrm is not None:s.set(o.inputs['Normal'],nrm)
        return o.outputs[0]
FAST=True
def hairmat(rough=.35,rr=.4,name='hair'):
    t=NT(name);a=t.n('Attribute',attribute_name='col')
    if FAST:
        c=t.n('Gamma',{0:a.outputs[0],1:.80}).outputs[0];gl=t.n('BsdfHair',{'Color':(.9,.8,.7),'Offset':-.05,'RoughnessU':rough*.7,'RoughnessV':.5},component='Reflection');tr=t.n('BsdfHair',{'Color':t.n('MixRGB',{'Fac':1,'Color1':c,'Color2':(1.5,1.25,1.)},blend_type='MULTIPLY'),'RoughnessU':.35,'RoughnessV':.6},component='Transmission')
        return t.done(t.n('MixShader',{0:.09,1:t.n('MixShader',{0:.28,1:t.n('BsdfDiffuse',{'Color':c}),2:tr}),2:gl}))
    return t.done(t.n('BsdfHairPrincipled',{'Color':a.outputs[0],'Roughness':rough,'Radial Roughness':rr,'Random Roughness':.2},parametrization='COLOR'))
def skinmat(name,rough=.5,scale=60,b=.25,sss=0.,coat=0.,dist=.002):
    t=NT(name);a=t.n('Attribute',attribute_name='col');tc=t.n('TexCoord').outputs['Object'];v=t.n('TexVoronoi',{'Vector':tc,'Scale':scale}).outputs[0];return t.done(t.n('BsdfPrincipled',{'Base Color':a.outputs[0],'Roughness':rough,'Normal':t.bump(v,b,dist),'Subsurface Weight':sss,'Subsurface Radius':(.01,.004,.002),'Subsurface Scale':1.,'Coat Weight':coat,'Coat Roughness':.12}))
def solid(name,c,rough=.5,**k):
    t=NT(name);return t.done(t.n('BsdfPrincipled',{'Base Color':c,'Roughness':rough,**{a.replace('_',' '):b for a,b in k.items()}}))
def sphere(r,parent=None,loc=(0,0,0),mat=None,name='s',seg=48,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=r);o=C.object;o.name=name
    for p in o.data.polygons:p.use_smooth=True
    if parent:o.parent=parent
    o.location=loc;o.scale=sc
    if mat:o.data.materials.append(mat)
    return o
def eyemat(iris=(.09,.035,.012),pupil=.42,slit=False,ir=.8):
    # forward = +Y in object space, radius normalised to 1
    t=NT('eye');s=t.n('SeparateXYZ',{0:t.n('TexCoord').outputs['Normal']})
    x=t.math('ABSOLUTE',s.outputs[0]);z=t.math('ABSOLUTE',s.outputs[2]);f=t.math('GREATER_THAN',s.outputs[1],0)
    r=t.math('SQRT',t.math('ADD',t.math('MULTIPLY',x,x),t.math('MULTIPLY',z,z)))
    pr=t.math('SQRT',t.math('ADD',t.math('MULTIPLY',t.math('MULTIPLY',x,x),26. if slit else 1.),t.math('MULTIPLY',z,z)))
    pm=t.n('MapRange',{'Value':pr,'From Min':pupil-.02,'From Max':pupil+.03}).outputs[0];im=t.n('MapRange',{'Value':r,'From Min':ir-.05,'From Max':ir+.03}).outputs[0]
    nz=t.noise(9,5,t.n('TexCoord').outputs['Normal'],dist=2);i2=t.n('MixRGB',{'Fac':nz,'Color1':tuple(c*.45 for c in iris),'Color2':tuple(min(1,c*2.4) for c in iris)})
    a=t.n('MixRGB',{'Fac':pm,'Color1':(.002,.002,.002),'Color2':i2});b=t.n('MixRGB',{'Fac':im,'Color1':a,'Color2':(.035,.022,.016)})
    return t.done(t.n('BsdfPrincipled',{'Base Color':b,'Roughness':.25,'Coat Weight':1.,'Coat Roughness':.0,'Coat IOR':1.45}))
# ---------- capybara (decimetres; +Y forward, +Z up) ----------
def capy_head_sdf(p):
    X=np.abs(p[0]);q=[X,p[1],p[2]]
    d=ell(q,(0,-.35,.18),(.84,1.05,.84));d=smin(d,box(q,(0,1.02,.02),(.60,1.05,.64),.42),.55)
    d=smin(d,ell(q,(.42,-.05,-.22),(.52,.85,.62)),.4);d=smin(d,ell(q,(0,1.0,-.62),(.40,.95,.26)),.22)
    d=smin(d,ell(q,(.26,1.78,-.08),(.36,.36,.44)),.25)                       # upper lip pads
    d=smin(d,ell(q,(0,1.93,.40),(.40,.22,.25)),.2);d=smin(d,ell(q,(0,1.3,.62),(.36,.8,.12)),.3)
    d=smin(d,ell(q,(.60,.14,.62),(.24,.40,.22)),.22)                         # brow
    d=smax(d,-ell(q,(.24,2.10,.44),(.085,.16,.055)),.07)                      # nostril
    d=smax(d,-box(q,(0,2.1,.03),(.014,.14,.30),.012),.06)                     # philtrum
    my=-.34+.10*ss(.1,.6,X)*1.0;d=smax(d,-(np.abs(p[2]-my)-.012+np.maximum(0,.75-p[1])*.3),.05) if False else d
    lip=np.maximum(np.abs(p[2]-(-.40+.16*(X/.6)**2))-.014,.55-p[1]);d=smax(d,-np.maximum(lip,-(d+.10)),.05)
    d=smax(d,-ell(q,(.80,.20,.52),(.15,.19,.15)),.06)                          # orbit
    e=ell(q,(.64,-.86,.98),(.20,.13,.27));e=smax(e,-ell(q,(.70,-.72,1.03),(.12,.12,.19)),.05);return smin(d,e,.10)
def capy_body_sdf(p):
    q=[np.abs(p[0]),p[1],p[2]]
    d=smin(cap(p,(0,-.3,-.05),(0,-2.4,-1.0),.86,1.35),ell(p,(0,-4.6,-1.25),(1.75,2.9,1.65)),1.0);d=smin(d,ell(p,(0,-6.6,-1.25),(1.55,1.5,1.55)),.9)
    for a,b,c,r in(((.85,-2.7,-1.7),(.9,-2.75,-3.0),(.9,-2.55,-4.15),(.62,.36,.27)),((1.0,-6.3,-1.8),(1.1,-6.75,-3.1),(1.1,-6.3,-4.15),(.85,.42,.27))):
        d=smin(d,smin(cap(q,a,b,r[0],r[1]),cap(q,b,c,r[1],r[2]),.2),.45);d=smin(d,ell(q,(c[0],c[1]+.28,c[2]-.05),(.34,.5,.17)),.15)
    return d
FUR=np.array([.125,.046,.014]);_cache={}
def capy_parts():
    if _cache:return _cache
    h=Surf(capy_head_sdf,(-1.3,-1.6,-1.2),(1.3,2.4,1.5),.028);b=Surf(capy_body_sdf,(-2.2,-8.5,-4.6),(2.2,.9,.9),.075);_cache.update(h=h,b=b);return _cache
def bare(p):  # 1 = naked skin (nose pad, lips, eyelids, inner ear)
    X=np.abs(p[:,0]);r=ss(2.0,2.10,p[:,1])*ss(.22,.32,p[:,2]);r=np.maximum(r,ss(.05,.02,np.abs(p[:,2]-(-.40+.16*(X/.6)**2)))*ss(1.2,1.5,p[:,1]))
    e=np.sqrt(((X-.80)/.17)**2+((p[:,1]-.20)/.235)**2+((p[:,2]-.52)/.175)**2);r=np.maximum(r,ss(1.12,.95,e));i=np.sqrt(((X-.70)/.13)**2+((p[:,1]+.70)/.13)**2+((p[:,2]-1.03)/.2)**2);return np.maximum(r,.8*ss(1.1,.85,i))
def capy(name='capy',parent=None,nh=70000,nb=90000,body=True,seed=1,tone=1.,whisk=True,lid=.12):
    rng=np.random.default_rng(seed);S=capy_parts();root=empty(name,parent);head=empty(name+'_head',root);S1=.1
    hm=D.materials.get('capyhair') or hairmat(name='capyhair');sm=D.materials.get('capyskin') or skinmat('capyskin',.42,90,.35,coat=.25,dist=.0006)
    h=S['h'];br=bare(h.v)[:,None];sk=np.array([.10,.055,.032])*(1-br)+np.array([.020,.014,.012])*br;mesh(name+'_h',h.v,h.t,sm,sk,S1,parent=head)
    p,n=h.sample(nh,rng,lambda c,nn:(1-bare(c))*(1+1.2*ss(.2,1.6,c[:,1])))
    X=np.abs(p[:,0]);L=.34-.24*ss(-.3,1.3,p[:,1]);L=np.where((p[:,2]>.86)&(p[:,1]<-.55)&(X>.45),.10,L);L=L*(1-.6*ss(.32,.2,np.sqrt((X-.8)**2+(p[:,1]-.2)**2+(p[:,2]-.52)**2)))
    fl=np.stack([p[:,0]*.25,-np.ones(len(p)),-.25-.3*(p[:,2]<0)],1);front=ss(1.75,2.0,p[:,1])[:,None];fl=fl*(1-front)+np.stack([p[:,0]*1.5,0*X,-.8+0*X],1)*front
    dark=ss(1.15,1.95,p[:,1])*ss(-.35,.3,p[:,2])*.86;dark=np.maximum(dark,.5*ss(.42,.25,np.sqrt((X-.8)**2+(p[:,1]-.2)**2+(p[:,2]-.52)**2)));c=FUR*tone*(1-dark)[:,None]*np.array([1,1,1])+(np.array([.10,.075,.045])*ss(.1,-.7,p[:,2])[:,None])
    fur(name+'_hf',p,n,L,fl,c,hm,.00033,.30,5,.35,scale=S1,parent=head,rng=rng,droop=.1)
    if whisk:
        q=rng.uniform(0,1,(46,3));w=np.c_[np.where(q[:,0]>.5,1,-1)*(.45+.12*q[:,1]),1.45+.45*q[:,2],-.22+.36*q[:,1]];g=h.grad(w,.02);dd=h.f([w[:,i] for i in range(3)])[:,None];w=w-g*dd
        fur(name+'_wh',w,g,rng.uniform(.5,1.2,46),np.stack([w[:,0]*1.6,-.7+0*w[:,0],-.35+0*w[:,0]],1),np.array([.10,.07,.05]),hm,.00022,1.1,8,scale=S1,parent=head,rng=rng,droop=.25)
    eyes=[]
    em=D.materials.get('ceye')
    if not em:em=eyemat((.10,.040,.014),.5,ir=.86);em.name='ceye'
    for s in(1,-1):
        pv=empty(name+'_eye',head,(s*.0785,.022,.0535));sphere(.0168,pv,mat=em,seg=40);pv.rotation_euler=(.05,0,-s*1.02);eyes.append(pv)
        # upper lid: a dome that rotates down for blinking
        ld=empty(name+'_lid',head,(s*.0785,.022,.0535));th=np.linspace(0,np.pi/2*.98,14);ph=np.linspace(0,2*np.pi,41);v=np.array([[np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)] for a in th for b in ph])*.0179;t=np.array([[i*41+j,i*41+j+1,(i+1)*41+j+1,(i+1)*41+j] for i in range(13) for j in range(40)])
        o=mesh(name+'_l',v,t,sm,np.tile([.055,.03,.018],(len(v),1)),1,parent=ld);o.rotation_euler=(0,0,0);ld.rotation_mode='ZXY';ld.rotation_euler=(0,0,-s*1.02);o.rotation_mode='XYZ';o.rotation_euler=(.95-2.1*lid,0,0);o['lid']=1;eyes.append(o)
    out=dict(root=root,head=head,eyes=eyes)
    if body:
        b=S['b'];col=np.tile([.10,.055,.032],(len(b.v),1));mesh(name+'_b',b.v,b.t,sm,col,S1,parent=root)
        p,n=b.sample(nb,rng);L=.42+.12*ss(-2,-5,p[:,1])-.25*ss(-2.6,-3.6,p[:,2]);fl=np.stack([p[:,0]*.1,-np.ones(len(p)),-.55+0*p[:,0]],1);c=FUR*tone*(1-.25*ss(-1.6,-2.8,p[:,2]))[:,None]+np.array([.05,.035,.02])*ss(-.3,-1.6,p[:,2])[:,None]
        fur(name+'_bf',p,n,L,fl,c,hm,.0005,.28,5,.45,scale=S1,parent=root,rng=rng,droop=.15)
    return out
def paw(name='paw',parent=None,s=1,seed=3,LEN=2.6):
    """fore paw, origin at the wrist, pointing +Y (decimetres)"""
    rng=np.random.default_rng(seed)
    tips=[(-.30,.92),(-.10,1.12),(.12,1.10),(.31,.86)]
    def f(p):
        d=smin(cap(p,(0,-LEN,.25*LEN/2.6),(0,0,0),.40+.012*(LEN-2.6),.27),ell(p,(0,.28,-.02),(.34,.42,.17)),.25)
        for x,y in tips:d=smin(d,smin(cap(p,(x*.55,.35,-.02),(x*.95,y*.72,.06),.13,.105),cap(p,(x*.95,y*.72,.06),(x,y,-.05),.105,.085),.05),.07)
        for (a,b),(c,e) in zip(tips[:-1],tips[1:]):d=smin(d,box(p,((a+c)*.42,.52,-.03),(.07,.24,.02),.018),.08)
        return d
    S=Surf(f,(-.9,-LEN-.7,-.6),(.9,1.4,1.5 if LEN>3 else .8),.024 if LEN<3 else .03);r=empty(name,parent);sm=D.materials.get('capyskin') or skinmat('capyskin',.42,90,.35,coat=.25,dist=.0006);hm=D.materials.get('capyhair') or hairmat(name='capyhair')
    b=ss(.35,.75,S.v[:,1])[:,None];mesh(name+'_m',S.v*[s,1,1],S.t if s>0 else S.t[:,::-1],sm,np.array([.09,.05,.03])*(1-b)+np.array([.035,.024,.02])*b,.1,parent=r)
    p,n=S.sample(int(26000*LEN/2.6),rng,lambda c,nn:1-.8*ss(.45,.85,c[:,1]));fl=np.stack([0*p[:,0],1+0*p[:,0],-.1+0*p[:,0]],1);p=p*[s,1,1];n=n*[s,1,1]
    fur(name+'_f',p,n,.20-.13*ss(-.6,.5,p[:,1]),fl,FUR*(1-.45*ss(-.5,.6,p[:,1]))[:,None],hm,.0003,.25,4,.3,scale=.1,parent=r,rng=rng)
    nm=D.materials.get('claw') or solid('claw',(.045,.032,.026),.28,Coat_Weight=.4)
    for x,y in tips:
        g=Surf(lambda q:smax(cap(q,(0,-.05,.015),(0,.17,-.05),.062,.022),-(q[2]+.055),.03),(-.1,-.15,-.12),(.1,.24,.12),.01);mesh('claw',g.v*[s,1,1]+[x*s,y,-.02],g.t if s>0 else g.t[:,::-1],nm,None,.1,parent=r)
    return r
# ---------- scene ----------
def reset(w=540,h=960,spp=16,fps=24):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=C.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=4;c.diffuse_bounces=2;c.glossy_bounces=2;c.transmission_bounces=2;c.transparent_max_bounces=10;c.sample_clamp_indirect=4;c.sample_clamp_direct=0;c.caustics_reflective=False;c.caustics_refractive=False;c.blur_glossy=.5
    s.render.use_persistent_data=True;s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100;s.render.fps=fps;s.render.threads_mode='AUTO';s.view_settings.view_transform='AgX'
    try:s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e:print(e)
    s.render.image_settings.file_format='PNG';s.cycles_curves.shape='RIBBONS';s.cycles_curves.subdivisions=2;_cache_clear();return s
def _cache_clear():pass
def hdri(name,rot=0,st=1.,cam=True,tint=(1,1,1),pitch=0):
    w=D.worlds.new('w');C.scene.world=w;w.use_nodes=True;t=w.node_tree;n=t.nodes;n.clear();o=n.new('ShaderNodeOutputWorld');b=n.new('ShaderNodeBackground');e=n.new('ShaderNodeTexEnvironment');e.image=D.images.load(f'{AS}/hdri/{name}.hdr');m=n.new('ShaderNodeMapping');m.inputs['Rotation'].default_value=(pitch,0,rot);tc=n.new('ShaderNodeTexCoord');mx=n.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[2].default_value=(*tint,1)
    t.links.new(tc.outputs['Generated'],m.inputs[0]);t.links.new(m.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],mx.inputs[1]);t.links.new(mx.outputs[0],b.inputs[0]);b.inputs[1].default_value=st;t.links.new(b.outputs[0],o.inputs[0]);w.cycles.sampling_method='MANUAL';w.cycles.sample_map_resolution=1024;return m,b
def camera(loc,look,lens=24,f=2.8,focus=1.):
    c=D.cameras.new('cam');o=link(D.objects.new('cam',c));C.scene.camera=o;c.sensor_fit='VERTICAL';c.sensor_height=36;c.lens=lens;c.clip_start=.004;c.dof.use_dof=True;c.dof.aperture_fstop=f;c.dof.focus_distance=focus;aim(o,loc,look);return o
def aim(o,loc,look,roll=0):
    o.location=loc;d=Vector(look)-Vector(loc);q=d.to_track_quat('-Z','Y');o.rotation_mode='QUATERNION';o.rotation_quaternion=q@Euler((0,0,roll)).to_quaternion()
def sun(rot,st=3,ang=.01,col=(1,.8,.6)):
    l=D.lights.new('sun','SUN');l.energy=st;l.angle=ang;l.color=col;return link(D.objects.new('sun',l),None,(0,0,5),rot)
def area(loc,look,size,p,col=(1,1,1)):
    l=D.lights.new('area','AREA');l.energy=p;l.size=size;l.color=col;o=link(D.objects.new('area',l));aim(o,loc,look);return o
def asset(name):
    f=f'{AS}/{name}/{name}.blend'
    with D.libraries.load(f) as (a,b):b.objects=list(a.objects)
    return [o for o in b.objects if o and o.type=='MESH']
def inst(o,loc,rz=0,sc=1.,tilt=(0,0)):
    n=D.objects.new(o.name+'_i',o.data);n.rotation_euler=(tilt[0],tilt[1],rz);n.location=loc;n.scale=(sc,)*3 if np.isscalar(sc) else sc;C.scene.collection.objects.link(n);return n
def render(path):C.scene.render.filepath=path;bpy.ops.render.render(write_still=True)
