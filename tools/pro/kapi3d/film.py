from zoo import *
FPS=24
CUT=dict(s1=(0,3.8),s2=(3.8,9.6),s3=(9.6,15.5),s4a=(15.5,16.6),s4=(16.6,22.8),s5=(22.8,30.6),s6=(30.6,35.4),s7=(35.4,41.4),s8=(41.4,46.0))
def lerp(a,b,u):return a+(b-a)*u
def S(a,b,x):return float(ss(a,b,np.float64(x)))
def wob(t,s,f=1.):return math.sin(t*f*1.7+s*2.1)*.5+math.sin(t*f*2.9+s*5.3)*.3+math.sin(t*f*.8+s)*.4
def comp(mist=None,mcol=(.9,.75,.6),mst=1.,glare=.35,thr=1.2,size=.6,sky=.15):
    s=C.scene;vl=C.view_layer;g=D.node_groups.new('comp','CompositorNodeTree');g.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor');n=g.nodes;L=g.links;rl=n.new('CompositorNodeRLayers');out=n.new('NodeGroupOutput');cur=rl.outputs['Image']
    if mist:
        vl.use_pass_mist=True;w=s.world.mist_settings;w.start=mist[0];w.depth=mist[1];w.falloff='LINEAR'
        m=n.new('ShaderNodeMath');m.operation='MULTIPLY';m.inputs[1].default_value=mst;
        dn=n.new('CompositorNodeDenoise');L.new([o for o in rl.outputs if o.name=='Mist'][0],dn.inputs['Image']);bg=n.new('ShaderNodeMapRange');L.new(dn.outputs[0],bg.inputs['Value']);bg.inputs['From Min'].default_value=.45 if sky<1 else .999;bg.inputs['From Max'].default_value=1.;bg.inputs['To Min'].default_value=1.;bg.inputs['To Max'].default_value=sky;mm=n.new('ShaderNodeMath');mm.operation='MULTIPLY';L.new(dn.outputs[0],mm.inputs[0]);L.new(bg.outputs[0],mm.inputs[1]);L.new(mm.outputs[0],m.inputs[0]);x=n.new('ShaderNodeMix');x.data_type='RGBA';i=[q for q in x.inputs if q.type=='RGBA'];L.new(m.outputs[0],x.inputs[0]);L.new(cur,i[0]);i[1].default_value=(*mcol,1);cur=[o for o in x.outputs if o.type=='RGBA'][0]
    if glare:
        gl=n.new('CompositorNodeGlare');gl.inputs['Type'].default_value='Bloom';gl.inputs['Threshold'].default_value=thr;gl.inputs['Strength'].default_value=glare;gl.inputs['Size'].default_value=size;L.new(cur,gl.inputs['Image']);cur=gl.outputs['Image']
    L.new(cur,out.inputs[0]);s.compositing_node_group=g;s.render.compositor_device='CPU';s.render.use_compositing=True
def bake(shot,upd,objs,step=1):
    a,b=CUT[shot];f0,f1=int(round(a*FPS)),int(round(b*FPS))
    for f in range(f0-1,f1+2):
        upd(f/FPS)
        for o in objs:
            if isinstance(o,tuple):o[0].keyframe_insert(o[1],frame=f);continue
            o.keyframe_insert('location',frame=f);o.keyframe_insert('rotation_quaternion' if o.rotation_mode=='QUATERNION' else 'rotation_euler',frame=f);o.keyframe_insert('scale',frame=f)
    for ac in D.actions:
        for fc in fcurves(ac):
            for k in fc.keyframe_points:k.interpolation='LINEAR'
    r=C.scene.render;r.use_motion_blur=shot!='s8';r.motion_blur_shutter=.45;return f0,f1
def fcurves(ac):
    try:return list(ac.fcurves)
    except AttributeError:return [fc for l in ac.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
# ---- sets ----
_as={}
def A(name,flt=''):
    if name not in _as:_as[name]=asset(name)
    return sorted([o for o in _as[name] if flt in o.name],key=lambda o:o.name)
def scatter(objs,n,area,rng,sc=(.8,1.2),z=lambda x,y:0,rej=None,tilt=.12):
    r=[]
    while len(r)<n:
        x=rng.uniform(area[0],area[1]);y=rng.uniform(area[2],area[3])
        if rej and rej(x,y):continue
        o=objs[rng.integers(len(objs))];s=rng.uniform(*sc);q=inst(o,(x,y,z(x,y)),rng.uniform(0,6.28),s,(rng.normal(0,tilt),rng.normal(0,tilt)));r.append(q)
    return r
def tree(x,y,z,s,rz,k=None):
    k=k or 'd'
    for p in('leaves','bark'):inst(A('pachira_aquatica_01',f'{p}_{k}')[0],(x,y,z),rz,s)
def jac(x,y,z,s,rz):
    for q in('jacaranda_tree_trunk_LOD1','jacaranda_tree_LOD1'):inst([o for o in A('jacaranda_tree') if o.name==q][0],(x,y,z),rz,s)
def texmat(name,tex,sc=1.,tint=(1,1,1),rough=None,disp=.0,wet=0.):
    t=NT(name);tc=t.n('TexCoord').outputs['Object'];mp=t.n('Mapping',{0:tc,'Scale':(sc,)*3}).outputs[0]
    def im(k,nc=False):
        i=D.images.load(f'{AS}/tex/{tex}_{k}.jpg',check_existing=True);
        if nc:i.colorspace_settings.name='Non-Color'
        return t.n('TexImage',{0:mp},image=i).outputs[0]
    c=t.n('MixRGB',{'Fac':1,'Color1':im('diff'),'Color2':tint},blend_type='MULTIPLY');nm=t.n('NormalMap',{'Color':im('nor',True),'Strength':1.}).outputs[0];r=im('rough',True)
    return t.done(t.n('BsdfPrincipled',{'Base Color':c,'Roughness':t.math('MULTIPLY',r,1-wet*.6) ,'Normal':nm,'Coat Weight':wet*.5,'Coat Roughness':.1}))
def terrain(f,x0,x1,y0,y1,n,mat,name='ground'):
    xs=np.linspace(x0,x1,n);ys=np.linspace(y0,y1,n);X,Y=np.meshgrid(xs,ys,indexing='ij');Z=f(X,Y);v=np.stack([X,Y,Z],-1).reshape(-1,3);i=np.arange(n*n).reshape(n,n);t=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4);return mesh(name,v,t,mat)
_r=np.random.default_rng(4);_ph=_r.uniform(0,6.28,(12,));_fr=_r.normal(0,1,(12,2))
def hills(x,y,f=1.):
    z=0
    for i in range(12):k=f*(1+i*.6);z=z+np.sin(x*_fr[i,0]*k+y*_fr[i,1]*k+_ph[i])/(1+i)
    return z*.3
