"""Film 2: the big red button. One cabin, world changes outside the window."""
import film
from film import *
CUT=dict(k1=(0,9.8),k2=(9.8,20.2),k3=(20.2,27.8),k4=(27.8,39.2),k5=(39.2,51.8),k6=(51.8,58.6))
FULL=dict(k1=[(4.4,5.0)],k4=[(34.6,36.0)],k5=[(49.0,49.8)]);film.CUT=CUT
EY=1.18;WZ=.74;WR=.40
def padmat(name,c=(.62,.63,.62),sc=3.2):
    t=NT(name);tc=t.n('TexCoord').outputs['Object'];s=t.n('SeparateXYZ',{0:tc});e=[]
    for i in range(3):f=t.math('FRACT',t.math('MULTIPLY',s.outputs[i],sc));e.append(t.math('POWER',t.math('ABSOLUTE',t.math('SUBTRACT',t.math('MULTIPLY',f,2),1)),7.))
    g=s.n if False else t.n('NewGeometry').outputs['True Normal'];gs=t.n('SeparateXYZ',{0:g});h=0
    for i in range(3):h=t.math('ADD',h,t.math('MULTIPLY',e[i],t.math('SUBTRACT',1,t.math('ABSOLUTE',gs.outputs[i]))))
    h=t.math('MINIMUM',h,1.);n=t.noise(170,3,tc);b=t.bump(t.math('SUBTRACT',1,h),.9,.028,t.bump(n,.15,.001));col=t.n('MixRGB',{'Fac':t.math('MULTIPLY',h,.75),'Color1':c,'Color2':tuple(q*.30 for q in c)})
    return t.done(t.n('BsdfPrincipled',{'Base Color':col,'Roughness':.62,'Normal':b}))
def ledmat(c,st):t=NT('led');return t.done(t.n('Emission',{'Color':c,'Strength':st}))
def bx(c,b,r,mat,parent=None,rot=None,h=.05):
    S_=Surf(lambda p:box(p,(0,0,0),b,r),tuple(-q-.15 for q in b),tuple(q+.15 for q in b),h);o=mesh('bx',S_.v,S_.t,mat,None,.1,parent=parent);o.location=c
    if rot:o.rotation_euler=rot
    return o
def cyl(r,d,loc,rot=(0,0,0),mat=None,parent=None,seg=48,bev=.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg,radius=r,depth=d);o=C.object;o.location=loc;o.rotation_euler=rot
    if parent:o.parent=parent
    if bev:m=o.modifiers.new('b','BEVEL');m.width=bev;m.segments=3;m.limit_method='ANGLE'
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    if mat:o.data.materials.append(mat)
    return o
def torus(R,r,loc,rot,mat):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=96,minor_segments=20);o=C.object;o.location=loc;o.rotation_euler=rot
    for p in o.data.polygons:p.use_smooth=True
    o.data.materials.append(mat);return o