def water(size=80,rip=1.,col=(.010,.026,.018),rings=2,z=0,rough=.02,trans=0.,mix=None,scale=1.):
    t=NT('water');g=t.n('NewGeometry').outputs['Position'];tm=t.n('Value');tm.name='T';s=t.n('SeparateXYZ',{0:g});xy=t.n('CombineXYZ',{0:s.outputs[0],1:s.outputs[1],2:tm.outputs[0]}).outputs[0]
    h=t.math('MULTIPLY',t.noise(1.3*scale,3,xy),.55);h=t.math('ADD',h,t.math('MULTIPLY',t.noise(5.*scale,3,xy,dist=.6),.13));h=t.math('ADD',h,t.math('MULTIPLY',t.noise(22.*scale,2,xy),.018));h=t.math('MULTIPLY',h,rip*.10)
    R=[]
    for i in range(rings):
        c=t.n('CombineXYZ');age=t.n('Value');amp=t.n('Value');age.name=f'A{i}';amp.name=f'M{i}';age.outputs[0].default_value=0;amp.outputs[0].default_value=0
        d=t.n('VectorMath',{0:t.n('CombineXYZ',{0:s.outputs[0],1:s.outputs[1]}),1:c},operation='DISTANCE').outputs['Value'];fr=t.math('SUBTRACT',d,t.math('MULTIPLY',age.outputs[0],.55))
        e=t.math('POWER',2.718,t.math('MULTIPLY',t.math('MULTIPLY',fr,fr),-14.));w=t.math('MULTIPLY',t.math('MULTIPLY',t.math('SINE',t.math('MULTIPLY',fr,46.)),e),t.math('MULTIPLY',amp.outputs[0],.012));h=t.math('ADD',h,w);R.append((c,age,amp))
    b=t.bump(h,1.,1.);sh=t.n('BsdfPrincipled',{'Base Color':col,'Roughness':rough,'IOR':1.33,'Normal':b,'Transmission Weight':trans})
    if mix:sh=mix(t,b,sh)
    o=terrain(lambda X,Y:X*0,-size,size,-size,size,2,t.done(sh),'water');o.location.z=z;return o,tm,R
def ringset(R,i,xy,age,amp):
    c,a,m=R[i];c.inputs[0].default_value=xy[0];c.inputs[1].default_value=xy[1];a.outputs[0].default_value=max(0,age);m.outputs[0].default_value=amp*math.exp(-max(0,age)*.9)*(age>0)
def ringkeys(mat_obj,tm,R):
    nt=mat_obj.data.materials[0].node_tree;k=[(tm.outputs[0],'default_value')]
    for c,a,m in R:k+=[(c.inputs[0],'default_value'),(c.inputs[1],'default_value'),(a.outputs[0],'default_value'),(m.outputs[0],'default_value')]
    return k
def blades(n,area,rng,H=(.25,.6),W=.0045,rej=None,z=lambda x,y:0*x,lean=.35,cols=((.045,.11,.012),(.10,.17,.02),(.22,.20,.05)),name='grass',dens=None,wind=(.2,.1)):
    x=rng.uniform(area[0],area[1],n*3);y=rng.uniform(area[2],area[3],n*3);k=np.ones(n*3,bool) if rej is None else ~rej(x,y);x=x[k][:n];y=y[k][:n];n=len(x);seg=6;h=rng.uniform(*H,n)*(1+.35*hills(x*3,y*3));a=rng.uniform(0,6.28,n);la=rng.uniform(0,6.28,n);ln=np.abs(rng.normal(0,lean,n));w=W*rng.uniform(.6,1.5,n);ci=rng.random(n);c0,c1,c2=map(np.array,cols);c=np.where((ci<.55)[:,None],c0+(c1-c0)*rng.random((n,1)),np.where((ci<.93)[:,None],c1,c2))
    v=np.zeros((n,seg*2,3),np.float32);cc=np.zeros((n,seg*2,3),np.float32);zz=z(x,y)
    for s in range(seg):
        u=s/(seg-1);px=x+np.cos(la)*ln*h*u*u+wind[0]*h*u*u;py=y+np.sin(la)*ln*h*u*u+wind[1]*h*u*u;pz=zz+h*u*(1-.35*ln*u);ww=w*(1-u**2.2)+.0002
        for j,q in((0,-1),(1,1)):v[:,s*2+j]=np.stack([px+np.cos(a)*ww*q,py+np.sin(a)*ww*q,pz],1);cc[:,s*2+j]=c*(.35+.9*u)
    f=[(s*2,s*2+1,s*2+3,s*2+2) for s in range(seg-1)];t=(np.array(f)[None]+np.arange(n)[:,None,None]*seg*2).reshape(-1,4)
    m=D.materials.get('blade')
    if not m:
        T=NT('blade');a_=T.n('Attribute',attribute_name='col').outputs[0];m=T.done(T.n('MixShader',{0:.45,1:T.n('BsdfPrincipled',{'Base Color':a_,'Roughness':.42}),2:T.n('BsdfTranslucent',{'Color':T.n('MixRGB',{'Fac':1,'Color1':a_,'Color2':(1.6,1.5,.7)},blend_type='MULTIPLY')})}))
    return mesh(name,v.reshape(-1,3),t,m,cc.reshape(-1,3))
def puff(name,dens=.25,col=(1,.85,.7),sc=2.2,em=0.):
    """soft camera-facing mist/steam card"""
    t=NT(name);tc=t.n('TexCoord');uv=tc.outputs['Object'];oi=t.n('ObjectInfo').outputs['Random'];tm=t.n('Value');tm.name='T';w=t.math('ADD',t.math('MULTIPLY',oi,40),tm.outputs[0]);nz=t.n('TexNoise',{'Vector':uv,'W':w,'Scale':sc,'Detail':5,'Roughness':.55,'Distortion':.4},noise_dimensions='4D').outputs[0]
    r=t.n('VectorMath',{0:uv},operation='LENGTH').outputs['Value'];f=t.n('MapRange',{'Value':r,'From Min':1.,'From Max':.15},interpolation_type='SMOOTHSTEP').outputs[0];d=t.n('MapRange',{'Value':nz,'From Min':.38,'From Max':.75}).outputs[0];al=t.math('MULTIPLY',t.math('MULTIPLY',f,d),dens)
    sh=t.n('BsdfDiffuse',{'Color':col});sh=t.n('AddShader',{0:sh,1:t.n('BsdfTranslucent',{'Color':col})})
    if em:sh=t.n('AddShader',{0:sh,1:t.n('Emission',{'Color':col,'Strength':em})})
    return t.done(t.n('MixShader',{0:al,1:t.n('BsdfTransparent'),2:sh})),tm
def card(mat,loc,sz,cam_loc):
    v=np.array([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],float);o=mesh('card',v,[(0,1,2,3)],mat,smooth=False);o.location=loc;o.scale=(sz[0],sz[1],1);d=Vector(cam_loc)-Vector(loc);d.z*=.2;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.visible_shadow=False;o.visible_diffuse=False;return o
class POV:
    """head rig + camera between the eyes"""
    def __init__(s,lens=19,f=4.,focus=1.5,eye=(0,-.030,.178),nh=80000,down=-.12,wet=False):
        s.r=empty('rig');s.c=capy('me',s.r,nh=nh,body=False,seed=11);s.r.rotation_mode='XYZ';s.cam=camera((0,0,0),(0,1,0),lens,f,focus);s.cam.parent=s.r;s.eye=eye;s.down=down;s.look(0,0)
    def look(s,yaw=0,pitch=0,roll=0,off=(0,0,0)):
        p=s.down+pitch;d=(math.sin(yaw)*math.cos(p),math.cos(yaw)*math.cos(p),math.sin(p));e=Vector(s.eye)+Vector(off);aim(s.cam,e,e+Vector(d),roll)
    def head(s,loc,yaw=0,pitch=0,roll=0):s.r.location=loc;s.r.rotation_euler=(pitch,roll,yaw)
    @property
    def objs(s):return [s.r,s.cam]
# ---- shots: each returns (update, objects) ----
def bank_z(x,y):return np.where(y<1.1,.0,-.0)+.06*hills(x*1.2,y*1.2)-.55*ss(1.0,2.2,y+.25*hills(x*2,0*x+3))
def river_dawn(near=True):
    rng=np.random.default_rng(9);terrain(bank_z,-6,6,-3,3.4,260,texmat('mud','brown_mud_leaves_01',.7,(.8,.8,.75),wet=.35));w=water(90,.45,rings=1,z=-.22,scale=.7)
    dry=lambda x,y:(bank_z(x,y)<-.10)
    blades(26000,(-2.6,2.6,.1,1.9),rng,(.04,.15),.0022,dry,bank_z);blades(2600,(-2.6,2.6,.7,2.0),rng,(.25,.6),.004,lambda x,y:dry(x,y)|(np.abs(x-.05)<.34),bank_z)
    g=A('fern_02');scatter(g,9,(-2.6,2.6,.8,1.6),rng,(.5,.9),lambda x,y:float(bank_z(x,y)),lambda x,y:abs(x)<.75);scatter([o for o in A('dandelion_01','LOD1')],16,(-1.2,1.2,.45,1.3),rng,(.6,1.),lambda x,y:float(bank_z(x,y)))
    k=A('rock_moss_set_02');
    for x,y,z,s in((-1.0,2.0,-.35,.32),(.95,2.25,-.38,.28),(1.6,1.7,-.2,.30),(-1.9,2.6,-.4,.4)):inst(k[rng.integers(len(k))],(x,y,z),rng.uniform(0,6),s)
    # far bank
    terrain(lambda X,Y:-.5+1.6*ss(24,32,Y+3*hills(X*.12,Y*.05))+.4*hills(X*.3,Y*.3),-45,45,20,60,120,texmat('mud2','mud_forest',.3,(.5,.55,.4)))
    for i in range(34):x=rng.uniform(-26,26);tree(x,rng.uniform(27,38),.2,rng.uniform(2.6,5.),rng.uniform(0,6),'dc'[rng.integers(2)])
    for x,y,s in((-13,36,.62),(9,39,.7),(-1,46,.62),(20,37,.6)):jac(x,y,.2,s,rng.uniform(0,6))
    scatter(A('fern_02'),60,(-26,26,25,29),rng,(2.2,4.),lambda x,y:.2)
    return w
def s1():
    m,b=hdri('lakeside_sunrise',math.radians(HRS[SH] if HR is None else HR),1.);w,tm,R=river_dawn();P=POV(23,7.,.118,eye=(0,.004,.150),down=-.18);comp((8,70),(1.,.72,.50),.55,.5)
    area((-.45,-.15,.75),(0,.14,.42),.4,4.2,(1,.88,.74));B=bird(P.r);B['root'].rotation_euler=(0,0,math.pi);k=empty('bp',P.r,(0,.135,.0665));B['root'].parent=k
    def u(t):
        P.head((0,0,.30+.004*math.sin(t*1.9)),.0,.02+.010*math.sin(t*1.9));P.look(.012*wob(t,1),.015*wob(t,2)-.0)
        # snappy bird head tilts
        q=[(0,0,0),(.9,.42,.1),(1.7,-.38,-.12),(2.55,.05,.0),(3.1,.5,.12)];ro=ya=0
        for a,r,y in q:e=S(a,a+.12,t);ro=lerp(ro,r,e);ya=lerp(ya,y,e)
        hop=S(2.45,2.55,t)*S(2.72,2.6,t);k.location=(0,.135-.018*S(1.75,1.9,t),.0665+.012*hop);B['head'].rotation_euler=(.02+.12*S(1.75,1.9,t),ro,ya);B['body'].rotation_euler=(.06+.03*math.sin(t*9),0,.05*ro);B['jaw'].rotation_euler=(-.30*max(0,math.sin((t-2.5)*22))*(2.5<t<2.95),0,0);tm.outputs[0].default_value=t*.25
    return u,P.objs+[k,B['head'],B['body'],B['jaw'],(tm.outputs[0],'default_value')]
def s2():
    hdri('lakeside_sunrise',math.radians(HRS[SH] if HR is None else HR),1.);w,tm,R=river_dawn();P=POV(18,10.,1.2,down=-.13);comp((6,60),(1.,.72,.50),.62,.5)
    area((-1.2,-.2,1.3),(0,.6,.2),.7,5,(1,.84,.66));pf,pt=puff('mist',.35,(1,.85,.72));rng=np.random.default_rng(3);cs=[card(pf,(rng.uniform(-9,9),rng.uniform(5,20),rng.uniform(-.1,.5)),(rng.uniform(2.5,5),rng.uniform(.4,.9)),(0,0,.5)) for _ in range(16)];x0=[c.location.x for c in cs]
    L=paw('pl',P.r,1);Rr=paw('pr',P.r,-1,4)
    def u(t):
        st=S(4.6,5.6,t)*(1-S(8.4,9.2,t));y=S(6.9,7.5,t)*(1-S(8.0,8.5,t))   # stretch / yawn
        P.head((0,-.10*st,.34-.07*st+.004*math.sin(t*1.9)),.03*wob(t,3,.5),.04+.16*y,.06*y);P.look(.10*S(5,6.4,t)-.16*S(8.2,9.1,t)+.012*wob(t,1),.02*wob(t,2)-.05*st,.05*y)
        for p,s in((L,-1),(Rr,1)):
            q=.35*math.sin((t-5.2)*7+s)*S(5.4,5.7,t)*(1-S(6.3,6.7,t));p.location=(s*(.15+.02*st),.02+.33*st,-.22+.17*st+.02*q);p.rotation_euler=(.06+.30*q,0,-s*.10)
        for c,x in zip(cs,x0):c.location.x=x+t*.12
        tm.outputs[0].default_value=t*.25;pt.outputs[0].default_value=t*.08
    return u,P.objs+[L,Rr,(tm.outputs[0],'default_value'),(pt.outputs[0],'default_value')]+cs