def quad(v,mat,name='q'):return mesh(name,np.array(v,float),[(0,1,2,3)],mat,smooth=False)
def cabin():
    pad=padmat('pad');dk=padmat('padd',(.10,.115,.13),4.5);mt=solid('metal',(.42,.44,.46),.28,Metallic=.9);pl=solid('plast',(.72,.73,.71),.35,Coat_Weight=.3);bk=solid('blk',(.018,.02,.022),.4,Coat_Weight=.3);og=solid('org',(.80,.24,.02),.4,Coat_Weight=.4);ye=solid('yel',(.80,.55,.04),.45)
    W2,Z0,Z1,Y0=.80,.0,1.42,-1.1
    quad([(-W2,Y0,Z0),(-W2,EY,Z0),(-W2,EY,Z1),(-W2,Y0,Z1)],pad);quad([(W2,Y0,Z0),(W2,Y0,Z1),(W2,EY,Z1),(W2,EY,Z0)],pad);quad([(-W2,Y0,Z0),(W2,Y0,Z0),(W2,EY,Z0),(-W2,EY,Z0)],dk);quad([(-W2,Y0,Z1),(-W2,EY,Z1),(W2,EY,Z1),(W2,Y0,Z1)],pad);quad([(-W2,Y0,Z0),(-W2,Y0,Z1),(W2,Y0,Z1),(W2,Y0,Z0)],pad)
    n=96;V=[];T=[]
    for i in range(n):
        a=2*math.pi*i/n;c_,s_=math.cos(a),math.sin(a);k=min(W2/abs(c_) if c_ else 9,((Z1-WZ) if s_>0 else (WZ-Z0))/abs(s_) if abs(s_)>1e-6 else 9);V+=[(WR*c_,EY,WZ+WR*s_),(k*c_,EY,WZ+k*s_),(WR*1.02*c_,EY+.12,WZ+WR*1.02*s_)]
    for i in range(n):j=(i+1)%n;T+=[(i*3,i*3+1,j*3+1,j*3),(i*3,j*3,j*3+2,i*3+2)]
    mesh('front',V,T,pad,smooth=False);torus(WR+.012,.030,(0,EY-.012,WZ),(math.pi/2,0,0),mt);torus(WR+.062,.012,(0,EY-.006,WZ),(math.pi/2,0,0),bk)
    for i in range(20):a=2*math.pi*i/20;cyl(.0085,.014,((WR+.038)*math.cos(a),EY-.036,WZ+(WR+.038)*math.sin(a)),(math.pi/2,0,0),mt,seg=6)
    # console: sloped desk
    cs=empty('console',None,(0,.83,.385));cs.rotation_euler=(.30,0,0);bx((0,0,0),(7.6,2.9,.55),.30,pl,cs,h=.10);bx((0,-.02,.052),(7.0,2.4,.10),.09,bk,cs,h=.07)
    rng=np.random.default_rng(4);cols=[(.10,.9,.35),(1.,.55,.08),(.15,.55,1.),(1.,.12,.06),(.9,.9,.85)]
    for i in range(-9,10):
        for j in range(3):
            x=i*.070;y=-.17+j*.135
            if abs(x)<.17 and j<2:continue
            if rng.random()<.16:continue
            c=cols[rng.integers(5)];on=rng.random()<.55
            if rng.random()<.72:cyl(.0145,.016,(x,y,.070),(0,0,0),ledmat(c,2.2) if on else solid('btn',tuple(.35*q for q in c),.35,Coat_Weight=.4),cs,24,.003)
            else:cyl(.0045,.040,(x,y,.082),(rng.choice([-.4,.4]),0,0),mt,cs,12);cyl(.013,.006,(x,y,.066),(0,0,0),mt,cs,6)
    # THE button
    hz=NT('haz');tc=hz.n('TexCoord').outputs['Object'];q=hz.n('SeparateXYZ',{0:tc});st=hz.math('GREATER_THAN',hz.math('FRACT',hz.math('MULTIPLY',hz.math('ADD',q.outputs[0],q.outputs[1]),22.)),.5);hz=hz.done(hz.n('BsdfPrincipled',{'Base Color':hz.n('MixRGB',{'Fac':st,'Color1':(.80,.50,.02),'Color2':(.015,.015,.015)}),'Roughness':.4,'Coat Weight':.4}))
    bx((0,-.15,.066),(1.42,1.42,.16),.12,hz,cs,h=.05);cyl(.056,.030,(0,-.15,.090),(0,0,0),mt,cs,64,.004)
    rt=NT('red');ge=rt.n('LayerWeight',{'Blend':.4}).outputs['Facing'];em=rt.n('Value');em.outputs[0].default_value=1.;rt=rt.done(rt.n('BsdfPrincipled',{'Base Color':(.75,.012,.008),'Roughness':.18,'Coat Weight':1.,'Coat Roughness':.03,'Emission Color':(1.,.03,.01),'Emission Strength':em}))
    Bt=Surf(lambda p:box(p,(0,0,0),(.46,.46,.17),.16)*0+smax(np.sqrt(p[0]**2+p[1]**2)-.47,np.abs(p[2])-.17+.12*(p[0]**2+p[1]**2),.10),(-.6,-.6,-.3),(.6,.6,.3),.022);btn=mesh('BTN',Bt.v,Bt.t,rt,None,.1,parent=cs);btn.location=(0,-.15,.115)
    # instruments, screens, rails, hoses
    for x,z,rz,s in((-.60,.60,.35,.62),(.60,.60,-.35,.62)):o=inst(A('vintage_spacecraft_instrument')[0],(x,1.02,z),rz,s)
    sc=NT('scr');uv=sc.n('TexCoord').outputs['Object'];sx=sc.n('SeparateXYZ',{0:uv});tm=sc.n('Value');ph=sc.math('ADD',sc.math('MULTIPLY',sx.outputs[0],60.),sc.math('MULTIPLY',tm.outputs[0],5.));wv=sc.math('MULTIPLY',sc.math('MULTIPLY',sc.math('SINE',ph),sc.math('SINE',sc.math('MULTIPLY',ph,.37))),.032);ln=sc.math('POWER',2.718,sc.math('MULTIPLY',sc.math('ABSOLUTE',sc.math('SUBTRACT',sx.outputs[2],wv)),-420.));gr=sc.math('GREATER_THAN',sc.math('MAXIMUM',sc.math('FRACT',sc.math('MULTIPLY',sx.outputs[0],45.)),sc.math('FRACT',sc.math('MULTIPLY',sx.outputs[2],45.))),.94);scm=sc.done(sc.n('Emission',{'Color':sc.n('MixRGB',{'Fac':sc.math('MINIMUM',ln,1.),'Color1':sc.n('MixRGB',{'Fac':gr,'Color1':(.004,.03,.022),'Color2':(.01,.13,.08)}),'Color2':(.3,1.,.6)}),'Strength':1.6}))
    for x,rz in((-.665,.55),(.665,-.55)):
        e=empty('scr',None,(x,.88,.96));e.rotation_euler=(0,0,rz);bx((0,0,0),(1.45,.30,1.05),.12,bk,e,h=.06);o=mesh('scq',np.array([(-.115,-.0155,-.078),(.115,-.0155,-.078),(.115,-.0155,.078),(-.115,-.0155,.078)]),[(0,1,2,3)],scm,smooth=False,parent=e)
    for s in(1,-1):
        G=Surf(lambda p:smin(cap(p,(0,-6,0),(0,6,0),.16,.16),np.minimum(cap(p,(0,-5.6,0),(s*1.0,-5.6,0),.13,.13),cap(p,(0,5.6,0),(s*1.0,5.6,0),.13,.13)),.1),(-1.3,-6.5,-.4),(1.3,6.5,.4),.07);o=mesh('rail',G.v,G.t,ye,None,.1);o.location=(s*.70,.25,.72);
        for j,(r_,z_) in enumerate(((.022,1.30),(.015,1.255),(.011,1.225))):cyl(r_,2.4,(s*(.775-r_),.0,z_),(math.pi/2,0,0),[mt,og,bk][j],seg=20)
        quad([(s*.50,-1.,1.412),(s*.42,-1.,1.412),(s*.42,1.05,1.412),(s*.50,1.05,1.412)],ledmat((.90,.96,1.),7.))
    return dict(btn=btn,glow=em,tm=tm,cs=cs)