def s3():
    hdri('meadow_2',math.radians(HRS[SH] if HR is None else HR),1.);rng=np.random.default_rng(5);gz=lambda x,y:.05*hills(x,y)
    terrain(gz,-8,8,-2,14,200,texmat('mud','mud_forest',.8,(.6,.7,.45)));path=lambda x,y:(np.abs(x-.10*np.sin(y*1.4))<.085+.05*(y<1))
    blades(62000,(-1.5,1.5,-.2,4.6),rng,(.22,.52),.0032,path,gz);blades(40000,(-6,6,3.5,13),rng,(.3,.65),.0055,None,gz);blades(9000,(-.4,.4,-.2,4.6),rng,(.05,.12),.002,None,gz)
    scatter(A('dandelion_01','LOD0'),26,(-.8,.8,.4,4),rng,(1.2,2.2),lambda x,y:float(gz(x,y)));scatter([o for o in A('periwinkle_plant','LOD0')],40,(-1.3,1.3,.5,4.5),rng,(1.4,2.4),lambda x,y:float(gz(x,y)));scatter(A('nettle_plant','tall_a_LOD1')+A('nettle_plant','tall_b_LOD1'),26,(-1.6,1.6,1,5),rng,(1.6,2.6),lambda x,y:float(gz(x,y)),lambda x,y:abs(x)<.25)
    P=POV(18,8.,.9,down=-.17);comp((3,60),(.85,.95,1.),.16,.4,sky=1.)
    # tuft that gets eaten
    tf=empty('tuft');b=blades(150,(-.022,.022,-.022,.022),rng,(.16,.30),.0030,None,lambda x,y:0*x,.35,name='tuft');b.parent=tf
    bu=empty('bf');bd=bird(bu)
    def u(t):
        q=t-9.6;go=.62*min(q,1.6)+.62*.25*(1-math.exp(-max(0,q-1.6)*4));go+=.55*max(0,q-4.9);stp=math.sin(q*8.2)*(1-S(1.5,1.9,q)+S(4.9,5.2,q));dn=S(1.35,1.9,q)*(1-S(2.5,3.0,q));ch=S(2.6,2.9,q)*(1-S(4.6,4.9,q));c=math.sin(q*15)*ch
        y=go-.05;P.head((.10*math.sin(y*1.4)+.010*stp,y,.36-.11*dn+.012*abs(stp)+.003*c),-.10*math.cos(y*1.4)*.6,-.05-.30*dn+.012*c,.03*stp+.015*c);P.look(.10*wob(q,4,.8)*ch,.02*wob(q,2)+.06*dn+.05*ch,.012*stp)
        P.r.rotation_euler;C.view_layer.update();mouth=P.r.matrix_world@Vector((0,.205,-.035));ground=(.10*math.sin(1.62),1.42,float(gz(.1,1.42)))
        pk=S(2.15,2.3,q);k=S(2.8,4.6,q);tf.location=Vector(ground).lerp(mouth,pk);tf.rotation_euler=(.2*c-.9*pk,.5*pk+.12*c,0);tf.scale=(1,)*3 if k==0 else (1-.35*k,1-.35*k,max(.05,1-.95*k))
        P.cam.data.dof.focus_distance=lerp(.9,.34,S(1.6,2.1,q))+.5*S(4.4,4.9,q)
        bu.location=(.35-.1*q,3.2,.72+.03*math.sin(q*9));bu.scale=(.001,)*3
    return u,P.objs+[tf,(P.cam.data.dof,'focus_distance')]

def lids(c,k):
    for o in c['eyes']:
        if 'lid' in o:o.rotation_euler.x=.95-2.1*k
def lidobjs(c):return [o for o in c['eyes'] if 'lid' in o]
def blink(t,*ts):return max([0]+[S(a-.07,a,t)*(1-S(a+.05,a+.16,t)) for a in ts])
def river_noon(zb=0):
    rng=np.random.default_rng(12);w=water(90,.8,rings=3,scale=.9,col=(.014,.034,.018))
    terrain(lambda X,Y:-.6+1.5*ss(11,15,Y+1.6*hills(X*.25,Y*.1))+.25*hills(X*.6,Y*.6),-30,30,9,40,140,texmat('mud2','mud_forest',.4,(.6,.62,.45)))
    for i in range(30):x=rng.uniform(-17,17);tree(x,rng.uniform(14.5,21),.4,rng.uniform(1.8,3.4),rng.uniform(0,6),'dcd'[rng.integers(3)])
    for x,y,s in((-11,22,.5),(7,24,.58),(-2,30,.6),(15,21,.45)):jac(x,y,.3,s,rng.uniform(0,6))
    scatter(A('fern_02'),70,(-17,17,12.4,15.5),rng,(1.3,2.6),lambda x,y:.35);scatter(A('calathea_orbifolia_01'),40,(-15,15,12.2,14),rng,(1.6,3.),lambda x,y:.25);blades(9000,(-16,16,11.8,14.5),rng,(.4,1.1),.012,None,lambda x,y:.1+0*x,name='grassb')
    k=A('rock_moss_set_01')
    for x,y,z,s in((-4.2,11.6,-.2,.55),(3.2,12,-.3,.7),(6.5,11.2,-.3,.5),(-7.5,12,-.2,.6),(.4,12.6,-.2,.4)):inst(k[rng.integers(len(k))],(x,y,z),rng.uniform(0,6),s)
    inst(A('dead_tree_trunk')[0],(-1.9,5.2,.0),.5,.8,(.1,.12));return w
def s4a():
    hdri('meadow_2',math.radians(HRS[SH] if HR is None else HR),1.);w,tm,R=river_noon();P=POV(17,9.,1.2,down=-.10);comp((6,50),(.80,.90,.95),.13,.4,sky=1.);L=paw('pl',P.r,1);Rr=paw('pr',P.r,-1,4)
    def u(t):
        q=(t-15.5)/1.1;P.head((0,-3.2+3.0*q,.42+1.75*q-2.35*q*q+.02),0,.16-.95*q*q,.05*math.sin(q*5));P.look(.0,.02,.03*math.sin(q*6))
        for p,s in((L,-1),(Rr,1)):e=S(.05,.4,q);p.location=(s*.17,.02+.26*e,-.20+.17*e+.012*math.sin(q*14+s));p.rotation_euler=(.10,0,-s*.05)
        tm.outputs[0].default_value=t*.4
    return u,P.objs+[L,Rr,(tm.outputs[0],'default_value')]
def s4():
    w=D.worlds.new('uw');C.scene.world=w;w.use_nodes=True;bn=[n for n in w.node_tree.nodes if n.type=='BACKGROUND'][0];bn.inputs[0].default_value=(.030,.17,.19,1);bn.inputs[1].default_value=1.
    comp((.35,7.),(.025,.165,.185),1.,.5,1.1,.7,1.);rng=np.random.default_rng(21);fl=lambda x,y:-1.05+.12*hills(x*1.4,y*1.4)+.5*ss(4,9,y)
    terrain(fl,-9,9,-3,12,220,texmat('sand','river_small_rocks',.8,(.85,.9,.7)))
    k=A('rock_moss_set_02')+A('rock_moss_set_01')
    for i in range(26):
        x,y=rng.uniform(-5,5),rng.uniform(1.6,9)
        if abs(x)<.7 and y<3.5:continue
        inst(k[rng.integers(len(k))],(x,y,float(fl(x,y))-.06),rng.uniform(0,6),rng.uniform(.12,.5))
    inst(A('dead_tree_trunk')[0],(.9,3.4,-.75),.9,.9,(.12,.2))
    G=[blades(260,(x-.25,x+.25,y-.25,y+.25),rng,(.5,1.05),.010,None,lambda X,Y:fl(X,Y)-.03,.25,((.03,.10,.012),(.09,.20,.02),(.20,.20,.04)),name='grassw',wind=(.35,.05)) for x,y in((-1.1,2.1),(1.25,2.0),(-1.9,3.2),(2.2,3.6),(-.5,4.8),(.9,5.2),(-3,5))]
    # caustic gobo + sun
    t=NT('gobo');tm=t.n('Value');xy=t.n('NewGeometry').outputs['Position'];ds=t.n('VectorMath',{0:xy,1:t.n('CombineXYZ',{0:t.noise(1.2,2,xy,'4D',tm.outputs[0]),1:t.noise(1.3,2,xy,'4D',t.math('ADD',tm.outputs[0],7.))})},operation='ADD').outputs[0]
    v=t.n('TexVoronoi',{'Vector':ds,'W':tm.outputs[0],'Scale':3.3},voronoi_dimensions='4D',feature='SMOOTH_F1');v.inputs['Smoothness'].default_value=.25;c=t.math('ADD',t.math('MULTIPLY',t.math('POWER',v.outputs[0],3.2),3.8),.28);g=terrain(lambda X,Y:X*0+.75,-14,14,-8,18,2,t.done(t.n('BsdfTransparent',{'Color':t.n('CombineColor',{0:c,1:c,2:c})})),'gobo');g.visible_camera=False;g.visible_diffuse=False;g.visible_glossy=False
    sun((.30,.16,0),4.6,.03,(1,.97,.80));area((-.8,-.1,.5),(0,.8,-.1),.8,5,(.8,1,.95))
    # surface from below: bright snell window
    s=NT('surf');ts=s.n('Value');p=s.n('NewGeometry').outputs['Position'];n1=s.noise(2.6,3,p,'4D',ts.outputs[0],dist=.5);r=s.n('VectorMath',{0:p,1:(0,1.3,0)},operation='DISTANCE').outputs['Value'];wn=s.n('MapRange',{'Value':s.math('ADD',r,s.math('MULTIPLY',n1,2.4)),'From Min':3.0,'From Max':1.},interpolation_type='SMOOTHSTEP').outputs[0];lum=s.math('ADD',s.math('MULTIPLY',wn,1.25),s.math('MULTIPLY',s.math('POWER',n1,6.),14.));o=terrain(lambda X,Y:X*0+.55,-60,60,-8,90,2,s.done(s.n('Emission',{'Color':s.n('MixRGB',{'Fac':wn,'Color1':(.05,.30,.33),'Color2':(.75,1.,.92)}),'Strength':s.math('ADD',lum,.35)})),'surf');o.visible_shadow=False;o.visible_diffuse=False
    # light shafts
    q=NT('ray');tq=q.n('Value');ob=q.n('TexCoord').outputs['Object'];sx=q.n('SeparateXYZ',{0:ob});nz=q.n('TexNoise',{'Vector':q.n('CombineXYZ',{0:sx.outputs[0]}),'W':q.math('ADD',tq.outputs[0],q.math('MULTIPLY',q.n('ObjectInfo').outputs['Random'],50)),'Scale':3.5,'Detail':3},noise_dimensions='4D').outputs[0];a=q.math('MULTIPLY',q.n('MapRange',{'Value':nz,'From Min':.50,'From Max':.75}).outputs[0],q.n('MapRange',{'Value':sx.outputs[1],'From Min':-1.,'From Max':1.}).outputs[0]);ed=q.math('MULTIPLY',q.n('MapRange',{'Value':q.math('ABSOLUTE',sx.outputs[0]),'From Min':1.,'From Max':.5}).outputs[0],q.n('MapRange',{'Value':sx.outputs[1],'From Min':.98,'From Max':.25},interpolation_type='SMOOTHSTEP').outputs[0])
    rm=q.done(q.n('AddShader',{0:q.n('BsdfTransparent'),1:q.n('Emission',{'Color':(.55,1.,.85),'Strength':q.math('MULTIPLY',q.math('MULTIPLY',a,ed),1.2)})}))
    for y in(1.7,2.6,3.6,4.8):o=mesh('ray',np.array([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],float),[(0,1,2,3)],rm,smooth=False);o.location=(rng.uniform(-.4,.4),y,-.2);o.scale=(3.2,1.1,1);o.rotation_euler=(math.pi/2,.28,0);o.visible_shadow=False;o.visible_diffuse=False
    P=POV(19,9.,.8,down=-.12);L=paw('pl',P.r,1);Rr=paw('pr',P.r,-1,4)
    F=[];pos=[(0,.60,.125,0),(-.150,.64,.195,.25),(.150,.62,.205,-.25),(-.23,.82,.10,.3),(.24,.84,.11,-.3),(-.075,.90,.27,.1),(.11,.95,.28,-.1)]
    for i,(x,y,z,r) in enumerate(pos):e=fish(None,i);e['root'].scale=(1.05 if i==0 else .92,)*3;F.append((e,x,y,z,r))
    bm=NT('bub');fr=bm.n('LayerWeight',{'Blend':.35}).outputs['Facing'];bm=bm.done(bm.n('MixShader',{0:bm.math('POWER',fr,2.2),1:bm.n('BsdfTransparent',{'Color':(.93,1,1)}),2:bm.n('Emission',{'Color':(.75,1.,.97),'Strength':1.4})}));B=[];base=sphere(1,None,mat=bm,seg=16);base.hide_render=True
    for i in range(150):
        o=D.objects.new('b',base.data);C.scene.collection.objects.link(o);o.visible_shadow=False;late=i>=115;B.append((o,rng.uniform(16.35,17.0) if not late else (18.0+(i-115)*.1 if i<130 else 21.4+(i-130)*.06),rng.uniform(-.45,.45) if not late else rng.uniform(-.03,.03),rng.uniform(.25,1.2) if not late else .26,rng.uniform(-.45,.1) if not late else -.02,rng.uniform(.002,.011)*(.6 if late else 1),rng.uniform(0,6)))
    def u(t):
        q=t-16.6;dn=1-S(0,1.3,q);P.head((0,-.05+.10*S(0,3,q),-.02+.10*dn+.012*math.sin(q*1.5)),0,-.50*dn+.012*wob(t,2),.10*dn*math.sin(q*3));P.look(.02*wob(t,1,.6)-.07*S(20.2,20.5,t)*(1-S(20.9,21.2,t)),.02*wob(t,3,.6),0)
        for p,s in((L,-1),(Rr,1)):a=t*3.6+(0 if s<0 else math.pi);p.location=(s*.155,.20+.07*math.sin(a),-.055+.05*math.cos(a));p.rotation_euler=(.25*math.cos(a),0,-s*.10)
        for i,(e,x,y,z,r) in enumerate(F):
            c=S(.2+.12*i,1.8+.1*i,q);side=1 if x>=0 else -1;nod=.32*math.sin(max(0,t-(21.55+.05*i))*11)*S(21.5,21.6,t)*(1-S(22.0,22.3,t));lookside=(.55*(1 if i==1 else -1)*S(20.0,20.2,t)*(1-S(20.8,21.0,t)) if i in(1,2) else 0)
            e['root'].location=(x+side*(1-c)*1.3+.012*wob(t,i,.7),y+.3*(1-c)+.015*wob(t,i+5,.6),z+.015*wob(t,i+9,.8));e['root'].rotation_euler=(.03*wob(t,i+3)+nod,0,math.pi-r*.0+(-r)*1.+ (1-c)*side*-.9+lookside+.07*math.sin(t*7+i));e['tail'].rotation_euler=(0,0,.45*math.sin(t*(7 if c>.98 else 15)+i*1.7))
        for o,t0,x,y,z,r,ph in B:
            d=t-t0;v=.55+22*r;zz=z+v*max(0,d);k=r if (d>0 and zz<.5) else .00001;o.location=(x+.02*math.sin(d*7+ph),y,min(zz,.5));o.scale=(k,k,k*.82)
        tm.outputs[0].default_value=t*.55;ts.outputs[0].default_value=t*.5;tq.outputs[0].default_value=t*.12
    return u,P.objs+[L,Rr]+[e['root'] for e,*_ in F]+[e['tail'] for e,*_ in F]+[b[0] for b in B]+[(x.outputs[0],'default_value') for x in(tm,ts,tq)]