def stars(sun_dir=None):
    w=D.worlds.new('sp');C.scene.world=w;w.use_nodes=True;t=w.node_tree;t.nodes.clear();N=t.nodes.new;L=t.links.new;o=N('ShaderNodeOutputWorld');b=N('ShaderNodeBackground');tc=N('ShaderNodeTexCoord');cur=None
    for sc,th,pw in((70.,.045,1.),(130.,.055,.45),(26.,.022,3.)):
        v=N('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=sc;L(tc.outputs['Generated'],v.inputs['Vector']);m=N('ShaderNodeMapRange');m.interpolation_type='SMOOTHSTEP';L(v.outputs['Distance'],m.inputs[0]);m.inputs[1].default_value=th*1.6;m.inputs[2].default_value=0;wn=N('ShaderNodeTexWhiteNoise');L(v.outputs['Position'],wn.inputs[0]);q=N('ShaderNodeMath');q.operation='POWER';L(wn.outputs[0],q.inputs[0]);q.inputs[1].default_value=4.;q2=N('ShaderNodeMath');q2.operation='MULTIPLY';L(m.outputs[0],q2.inputs[0]);L(q.outputs[0],q2.inputs[1]);q3=N('ShaderNodeMath');q3.operation='MULTIPLY';L(q2.outputs[0],q3.inputs[0]);q3.inputs[1].default_value=34.*pw
        if cur is None:cur=q3.outputs[0]
        else:ad=N('ShaderNodeMath');L(cur,ad.inputs[0]);L(q3.outputs[0],ad.inputs[1]);cur=ad.outputs[0]
    n=N('ShaderNodeTexNoise');n.inputs['Scale'].default_value=2.4;n.inputs['Detail'].default_value=8;n.inputs['Distortion'].default_value=.6;L(tc.outputs['Generated'],n.inputs['Vector']);r=N('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position=.45;e[0].color=(.0004,.0006,.0016,1);e[1].position=.80;e[1].color=(.035,.020,.055,1);L(n.outputs[0],r.inputs[0]);c=N('ShaderNodeCombineColor');[L(cur,c.inputs[k]) for k in range(3)];a=N('ShaderNodeMixRGB');a.blend_type='ADD';a.inputs[0].default_value=1;L(r.outputs[0],a.inputs[1]);L(c.outputs[0],a.inputs[2]);L(a.outputs[0],b.inputs[0]);L(b.outputs[0],o.inputs[0]);return None,b
def earth(loc,R,rot):
    im=lambda t,f,nc=False,**k:(lambda i:(setattr(i.colorspace_settings,'name','Non-Color') if nc else None,t.n('TexImage',{0:k['uv']},image=i).outputs[0])[1])(D.images.load(os.path.join(os.path.dirname(AS),'trio','e',f) if not os.path.exists(os.path.join(os.path.dirname(AS),'e',f)) else os.path.join(os.path.dirname(AS),'e',f)))
    e=empty('earth',None,loc);e.rotation_euler=rot
    t=NT('earth');uv=t.n('TexCoord').outputs['UV'];c=im(t,'earth-blue-marble.jpg',uv=uv);wt=im(t,'earth-water.png',True,uv=uv);h=im(t,'earth-topology.png',True,uv=uv);c=t.n('HueSaturation',{'Color':c,'Saturation':1.25,'Value':1.5}).outputs[0]
    o=sphere(1,e,mat=t.done(t.n('BsdfPrincipled',{'Base Color':c,'Roughness':t.n('MapRange',{'Value':wt,'To Min':.85,'To Max':.32}).outputs[0],'Normal':t.bump(h,.7,.02)})),seg=192);o.scale=(R,)*3
    t=NT('cloud');uv=t.n('TexCoord').outputs['UV'];a=t.n('TexImage',{0:uv},image=D.images.load(os.path.join(os.path.dirname(AS),'e','clouds.png')));al=t.math('MULTIPLY',a.outputs['Alpha'],.95);k=sphere(1,e,mat=t.done(t.n('MixShader',{0:al,1:t.n('BsdfTransparent'),2:t.n('BsdfDiffuse',{'Color':(.95,.96,.98)})})),seg=192);k.scale=(R*1.008,)*3
    t=NT('atm');f=t.n('LayerWeight',{'Blend':.5}).outputs['Facing'];g=t.math('MULTIPLY',t.math('POWER',t.math('SUBTRACT',1,f),1.),0);ng=t.n('NewGeometry');nl=t.n('VectorMath',{0:ng.outputs['Normal'],1:(-.55,-.60,.58)},operation='DOT_PRODUCT').outputs['Value'];lit=t.n('MapRange',{'Value':nl,'From Min':-.25,'From Max':.5}).outputs[0]
    ed=t.math('MULTIPLY',t.math('POWER',f,2.6),t.n('MapRange',{'Value':f,'From Min':1.,'From Max':.90}).outputs[0]);q=sphere(1,e,mat=t.done(t.n('AddShader',{0:t.n('BsdfTransparent'),1:t.n('Emission',{'Color':(.22,.50,1.),'Strength':t.math('MULTIPLY',t.math('MULTIPLY',ed,lit),2.6)})})),seg=192);q.scale=(R*1.035,)*3
    for x in(o,k,q):x.visible_shadow=False
    q.visible_diffuse=False;return e,k
def shake(t,a):return Vector((a*math.sin(t*71)*.6+a*math.sin(t*113)*.4,a*.4*math.sin(t*59),a*math.sin(t*83)*.7+a*.3*math.sin(t*131)))
def lights(k=1.):
    a=[area((0,-.35,1.36),(0,.6,.3),.7,7.*k,(.92,.96,1.)),area((-.6,.35,1.2),(0,.7,.4),.25,3.*k,(1,.90,.78))]
    for q in D.lights:D.objects[q.name].visible_glossy=False
    return a
def pov(f=6.,lens=19):return POV(lens,f,.7,eye=(0,-.030,.178),down=-.09)
def drift(o,t,p,v,rot,w):o.location=Vector(p)+Vector(v)*t;o.rotation_euler=tuple(r+q*t for r,q in zip(rot,w))
def press(cab,pw,t,t0):
    d=S(t0-.12,t0,t)*(1-S(t0+.45,t0+.8,t));cab['btn'].location=(0,-.15,.115-.013*d);r=S(t0-1.0,t0-.35,t);dn=S(t0-.22,t0,t)*(1-S(t0+.45,t0+.75,t));bk=S(t0+.6,t0+1.3,t);e=r*(1-bk)
    pw.location=(lerp(.34,.040,e),lerp(.10,.625,e),lerp(.16,.545,e)-.052*dn);pw.rotation_euler=(.12-.10*dn,0,.42)
def k1():
    m,b=hdri('meadow_2',math.radians(-84),1.);cab=cabin();lights(.8);P=pov();comp(None,glare=.45,thr=1.3);pw=paw('pr',None,-1,4,LEN=5.5);B=bird();TR=[]
    cl=[card(puff(f'cl{i}',.95,(1,1,1),1.6,.5)[0],(0,2.6+.5*i,-9),(2.6,1.8),(0,0,.6)) for i in range(5)]
    def u(t):
        A_=.0010*S(5.4,5.9,t)+.0085*S(6.0,8.8,t);s=shake(t,A_);P.head(Vector((0,0,.40+.003*math.sin(t*1.6)))+s,.02*wob(t,3,.5),.012*math.sin(t*1.6)+.05*S(6,8,t),s.x*2);P.look(.02*wob(t,1,.6)+1.5*s.z,.012*wob(t,2,.6)+.10*S(5.2,5.8,t)+1.5*s.x-.02,0)
        press(cab,pw,t,4.7);cab['glow'].outputs[0].default_value=.10+.55*max(0,math.sin(t*5))**2 if t<4.7 else .5+.6*(math.sin(t*20)>0);cab['tm'].outputs[0].default_value=t*(1+3*S(5,6,t))
        m.inputs['Rotation'].default_value=(-1.15*S(6.0,8.6,t)**2,0,math.radians(-84));b.inputs[1].default_value=1.
        for i,c in enumerate(cl):q=(t-6.9-.42*i)/.55;c.location=(.6*math.sin(i*2.3),2.4+.4*i,lerp(3.2,-2.2,min(1,max(0,q)))+.3)
        jp=S(4.72,4.85,t)*(1-S(4.95,5.1,t));B['root'].location=Vector((-.30,.86,.455+.05*jp))+s*1.5;B['root'].scale=(1.15,)*3;B['root'].rotation_euler=(0,.25*math.sin(t*37)*S(6,8,t)*.5,math.pi-.35);B['head'].rotation_euler=(.05,.35*S(1.2,1.35,t)*(1-S(3.,3.15,t))-.4*S(3.3,3.45,t),-.9*S(2.2,2.35,t)*(1-S(5.0,5.1,t)));B['jaw'].rotation_euler=(-.35*S(4.8,4.9,t),0,0)
    return u,P.objs+[pw,cab['btn'],B['root'],B['head'],B['jaw'],(cab['glow'].outputs[0],'default_value'),(cab['tm'].outputs[0],'default_value'),(m.inputs['Rotation'],'default_value')]+cl
def space(E=((9.,26.,-9.5),15.,(.3,.2,2.2))):
    m,b=stars();cab=cabin();lights(.75);o_=sun((0,0,0),4.2,.01,(1,.96,.9));o_.rotation_euler=Vector((.55,.62,-.56)).to_track_quat('-Z','Y').to_euler();e,k=earth(*E);return cab,e,k
def k2():
    cab,e,k=space();P=pov();comp(None,glare=.45,thr=1.3);M=[mandarin() for _ in range(3)];B=bird();T=turtle();B['root'].scale=(1.3,)*3;T['root'].scale=(1.35,)*3;L=paw('pl',P.r,1);R_=paw('pr',P.r,-1,4)
    def u(t):
        q=t-9.8;P.head((.02*math.sin(q*.5),.02*math.sin(q*.4),.40+.03*math.sin(q*.6)),.05*math.sin(q*.45),.03*math.sin(q*.5),.10*math.sin(q*.5));P.look(.02*wob(t,1,.6)+.05*math.sin(q*.6),.012*wob(t,2,.6),.03*math.sin(q*.4))
        for p,s in((L,-1),(R_,1)):p.location=(s*(.17+.01*math.sin(q+s)),.20+.03*math.sin(q*.8+s),-.045+.02*math.cos(q*.9+s));p.rotation_euler=(.25+.12*math.sin(q*.9+s),0,-s*.12)
        eat=S(14.6,15.3,t);C.view_layer.update();mth=P.r.matrix_world@Vector((0,.225,-.03))
        p0=Vector((-.30+.075*q,.66-.02*q,.70-.022*q));M[0].location=p0.lerp(mth,eat);M[0].rotation_euler=(q*.7,q*.4,q*.3);k0=1.1*(1-S(15.25,15.4,t))+.0005;M[0].scale=(k0,)*3
        drift(M[1],q,(.42,.95,.42),(-.012,0,.030),(1,0,0),(.2,.5,.1));drift(M[2],q,(-.50,1.0,.95),(.02,-.01,-.012),(0,1,0),(-.3,.2,.4))
        B['root'].location=(.22-.012*q+.0*math.sin(q),.80,.86-.006*q);B['root'].rotation_euler=(.25*math.sin(q*.6),math.pi*.9+.16*q,math.pi+.3);B['head'].rotation_euler=(.1,.3*math.sin(q*1.3),.5*math.sin(q*.9))
        z=max(0,t-15.6);T['root'].location=(-.75+.40*z,.66,.60+.055*z+.012*math.sin(t*3));T['root'].rotation_euler=(.12*math.sin(t*4),-.16+.10*math.sin(t*2.2),-math.pi/2);T['head'].rotation_euler=(.1,0,.6*S(17.0,17.3,t)*(1-S(18.6,19.,t)))
        e.rotation_euler.z=2.2+.02*q;cab['glow'].outputs[0].default_value=.15;cab['tm'].outputs[0].default_value=t
    return u,P.objs+M+[L,R_,B['root'],B['head'],T['root'],T['head'],e,(cab['tm'].outputs[0],'default_value')]
def helmet(par):
    t=NT('glassh');f=t.n('LayerWeight',{'Blend':.25}).outputs['Fresnel'];g=t.done(t.n('MixShader',{0:t.math('MULTIPLY',t.math('POWER',t.n('LayerWeight',{'Blend':.5}).outputs['Facing'],3.),.32),1:t.n('BsdfTransparent',{'Color':(.97,.99,1)}),2:t.n('BsdfGlossy',{'Color':(.7,.85,1),'Roughness':.05})}))
    o=sphere(1,par,(0,.115,.02),g,'helm',72);o.scale=(.150,.300,.155);o.visible_shadow=False;wh=solid('suit',(.80,.80,.78),.5);r=torus(.118,.022,(0,-.150,.0),(math.pi/2,0,0),solid('ringm',(.45,.47,.50),.25,Metallic=.9));r.parent=par;og=solid('suito',(.85,.25,.02),.4,Coat_Weight=.3);bx((0,-.36,.085),(1.05,1.6,.62),.25,og,par,h=.07);cyl(.030,.20,(-.045,-.36,.165),(math.pi/2,0,0),wh,par,32,.01);cyl(.030,.20,(.045,-.36,.165),(math.pi/2,0,0),wh,par,32,.01)
    return o
def k3():
    cab,e,k=space(((-12.,24.,-10.),14.,(.2,.1,4.0)));P=pov(6.,21);comp(None,glare=.45,thr=1.3);G=caiman();helmet(G['root']);area((-.25,1.34,1.42),(0,1.62,.75),.35,24,(1,.96,.90));area((.65,1.36,.35),(0,1.8,.7),.3,7,(.75,.88,1));G['root'].scale=(1.75,)*3;G['root'].rotation_mode='XYZ'
    for q in D.lights:D.objects[q.name].visible_glossy=False
    M=mandarin();cl=paw('gclaw',None,1,9);cl.scale=(.001,)*3
    def u(t):
        q=t-20.2;P.head((.01*math.sin(q*.5),.10*S(20.4,22.,t),.42+.02*math.sin(q*.6)),.03*math.sin(q*.5),.04+.02*math.sin(q*.5),.05*math.sin(q*.5));P.look(.015*wob(t,1,.6),.012*wob(t,2,.6)+.03,.02*math.sin(q*.4))
        en=S(20.6,22.6,t);kn=sum(math.exp(-((t-x)/.07)**2) for x in(23.5,23.85));lv=S(25.6,27.8,t)
        G['root'].location=(lerp(1.15,.0,en)-.25*lv,lerp(2.6,1.84,en)-.050*kn+.35*lv,lerp(1.02,.68,en)+.015*math.sin(t*.9)+.10*lv);G['root'].rotation_euler=(-.10+.04*math.sin(t*.7)+.35*lv,lerp(.8,.05,en)+.06*math.sin(t*.6)+.9*lv,math.pi+lerp(.75,-.07,en)-.5*lv)
        bl=blink(t,22.9,24.9,25.2)
        for l in G['lids']:l.rotation_euler.x=.75-1.95*bl
        drift(M,q,(-.34,.80,.62),(.03,0,.012),(0,0,0),(.3,.5,.2));e.rotation_euler.z=4.+.02*q;cab['tm'].outputs[0].default_value=t;cab['glow'].outputs[0].default_value=.15
    return u,P.objs+[G['root'],M,e,(cab['tm'].outputs[0],'default_value')]+G['lids']
def k4():
    cab,e,k=space();P=pov();comp(None,glare=.5,thr=1.2);MK=monkey();MK['root'].scale=(1.45,)*3;rng=np.random.default_rng(2)
    al=D.lights.new('alarm','SPOT');al.color=(1,.03,.015);al.spot_size=1.5;al.spot_blend=.6;al.shadow_soft_size=.04;ao=link(D.objects.new('alarm',al),None,(.0,.55,1.34));ao.visible_glossy=False;rd=ledmat((1,.04,.02),9.);d_=sphere(.045,None,(0,.62,1.385),rd,seg=32)
    # flower pot on the console with a single blade of grass
    pt=solid('pot',(.42,.13,.045),.75);Sp=Surf(lambda p:smax(smin(np.sqrt(p[0]**2+p[1]**2)-(.36+.12*p[2]),np.maximum(np.sqrt(p[0]**2+p[1]**2)-.50,np.abs(p[2]-.36)-.07),.05),np.abs(p[2])-.42,.04),(-.7,-.7,-.6),(.7,.7,.6),.03);pot=empty('pot',None,(0,.735,.510));mesh('potm',Sp.v,Sp.t,pt,None,.1,parent=pot).scale=(1.25,)*3;cyl(.052,.006,(0,0,.050),(0,0,0),solid('soil',(.035,.02,.012),.95),pot)
    bl=empty('blade',pot,(0,0,.05));g=blades(1,(-.001,.001,-.001,.001),rng,(.16,.165),.0075,None,lambda x,y:0*x,.28,name='oneblade',wind=(.12,-.1));g.parent=bl
    pf,_=puff('dust',.0,(1,1,1))
    def u(t):
        q=t-27.8;P.head((.01*math.sin(q*.5),.03*S(32.6,33.6,t),.41+.015*math.sin(q*.6)),.03*math.sin(q*.5),.012*math.sin(q*.5)-.02,.04*math.sin(q*.5));P.look(.02*wob(t,1,.7)+.10*S(28.3,28.6,t)*(1-S(29.0,29.4,t))-.10*S(29.3,29.7,t)*(1-S(30.2,30.7,t)),.012*wob(t,2,.6)+.10*S(28.2,28.6,t)*(1-S(30.3,30.8,t))-.01,0)
        cut=1-S(36.9,37.4,t)*.0;al.energy=(55+35*math.sin(t*6.))*S(28.0,28.2,t);ao.rotation_euler=(.45,0,t*5.2)
        en=S(33.6,34.9,t);MK['root'].location=(lerp(.95,.115,en),lerp(.95,.83,en),lerp(.95,.475,en)+.01*math.sin(t*1.1));ch=S(35.7,35.9,t)*(1-S(38.6,38.9,t));cw=math.sin(t*17)*ch;MK['root'].rotation_euler=(.1*math.sin(t*.8),lerp(-1.4,.10,en),math.pi+lerp(-.9,.15,en));MK['head'].rotation_euler=(.10*S(34.9,35.1,t)*(1-S(35.6,35.8,t))+.06*cw,.12*math.sin(t*1.1),.55*S(34.4,34.7,t)*(1-S(35.6,35.9,t))-.2*S(36.2,36.4,t))
        pk=S(35.15,35.5,t);C.view_layer.update();mth=MK['head'].matrix_world@Vector((0,.043,-.014));p=Vector((0,0,.05)).lerp(pot.matrix_world.inverted()@mth,pk);k_=S(35.6,37.6,t);bl.location=p;bl.rotation_euler=(.06*math.sin(t*1.7),1.35*pk+.1*cw,0);bl.scale=(1,1,max(.02,1-k_))if k_<1 else (.001,)*3
        cab['tm'].outputs[0].default_value=t*2;cab['glow'].outputs[0].default_value=.15
    return u,P.objs+[MK['root'],MK['head'],bl,ao,(al,'energy'),(cab['tm'].outputs[0],'default_value')]
def k5():
    cab,e,k=space(((0.6,30.,-1.6),14.5,(-.02,-.12,-.80)));P=pov(8.,21);comp(None,glare=.5,thr=1.3);pw=paw('pr',None,-1,4,LEN=5.5);B=bird();T=turtle();B['root'].scale=(1.3,)*3;T['root'].scale=(1.35,)*3
    pl=NT('plasma');n=pl.n('TexNoise',{'Vector':pl.n('TexCoord').outputs['Object'],'Scale':1.6,'Detail':6,'Distortion':1.2},noise_dimensions='4D');pt=pl.n('Value');pl.set(n.inputs['W'],pt.outputs[0]);am=pl.n('Value');c=pl.ramp(n.outputs[0],[(.30,(.35,.02,.0)),(.55,(1.,.22,.02)),(.75,(1.,.75,.30))]);pm=pl.done(pl.n('AddShader',{0:pl.n('BsdfTransparent'),1:pl.n('Emission',{'Color':c,'Strength':pl.math('MULTIPLY',am.outputs[0],pl.math('MULTIPLY',n.outputs[0],7.))})}));q_=quad([(-1.5,1.62,-.6),(1.5,1.62,-.6),(1.5,1.62,2.1),(-1.5,1.62,2.1)],pm,'plasma')
    pg=area((0,1.36,WZ),(0,0,.5),.5,0.,(1,.38,.08));pg.visible_glossy=False
    def u(t):
        q=t-39.2;A_=.0012*S(49.6,50.,t)+.0095*S(50.0,51.6,t);s=shake(t,A_);P.head(Vector((.01*math.sin(q*.5),.06*S(39.4,41.5,t)*(1-S(46.6,47.6,t)),.42+.02*math.sin(q*.6)*(1-S(47,48,t))))+s,.03*math.sin(q*.5)*(1-S(47,48,t)),.03+.02*math.sin(q*.5)*(1-S(47,48,t))-.03*S(46.8,47.6,t),.05*math.sin(q*.5)*(1-S(47,48,t)));P.look(.015*wob(t,1,.6)+1.5*s.z,.012*wob(t,2,.6)+.04-.09*S(46.9,47.5,t)*(1-S(49.6,50.1,t))+1.5*s.x,0)
        press(cab,pw,t,49.4);cab['glow'].outputs[0].default_value=.12+.7*max(0,math.sin(t*5))**2*S(46.4,46.9,t);g=S(49.9,51.3,t);am.outputs[0].default_value=g;pt.outputs[0].default_value=t*4;pg.data.energy=45*g*(1+.3*math.sin(t*37))
        zoom=S(49.8,51.7,t)**2;e.location=(.6,30-11*zoom,-1.6);e.rotation_euler=(-.02,-.12,-.80+.018*q)
        B['root'].location=Vector((.46,.86,.80+.02*math.sin(t*.8)))+s;B['root'].rotation_euler=(.2*math.sin(t*.7),math.pi*(.1+.05*math.sin(t*.5)),math.pi+.5);B['head'].rotation_euler=(.1,.3*math.sin(t*.9),.5*math.sin(t*.7)-.6*S(46.9,47.1,t));T['root'].location=Vector((-.45,.90,.55+.02*math.sin(t*.7+1)))+s;T['root'].rotation_euler=(.2*math.sin(t*.5),.2,-1.9);T['head'].rotation_euler=(.1,0,.5*math.sin(t*.8));cab['tm'].outputs[0].default_value=t
    return u,P.objs+[pw,cab['btn'],e,B['root'],B['head'],T['root'],T['head'],(cab['glow'].outputs[0],'default_value'),(cab['tm'].outputs[0],'default_value'),(am.outputs[0],'default_value'),(pt.outputs[0],'default_value'),(pg.data,'energy')]
def k6():
    hdri('meadow_2',math.radians(-84),1.);rng=np.random.default_rng(5);gz=lambda x,y:.05*hills(x,y);terrain(gz,-9,9,-3,15,220,texmat('mud','mud_forest',.8,(.6,.7,.45)));path=lambda x,y:((np.abs(x)<.16)&(y<.9))|((x-.42)**2+(y-2.7)**2<.45)|((x+.36)**2/.05+(y-1.9)**2/.5<1)
    blades(62000,(-1.7,1.7,-.2,5.),rng,(.09,.24),.0032,path,gz);blades(36000,(-7,7,4.,13),rng,(.3,.65),.0055,None,gz);z=lambda x,y:float(gz(x,y));scatter(A('dandelion_01','LOD0'),24,(-1.2,1.2,.5,4),rng,(.7,1.2),z,lambda x,y:abs(x)<.35);scatter([o for o in A('periwinkle_plant','LOD0')],36,(-1.8,1.8,.6,4.5),rng,(.9,1.5),z,lambda x,y:x>-.65 and x<1.2)
    for i in range(16):x=rng.uniform(-12,12);tree(x,rng.uniform(9,14),0,rng.uniform(1.8,3.2),rng.uniform(0,6),'dc'[rng.integers(2)])
    P=POV(18,8.,.9,down=-.12);comp((4,60),(.85,.95,1.),.16,.45,sky=1.)
    # landed capsule: blunt cone, scorched base, window, open hatch
    wm=NT('hull');ob=wm.n('SeparateXYZ',{0:wm.n('TexCoord').outputs['Object']});sc=wm.n('MapRange',{'Value':wm.math('ADD',ob.outputs[2],wm.math('MULTIPLY',wm.noise(5,5),.5)),'From Min':.10,'From Max':.75}).outputs[0];wm=wm.done(wm.n('BsdfPrincipled',{'Base Color':wm.n('MixRGB',{'Fac':sc,'Color1':(.035,.026,.02),'Color2':(.72,.71,.68)}),'Roughness':.45,'Metallic':.25,'Coat Weight':.2}))
    H=Surf(lambda p:smax(np.sqrt(p[0]**2+p[1]**2)-(.82-.55*p[2]),np.abs(p[2]-.5)-.5,.10),(-1,-1,-.15),(1,1,1.15),.03);cp=empty('caps',None,(.42,2.75,.02));cp.scale=(1.05,)*3;cp.rotation_euler=(.13,-.16,.2);mesh('hull',H.v,H.t,wm,None,1,parent=cp);tr=torus(.17,.025,(-.10,-.60,.52),(math.pi/2-.50,0,0),solid('mt',(.4,.42,.44),.3,Metallic=.9));tr.parent=cp;g=sphere(.16,cp,(-.10,-.585,.52),solid('gl',(.01,.02,.03),.05,Coat_Weight=1.));g.scale=(1,.15,1);g.rotation_euler=(-.50,0,0)
    pc=NT('chute');sx=pc.n('SeparateXYZ',{0:pc.n('TexCoord').outputs['Object']});an=pc.math('FRACT',pc.math('MULTIPLY',pc.math('ARCTAN2',sx.outputs[1],sx.outputs[0]),12/6.2832));pc=pc.done(pc.n('BsdfPrincipled',{'Base Color':pc.n('MixRGB',{'Fac':pc.math('GREATER_THAN',an,.5),'Color1':(.80,.17,.015),'Color2':(.82,.80,.75)}),'Roughness':.7}))
    Ch=Surf(lambda p:np.abs(np.sqrt(p[0]**2+p[1]**2+(p[2]*2.2)**2)-1.5-.10*np.sin(np.arctan2(p[1],p[0])*12)-.12*np.sin(p[0]*3+p[1]*2))-.025+np.maximum(0,.02-p[2])*3,(-1.9,-1.9,-.05),(1.9,1.9,.95),.035);co=mesh('chute',Ch.v,Ch.t,pc,None,1);co.location=(-1.35,5.2,.05);co.scale=(.9,.9,1.)
    G=caiman();h_=helmet(G['root']);G['root'].scale=(1.25,)*3;area((-.3,.5,1.5),(0,1.8,.4),.6,10,(1,.95,.85));MK=monkey();MK['root'].scale=(1.9,)*3;B=bird();B['root'].scale=(1.3,)*3
    tf=empty('tuft');b_=blades(110,(-.020,.020,-.020,.020),rng,(.13,.24),.0030,None,lambda x,y:0*x,.4,name='tuft');b_.parent=tf
    pf,pt=puff('smoke',.35,(.75,.75,.75),2.);sm=[card(pf,(.6,3.2,.6),(.4,.4),(0,0,.5)) for _ in range(6)]
    def u(t):
        q=t-51.8;c=math.sin(q*14)*S(52.6,52.9,t)*(1-S(56.6,57,t));P.head((0,0,.33+.003*c),.02*wob(t,3,.6),-.03+.012*c,.012*c);P.look(.02*wob(t,1,.7)+.06*math.sin((t-51.8)*.9),.012*wob(t,2,.6)+.02,0);C.view_layer.update();mth=P.r.matrix_world@Vector((0,.205,-.030));k=S(52.6,56.6,t);tf.location=mth;tf.rotation_euler=(-1.0+.15*c,.5+.12*c,0);tf.scale=(1-.3*k,1-.3*k,max(.04,1-.95*k))
        G['root'].location=(-.34,1.42,.17+.004*math.sin(t*1.4));G['root'].rotation_euler=(.05,.03*math.sin(t),math.pi+.22);
        for l in G['lids']:l.rotation_euler.x=.75-1.95*blink(t,53.4,55.2)
        MK['root'].location=(.40,2.32,1.02);MK['root'].location=cp.matrix_world@Vector((-.02,-.05,.985));MK['root'].rotation_euler=(0,0,math.pi+.1);cw=math.sin(t*17);MK['head'].rotation_euler=(.05*cw,.1*math.sin(t),.3*math.sin(t*.9));hw=G['root'].matrix_world@Vector((0,.02,.177));B['root'].location=hw;B['root'].rotation_euler=(0,0,math.pi+.3);B['head'].rotation_euler=(0,.4*S(54,54.1,t)-.6*S(55,55.1,t),.3*math.sin(t*2))
        for i,o in enumerate(sm):a=((t*.35+i/6)%1);o.location=(.42+.25*a+.1*math.sin(i*3),2.95,.15+1.7*a);r=.18+.5*a;o.scale=(r,r,1)
        pt.outputs[0].default_value=t*.2
    return u,P.objs+[tf,G['root'],MK['root'],MK['head'],B['root'],B['head'],(pt.outputs[0],'default_value')]+G['lids']+sm
SHOTS=dict(k1=k1,k2=k2,k3=k3,k4=k4,k5=k5,k6=k6)
from runner import go
if __name__=='__main__':go(SHOTS,CUT,FULL)