def s5():
    hdri('meadow_2',math.radians(HRS[SH] if HR is None else HR),1.);w,tm,R=river_noon();P=POV(19,9.,1.2,down=-.09);comp((6,50),(.80,.90,.95),.13,.4,sky=1.);G=caiman();G['root'].scale=(1.22,)*3;area((.25,-.25,.55),(0,.8,.05),.35,5.,(1,.95,.85));m=mandarin();area((-.7,.0,.7),(0,.5,.05),.4,2.4,(1,.93,.82))
    kr=[c for c in ringkeys(w,tm,R)]
    def u(t):
        b=.006*math.sin(t*1.7);r=1-S(22.8,23.5,t);P.head((0,0,.030+b-.05*r),.02*wob(t,3,.4),.05*r+.010*math.sin(t*1.7)+.05*S(28.3,28.6,t)*(1-S(28.8,29.3,t)),.015*wob(t,5,.5));P.look(.015*wob(t,1,.6),.012*wob(t,2,.6)-.10*S(27.6,28.4,t)*(1-S(29.0,29.6,t)),0)
        up=S(23.9,24.5,t);ap=S(24.9,26.4,t);dip=S(27.05,27.35,t)*(1-S(27.4,27.85,t));give=S(27.35,27.9,t)*(1-S(28.7,29.1,t));fw=S(27.4,28.1,t);bk=S(28.8,30.6,t)
        y=lerp(1.55,.86,ap);y=lerp(y,.62,fw);y=lerp(y,.84,bk);z=-.085*(1-up)+.004-.035*dip+.012*give-.012*bk+.004*math.sin(t*1.4+1);pi=.02-.16*dip+.13*give
        G['root'].location=(.10*(1-ap)+.01*wob(t,8,.5),y,z);G['root'].rotation_euler=(pi,.02*wob(t,6,.5),math.pi+.10*(1-ap)*-1)
        bl=max(blink(t,26.75),S(29.45,29.75,t)*(1-S(29.95,30.25,t)));
        for l in G['lids']:l.rotation_euler.x=.75-1.95*bl
        C.view_layer.update();M=G['root'].matrix_world;tip=M@Vector((0,.262,.050));P0=P.r.matrix_world;nose=P0@Vector((0,.168,.0925))
        e=S(28.05,28.5,t);p=tip.lerp(nose,e);p.z+=.035*math.sin(math.pi*e)-(.10*(1-S(27.3,27.45,t)));m.location=p;m.rotation_euler=(-1.6*e+.12*math.sin((t-28.5)*9)*math.exp(-max(0,t-28.5)*2.5)*(t>28.5),.1,.4);k=1 if t>27.2 else .001;m.scale=(k,)*3
        tm.outputs[0].default_value=t*.35;ringset(R,0,(0,.05),t-22.9,1.);ringset(R,1,(.1,1.6),t-24.0,.8);ringset(R,2,(0,.45),t-27.4,.8)
    return u,P.objs+[G['root'],m]+G['lids']+kr
def s6():
    hdri('meadow_2',math.radians(HRS[SH] if HR is None else HR),1.,pitch=-.75);rng=np.random.default_rng(2);c=capy('refl',None,75000,60000,seed=4,lid=.1);T=turtle();M=monkey();B=bird();cam=camera((0,1.18,.16),(0,0,.115),66,9.,1.0);comp(None,glare=.4)
    for x,y,z,s in((-1.9,-3.2,-1.3,1.5),(1.8,-3.4,-1.4,1.6),(-2.6,-5,-1.6,2.),(2.7,-5,-1.6,2.)):tree(x,y,z,s,x*2)
    for o in c['eyes']:
        q=o.parent if 'lid' in o else o;q.scale=(1.2,)*3;q.location=Vector((q.location.x*.95,.032,.054));q.rotation_euler.z*=.70
    # "water" sheet between lens and reflection
    t=NT('refl');tm=t.n('Value');tm.name='T';p=t.n('TexCoord').outputs['Object'];h=t.math('ADD',t.math('MULTIPLY',t.noise(5.,2,p,'4D',tm.outputs[0]),.50),t.math('MULTIPLY',t.noise(16.,2,p,'4D',tm.outputs[0],dist=.5),.06));R=[]
    for i in range(3):
        cc=t.n('CombineXYZ');ag=t.n('Value');am=t.n('Value');d=t.n('VectorMath',{0:p,1:cc},operation='DISTANCE').outputs['Value'];fr=t.math('SUBTRACT',d,t.math('MULTIPLY',ag.outputs[0],.55));e=t.math('POWER',2.718,t.math('MULTIPLY',t.math('MULTIPLY',fr,fr),-90.));h=t.math('ADD',h,t.math('MULTIPLY',t.math('MULTIPLY',t.math('SINE',t.math('MULTIPLY',fr,95.)),e),t.math('MULTIPLY',am.outputs[0],.045)));R.append((cc,ag,am))
    b=t.bump(h,1.,.026);b2=t.bump(h,1.,.05);sh=t.n('MixShader',{0:.11,1:t.n('BsdfRefraction',{'Color':(.80,.90,.84),'IOR':1.2,'Roughness':.0,'Normal':b}),2:t.n('BsdfPrincipled',{'Base Color':(.02,.055,.04),'Roughness':.05,'Normal':b2,'Coat Weight':1.})})
    o=mesh('sheet',np.array([(-2,-2,0),(2,-2,0),(2,2,0),(-2,2,0)],float),[(0,1,2,3)],t.done(sh),smooth=False);o.location=(0,.72,.13);o.rotation_euler=(math.pi/2,0,math.pi);o.visible_shadow=False;o.visible_diffuse=False
    lv=[]
    for i,(x,z,s,k) in enumerate(((-.11,-.075,.085,'calathea_orbifolia_01_e'),(.125,.30,.06,'calathea_orbifolia_01_d'))):pass
    lm=skinmat('leaf2',.45,.1,0,coat=.15)
    for i,(x,z,s,co) in enumerate(((-.058,.045,.034,(.20,.22,.02)),(.060,.02,.028,(.42,.13,.015)),(.062,.235,.028,(.10,.20,.02)),(-.066,.215,.024,(.45,.20,.02)))):f_=feather(f'fl{i}',s,s*.24,co,lm,None,(x,.735,z),(math.pi/2,rng.uniform(0,6),0),.10,12);lv.append((f_,x,z))
    area((.7,1.5,1.0),(0,0,.12),.7,60,(1,.90,.76))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    def drop(t,a):  # landing: from above with small squash
        q=t-a;return (.42*(1-S(0,.22,q)) if q<.22 else 0),(1-.22*math.sin(min(1,max(0,(q-.22)/.25))*math.pi)*(q>.22))
    TT,TM,TB=31.75,32.75,33.75
    def u(t):
        jb=sum(math.exp(-max(0,t-a-.22)*7)*math.sin(max(0,t-a-.22)*22)*(t>a+.22) for a in(TT,TM,TB));c['root'].location=(0,0,-.010*jb+.002*math.sin(t*1.7));c['head'].rotation_euler=(-.20+.03*jb,.02*wob(t,2,.5),.03*wob(t,1,.5));lids(c,max(.18,blink(t,31.3,TM+.25),.55*S(34.5,34.7,t)));C.view_layer.update();hm=c['head'].matrix_world
        for o_,a,off,k in((T['root'],TT,Vector((0,-.035,.098)),1.),(M['root'],TM,Vector((0,-.045,.150)),.92),(B['root'],TB,Vector((0,-.035,.298)),.95)):
            d,q=drop(t,a);pz=hm@off;later=sum((1-drop(t,x)[1])*.03 for x in(TM,TB) if x>a);o_.location=(pz.x,pz.y,pz.z+d-later);k=k if t>a-.02 else .0001;o_.scale=(k*(2-q),k*(2-q),k*q);o_.rotation_euler=(0,.03*math.sin(t*2.1+a),.10*math.sin(t*1.3+a))
        T['head'].rotation_euler=(.1,0,.4*math.sin(t*1.6));M['head'].rotation_euler=(0,.18*math.sin(t*1.9),.35*math.sin(t*1.2+1));q=S(34.3,34.4,t);B['head'].rotation_euler=(0,.35*q-.25*S(33.95,34.05,t)*(1-q),.3*q-.4*S(34.8,34.9,t));B['jaw'].rotation_euler=(-.3*max(0,math.sin((t-34.35)*22))*(34.35<t<34.75),0,0)
        for i,(f_,x,z) in enumerate(lv):f_.location=(x+.012*math.sin(t*.7+i*2),.735,z+.008*math.cos(t*.6+i));f_.rotation_euler.y=i*2.+.10*math.sin(t*.5+i)
        tm.outputs[0].default_value=t*.35
        for i,a in enumerate((TT,TM,TB)):cc,ag,am=R[i];cc.inputs[0].default_value=(-.05,.06,-.02)[i];cc.inputs[1].default_value=(-.10,-.08,.12)[i];ag.outputs[0].default_value=max(0,t-a-.25);am.outputs[0].default_value=math.exp(-max(0,t-a-.25)*1.8)*(t>a+.25)
        cam.location=(.012*wob(t,1,.5),1.10+.10*S(31.8,33.4,t),.16+.05*S(32,34,t)+.008*wob(t,2,.5));aim(cam,cam.location,(0,0,.07+.075*S(31.8,33.4,t)),.012*wob(t,3,.5))
    return u,[cam,c['root'],c['head']]+lidobjs(c)+[T['root'],T['head'],M['root'],M['head'],B['root'],B['head'],B['jaw']]+[l[0] for l in lv]+ringkeys(o,tm,R)
def spring(night=False):
    rng=np.random.default_rng(31);w=water(30,.35,rings=2,col=(.020,.040,.036) if not night else (.008,.016,.022),scale=1.1)
    def bz(X,Y):r=np.sqrt((X/2.5)**2+((Y-1.7)/2.5)**2)+.10*hills(X*1.5,Y*1.5);return -.5+.85*ss(.86,1.25,r)+.12*hills(X,Y)*ss(1,1.4,r)
    terrain(bz,-13,13,-3,16,260,texmat('mud','mud_forest',.6,(.7,.72,.6),wet=.3));k=A('rock_moss_set_01')+A('rock_moss_set_02')
    for a in np.linspace(-.35,math.pi+.35,17):x=2.45*math.cos(a)*rng.uniform(.95,1.08);y=1.7+2.5*math.sin(a)*rng.uniform(.95,1.08);inst(k[rng.integers(len(k))],(x,y,-.10),rng.uniform(0,6),rng.uniform(.20,.42),(rng.normal(0,.15),rng.normal(0,.15)))
    ok=lambda x,y:(x/2.8)**2+((y-1.7)/2.8)**2<1.05;z=lambda x,y:float(bz(np.float64(x),np.float64(y)))
    scatter(A('fern_02'),42,(-6,6,1,8),rng,(.7,1.5),z,ok);scatter(A('calathea_orbifolia_01'),26,(-5,5,2,7),rng,(.9,1.8),z,ok);blades(15000,(-7,7,0,9),rng,(.10,.38),.004,lambda x,y:(x/2.8)**2+((y-1.7)/2.8)**2<1.05,bz)
    for i in range(20):
        x=rng.uniform(-9,9);y=rng.uniform(6.5,13)
        if abs(x-.4)<1.6:y+=3
        tree(x,y,.2,rng.uniform(1.4,2.9),rng.uniform(0,6),'dc'[rng.integers(2)])
    jac(-7.5,14,.2,.42,1.);jac(8.5,15,.2,.46,3.)
    X=[]
    for i,(x,y,yaw,s,tn) in enumerate(((-.34,.95,-2.45,1.,1.25),(.38,1.18,2.45,1.05,1.05),(.02,1.75,3.05,.98,1.45),(-.80,2.0,-2.2,.95,1.2),(-.05,.72,-2.85,.46,1.6))):
        c=capy(f'f{i}',None,42000,42000,seed=40+i,tone=tn,lid=.45);c['root'].scale=(s,)*3;X.append((c,x,y,yaw,s))
    pf,pt=puff('steam',.34 if not night else .22,(1,.80,.64) if not night else (.55,.68,1.),2.0);cs=[]
    for i in range(20):x,y=rng.uniform(-1.9,1.9),rng.uniform(1.1,3.9);o=card(pf,(x,y,.25),(rng.uniform(.35,.8),rng.uniform(.28,.55)),(0,0,.3));cs.append((o,x,y,rng.uniform(0,4)))
    return w,X,cs,pt
def fam(X,cs,pt,t,close=0):
    for i,(c,x,y,yaw,s) in enumerate(X):
        c['root'].location=(x,y,s*.018+.004*math.sin(t*1.2+i));c['root'].rotation_euler=(0,0,yaw);c['head'].rotation_euler=(.05+.03*math.sin(t*.9+i*2),.03*wob(t,i,.4),.16*wob(t,i+3,.35)*(1-close));lids(c,max(.30+.7*close,blink(t,36.1+.9*i,38.7+.6*i) if not close else 0))
    for o,x,y,ph in cs:u=((t*.22+ph)%4)/4;o.location=(x+.12*math.sin(t*.4+ph)+.1*u,y,.02+.75*u);k=.6+.8*u;o.scale=(o['sx']*k,o['sy']*k,1) if 'sx' in o else o.scale
    pt.outputs[0].default_value=t*.12
def famobjs(X,cs,pt):return sum([[c['root'],c['head']]+lidobjs(c) for c,*_ in X],[])+[c[0] for c in cs]+[(pt.outputs[0],'default_value')]
def s7(night=False):
    if night:hdri('rogland_clear_night',math.radians(HRS[SH] if HR is None else HR),.55,tint=(.62,.80,1.25));sun((-.85,.25,.5),.55,.01,(.55,.72,1.))
    else:hdri('qwantani_sunset_puresky',math.radians(HRS[SH] if HR is None else HR),1.)
    w,X,cs,pt=(lambda q:(q[0],q[1],q[2],q[3]))(spring(night));wo,tm,R=w
    for o,*_ in cs:o['sx']=o.scale.x;o['sy']=o.scale.y
    P=POV(19,9.,1.4,down=-.06);comp((3.5,34),(1.,.50,.26) if not night else (.05,.08,.16),.55 if not night else .5,.6 if not night else .8,1.,.7)
    if night:area((-1.3,-.1,1.3),(0,1.2,0),.8,9.,(.55,.70,1.));area((1.0,2.9,1.5),(0,1.2,.1),.3,6.,(.62,.75,1.))
    else:area((-1.3,.1,1.1),(0,1.2,.1),.8,30,(1,.68,.44))
    for q in D.lights:D.objects[q.name].visible_glossy=False
    m=[mandarin() for _ in range(3)];rng=np.random.default_rng(6);ff=[]
    if night:
        fm=NT('fire');fm=fm.done(fm.n('Emission',{'Color':(1.,.78,.22),'Strength':140.}));fb=sphere(.0055,None,mat=fm,seg=10);fb.hide_render=True
        for i in range(34):o=D.objects.new('ff',fb.data);C.scene.collection.objects.link(o);ff.append((o,rng.uniform(-2.2,2.2),rng.uniform(.9,4.5),rng.uniform(.12,1.1),rng.uniform(0,6)))
    def u(t):
        lk=S(41.7,42.8,t)*(1-S(43.6,44.5,t)) if night else 0;dz=S(44.2,45.3,t) if night else 0
        P.head((.0,0,.030+.005*math.sin(t*1.2)),(.10*math.sin((t-35.4)*.55-.6) if not night else .0),.010*math.sin(t*1.2)+.30*lk-.05*dz,.01*wob(t,4,.4)+.04*dz);P.look(.02*wob(t,1,.5)+(.16*math.sin((t-35.4)*.6-.7) if not night else 0),.01*wob(t,2,.5)+.42*lk-.06*dz,0);fam(X,cs,pt,t,1. if night else 0)
        C.view_layer.update();h=X[1][0]['head'].matrix_world;m[0].location=h@Vector((0,-.035,.124));m[0].rotation_euler=(.05,0,1);h=P.r.matrix_world
        m[1].location=(-.22+.030*(t-35.4),.50,.010+.003*math.sin(t*2));m[1].rotation_euler=(.25*math.sin(t*1.1),.2*math.cos(t*.9),t*.15);m[2].location=(.95,1.15,.010+.003*math.sin(t*2+1));m[2].rotation_euler=(.2*math.sin(t+2),.4,2+t*.1)
        for o,x,y,z,ph in ff:o.location=(x+.22*math.sin(t*.7+ph),y+.15*math.cos(t*.6+ph*2),z+.10*math.sin(t*.9+ph*3));k=.25+.9*max(0,math.sin(t*2.2+ph*4))**2;o.scale=(k,)*3
        tm.outputs[0].default_value=t*.22
    return u,P.objs+famobjs(X,cs,pt)+m+[f[0] for f in ff]+[(tm.outputs[0],'default_value')]
def s8():return s7(True)
HR=None;SH='s1'
HRS=dict(s1=-71,s2=-138,s3=-84,s4a=-172,s4=0,s5=-172,s6=-84,s7=-112,s8=-80)
SHOTS={k:v for k,v in globals().items() if k in CUT}
FULL=dict(s1=[(1.6,2.1)],s3='all',s4a='all',s4=[(16.6,18.0)],s5=[(22.8,23.6),(27.2,28.6)],s6=[(31.7,32.15),(32.7,33.15),(33.7,34.15)])
if __name__=='__main__':
    import sys,time
    a=sys.argv;SH=shot=a[1];w=int(a[2]);spp=int(a[3]);out=a[4];ts=a[5:]
    if ':' in shot:shot,h=shot.split(':');HR=float(h)
    SH=shot
    reset(w,w*16//9,spp);t0=time.time();u,ob=SHOTS[shot]();f0,f1=bake(shot,u,ob);print('BUILD',time.time()-t0,flush=True);os.makedirs(out,exist_ok=True)
    if ts[0]=='all':
        i,n=int(ts[1]),int(ts[2]);fr=[f for f in range(f0,f1) if (f-f0)%n==i]
    elif ts[0]=='step':fr=list(range(f0,f1,int(ts[1])))
    elif ts[0]=='plan':
        i,n=int(ts[1]),int(ts[2]);F=FULL.get(shot,[]);fr=[f for f in range(f0,f1) if f%2==0 or f==f1-1 or f==f0 or F=='all' or any(a<=f/FPS<=b for a,b in F) if not(shot=='s8' and f>45.4*FPS)][i::n]
    else:fr=[int(round(float(x)*FPS)) for x in ts]
    for f in fr:
        p=f'{out}/{f:05d}.png'
        if ts[0] in('all','plan') and os.path.exists(p):continue
        t0=time.time();C.scene.frame_set(f);C.scene.render.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True);os.replace(p+'.tmp.png',p);print('FR',shot,f,round(time.time()-t0,1),flush=True)
