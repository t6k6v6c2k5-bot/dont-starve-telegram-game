# «Ціна на гречку», 40 с. S=… FR=a,b STEP=2 python grechka.py <тека> семпли ширина висота
import bpy,os,sys,math,random,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from human import *
S=os.environ['S']; LB=S+'/test/lab/'; TAU=math.tau
out,smp,W,HH=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
bpy.ops.wm.open_mainfile(filepath=S+'/test/cast.blend'); sc=bpy.context.scene; M=bpy.data.materials; col=sc.collection
img=lambda n:bpy.data.images.load(LB+n+'.png',check_existing=True)
def mat(n,c=(.8,.8,.8),r=.5,im=None,e=0,met=0,coat=0,uv=None):
    m=M.new(n); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=tuple(c)+(1,); p.inputs['Roughness'].default_value=r; p.inputs['Metallic'].default_value=met; p.inputs['Coat Weight'].default_value=coat
    if im:
        q=m.node_tree.nodes.new('ShaderNodeTexImage'); q.image=img(im); m.node_tree.links.new(q.outputs[0],p.inputs['Base Color'])
        if e: m.node_tree.links.new(q.outputs[0],p.inputs['Emission Color'])
        if uv: 
            a=m.node_tree.nodes.new('ShaderNodeTexCoord'); b=m.node_tree.nodes.new('ShaderNodeMapping'); b.inputs['Scale'].default_value=(uv,uv,uv); m.node_tree.links.new(a.outputs['Object'],b.inputs[0]); m.node_tree.links.new(b.outputs[0],q.inputs[0])
    elif e: p.inputs['Emission Color'].default_value=tuple(c)+(1,)
    p.inputs['Emission Strength'].default_value=e; return m
def obj(me,loc=(0,0,0),rot=0,sc_=None):
    o=bpy.data.objects.new(me.name,me); col.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rot)
    if sc_: o.scale=sc_
    return o
def mesh(n,vs,fs,ms,mi=None,uv=None,sm=False):
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs)
    for m in ms: me.materials.append(m)
    for i,p in enumerate(me.polygons):
        if mi: p.material_index=mi[i]
        p.use_smooth=sm
    if uv:
        l=me.uv_layers.new()
        for p in me.polygons:
            for li,c in zip(p.loop_indices,uv[p.index]): l.data[li].uv=c
    return me
Q=[(0,0),(1,0),(1,1),(0,1)]
def box(n,sx,sy,sz,m,front=None):  # лицьова грань дивиться в +Y (до покупця)
    x,y,z=sx/2,sy/2,sz; vs=[(-x,-y,0),(x,-y,0),(x,y,0),(-x,y,0),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    fs=[(2,3,7,6),(0,1,5,4),(1,2,6,5),(3,0,4,7),(4,5,6,7),(3,2,1,0)]; return mesh(n,vs,fs,[m,front or m],[1,0,0,0,0,0],[Q]*6)
def bag(n,w,d,h,fm,bm):   # м'яка пачка: подушка з запаяним верхом
    N,K=12,16; vs=[];fs=[];uv=[];mi=[]
    for side in(1,-1):
        o=len(vs)
        for j in range(K+1):
            for i in range(N+1):
                u,v=i/N,j/K; e=(1-abs(2*u-1)**3.2)*min(1,v*9)**.5*min(1,(1-v)*3.2)**.8; k=1-.05*math.sin(v*9+u*4)*(.4); vs.append(((u-.5)*w*(1-.05*math.sin(v*math.pi)),side*(d/2*e*k+.0002),v*h))
        for j in range(K):
            for i in range(N):
                a=o+j*(N+1)+i; q=(a,a+1,a+N+2,a+N+1); c=[(i/N,j/K),((i+1)/N,j/K),((i+1)/N,(j+1)/K),(i/N,(j+1)/K)]
                if side==1: q=q[::-1]; c=[(1-x,y) for x,y in c[::-1]]
                fs.append(q); uv.append(c); mi.append(0 if side==1 else 1)
    return mesh(n,vs,fs,[fm,bm],mi,uv,True)
def lathe(n,prof,ms,fm=None,K=24):
    vs=[];fs=[];uv=[];mi=[]
    for r,z in prof:
        for i in range(K): vs.append((r*math.cos(TAU*i/K),r*math.sin(TAU*i/K),z))
    for j in range(len(prof)-1):
        for i in range(K): fs.append((j*K+i,j*K+(i+1)%K,(j+1)*K+(i+1)%K,(j+1)*K+i)); u=lambda x:((.75-x/K)%1.0001)*3-1; uv.append([(u(i),0),(u(i+1),0),(u(i+1),1),(u(i),1)]); mi.append(fm(j,i) if fm else 0)
    return mesh(n,vs,fs,ms,mi,uv,True)
# --- товари
white=mat('w',(.82,.82,.80),.5); steel=mat('shelf',(.72,.73,.74),.38,met=.25); dark=mat('dark',(.05,.05,.055),.6)
fr=lambda n,r=.32:mat('l_'+n,im=n,r=r,coat=.25)
P={}
for n,w,d,h in(('grechka',.13,.075,.20),('rys',.13,.075,.20),('pshono',.13,.07,.19),('makarony',.17,.08,.24),('tsukor',.12,.08,.17)): P[n]=(bag(n,w,d,h,fr(n),mat(n+'b',{'grechka':(.05,.12,.04),'rys':(.5,.03,.03),'pshono':(.8,.5,.05),'makarony':(.02,.1,.35),'tsukor':(.8,.85,.9)}[n],.35)),w+.012,d)
P['boroshno']=(box('boroshno',.12,.085,.21,mat('bo',(.85,.83,.76),.8),fr('boroshno',.8)),.13,.085)
P['kava']=(box('kava',.09,.06,.17,mat('ka',(.05,.02,.01),.3),fr('kava')),.10,.06)
oil=mat('oil',(.85,.50,.03),.08,coat=.5); oil.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=.35; ol=fr('oliya'); cap=mat('cap',(.75,.05,.04),.4)
P['oliya']=(lathe('oliya',[(0,0),(.038,.002),(.041,.02),(.040,.09),(.040,.19),(.036,.215),(.018,.245),(.0145,.26),(.0165,.262),(.0165,.285),(0,.286)],[oil,ol,cap],lambda j,i:2 if j>=7 else 1 if j==3 and 2<=i<=9 else 0),.09,.085)
egg=lathe('egg',[(0,0)]+[(.0215*math.sin(math.pi*k/9)*(1-.12*math.cos(math.pi*k/9)*-1),.028*(1-math.cos(math.pi*k/9))) for k in range(1,9)]+[(0,.056)],[mat('egg',(.72,.47,.30),.55)],K=14); tray=box('tray',.30,.13,.035,mat('tray',(.42,.40,.36),.95))
# --- магазин. Полиця: перед y=-.72 дивиться в +Y; люди стоять коло y=0 обличчям у -Y. Навпроти — друга полиця.
near=[]; ZS=[.12,.46,.80,1.14,1.50,1.88]; tags={}
def tagm(n):
    if n not in tags: tags[n]=mat('t_'+n,im='tag_'+n,r=.35,e=.25)
    return tags[n]
tagme={}
def tagobj(n,x,z,y,rz,nr):
    if n not in tagme: tagme[n]=mesh('tag_'+n,[(-.052,0,-.029),(.052,0,-.029),(.052,0,.029),(-.052,0,.029)],[(1,0,3,2)],[tagm(n)],uv=[[(0,0),(1,0),(1,1),(0,1)]])
    o=obj(tagme[n],(x,y,z),rz); nr.append(o); return o
def shelf(x0,x1,yf,sg,plan,nr):   # sg=+1 перед дивиться в +Y
    D=.42
    a=lambda o:nr.append(o) or o
    a(obj(box('back',x1-x0,.03,2.15,white),((x0+x1)/2,yf-sg*(D+.02),0))); a(obj(box('base',x1-x0,D,.11,dark),((x0+x1)/2,yf-sg*D/2,0)))
    for z in ZS: a(obj(box('sh',x1-x0,D,.022,steel),((x0+x1)/2,yf-sg*D/2,z-.022))); a(obj(box('rail',x1-x0,.008,.062,white),((x0+x1)/2,yf+sg*.004,z-.064)))
    n=round((x1-x0)/.9)
    for i in range(n+1): a(obj(box('post',.03,D,2.15,steel),(x0+(x1-x0)*i/n,yf-sg*(D/2+.012),0)))
    rnd=random.Random(5+int(sg))
    for li,z in enumerate(ZS):
        x=x0+.03; pl=plan[li%len(plan)]; c=0
        while x<x1-.1:
            nm=pl[c%len(pl)]; c+=1; me,w,d=P[nm]; k=max(3,int(.72/w)); xs=x
            for i in range(k):
                if x+w>x1-.02: break
                for q in range(2 if sg>0 or li in(2,3,4) else 1):
                    if q==0 and rnd.random()<.06: continue
                    o=obj(me,(x+w/2,yf-sg*(.045+d/2+q*(d+.012)),z),(0 if sg>0 else math.pi)+rnd.uniform(-.07,.07)); a(o)
                x+=w
            x+=.03
shelf(-2.7,5.4,2.35,-1,[['makarony','boroshno','kava'],['rys','tsukor','pshono'],['kava','makarony','oliya'],['pshono','rys','boroshno'],['oliya','kava','makarony'],['boroshno','tsukor']],[])
# ближня полиця: три секції під трьох героїв
ZT=1.50; HERO=[('grechka',0.0,'g0'),('eggs',1.25,'ya0'),('oliya',2.5,'ol0')]; tagO={}
D=.42; yf=-.60; nr=near; a=lambda o:nr.append(o) or o; x0,x1=-1.8,4.2; xm=(x0+x1)/2
a(obj(box('back',x1-x0,.03,2.15,white),(xm,yf-D-.02,0))); a(obj(box('base',x1-x0,D,.11,dark),(xm,yf-D/2,0)))
for z in ZS: a(obj(box('sh',x1-x0,D,.022,steel),(xm,yf-D/2,z-.022))); a(obj(box('rail',x1-x0,.008,.062,white),(xm,yf+.004,z-.064)))
rnd=random.Random(9); order=['rys','grechka','makarony','EGG','boroshno','oliya','pshono','tsukor']
heroPack=None; PX=-.155
for li,z in enumerate(ZS):
    x=x0+.03
    seq=order if li==4 else order[li%5:]+order[:li%5]; c=0
    if li==4:
        lay=[('rys',-1.75,-.62),('pshono',-.58,-.40),('grechka',-.36,.52),('makarony',.58,.86),('EGG',.90,1.62),('tsukor',1.68,2.08),('oliya',2.14,2.92),('boroshno',2.98,4.1)]
    else:
        lay=[];
        while x<x1-.3: w=rnd.uniform(.5,.85); lay.append((seq[c%8] if seq[c%8]!='EGG' else 'kava',x,min(x+w,x1-.04))); x+=w+.05; c+=1
    for nm,xa,xb in lay:
        if nm=='EGG':
            for i in range(2):
                for lv in range(1): 
                    cx=xa+.17+i*.35; a(obj(tray,(cx,yf-.09,z+lv*.09)))
                    for ex in range(5):
                        for ey in range(2): a(obj(egg,(cx-.112+ex*.056,yf-.09-.03+ey*.06,z+.018+lv*.09),rnd.random()*6))
            continue
        me,w,d=P[nm]; k=int((xb-xa)/w)
        for i in range(k):
            for q in range(3):
                o=obj(me,(xa+w*(i+.5),yf-.045-d/2-q*(d+.01),z),rnd.uniform(-.05,.05)); a(o)
                if li==4 and nm=='grechka' and q==0 and abs(xa+w*(i+.5)-PX)<w/2: heroPack=o
        if li!=4: tagobj({'grechka':'ry0','rys':'ry0','pshono':'ry0','kava':'ma0','makarony':'ma0','boroshno':'bo0','tsukor':'bo0','oliya':'ol0'}[nm],(xa+xb)/2,z-.033,yf+.011,0,nr)
near.remove(heroPack)
for o in list(near):
    if o.name.startswith('grechka') and abs(o.location.z-1.5)<.01 and -.36<o.location.x<PX-.05: near.remove(o); bpy.data.objects.remove(o)

TX={'g':.02,'ya':1.25,'ol':2.5,'ry':-1.2,'ma':.72,'bo':3.4}; TZ=ZT-.033; TY=yf+.013
for k,n in(('g',6),('ya',2),('ol',2),('ry',2),('ma',2),('bo',2)):
    for i in range(n): o=tagobj('%s%d'%(k,i),TX[k],TZ,TY,0,[]); tagO[(k,i)]=o
sign=obj(mesh('sign',[(-.17,0,-.12),(.17,0,-.12),(.17,0,.12),(-.17,0,.12)],[(1,0,3,2)],[mat('sign',im='sign',r=.4,e=.15)],uv=[[(0,0),(1,0),(1,1),(0,1)]]),(.02,yf+.02,1.80))
fl=mat('floor',r=.16,im='floor',uv=.55); obj(mesh('fl',[(-9,-6,0),(14,-6,0),(14,7,0),(-9,7,0)],[(0,1,2,3)],[fl])); obj(mesh('cl',[(-9,-6,3.3),(14,-6,3.3),(14,7,3.3),(-9,7,3.3)],[(3,2,1,0)],[mat('ceil',(.8,.8,.8),.9,e=.10)]))
for x,c in((-8.9,(.8,.8,.76)),(13.9,(.62,.74,.70))): obj(mesh('wl',[(x,-6,0),(x,7,0),(x,7,3.3),(x,-6,3.3)],[(0,1,2,3)],[mat('wl',c,.8)]))
obj(mesh('wb',[(-9,-6,0),(14,-6,0),(14,-6,3.3),(-9,-6,3.3)],[(0,1,2,3)],[mat('wb',(.6,.6,.58),.8)])); obj(mesh('wf',[(-9,6.9,0),(14,6.9,0),(14,6.9,3.3),(-9,6.9,3.3)],[(3,2,1,0)],[mat('wf',(.6,.6,.58),.8)]))
# --- світло
lamps=[]
def area(loc,tgt,sx,sy,p,c,cam=False):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=p; l.color=c; o=obj(l,loc); o.rotation_euler=(V(tgt)-V(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam; lamps.append((l,p)); return o
for i in range(-2,5): area((i*2.2+.4,.75,3.24),(i*2.2+.4,.75,0),1.5,.22,34,(1,.96,.90),True)
key=area((-.9,-.95,2.45),(0,0,1.5),.8,.5,9,(1,.97,.92)); rim=area((1.0,1.5,2.5),(0,0,1.5),.7,.4,14,(.88,.94,1))
fills=[area((x,-.52,2.05),(x,.05,1.5),.7,.25,3.2,(1,.96,.92)) for x in(0,1.25,2.5)]
world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True; BG=world.node_tree.nodes['Background'].inputs; BG[0].default_value=(.75,.83,1,1); BG[1].default_value=.12
# --- герої
did=Human('did',(0,0,0)); baba=Human('baba',(1.25,.02,0)); san=Human('santa',(2.5,.05,0)); ALL=[did,baba,san]
tag=lambda k:V((TX[k],TY,TZ))
heroPack.location.y+=.025; heroPack.rotation_euler=(0,0,0); PK=heroPack.location.copy()
for h in ALL: h.hang(.215 if h is baba else .175); h.keep()
# баба притискає сумку? — руки складені; мужик тримає пляшку
eyeH={h.nm:h.W((h.P['eye.L'].head+h.P['eye.R'].head)/2) for h in ALL}
# сльоза
tear=obj(lathe('tear',[(0,-.0045),(.0022,-.004),(.0034,-.0018),(.0030,.0008),(.0016,.004),(0,.0075)],[mat('tear',(1,1,1),.02)],K=12)); tm=tear.data.materials[0].node_tree.nodes['Principled BSDF'].inputs; tm['Transmission Weight'].default_value=.9; tm['IOR'].default_value=1.33; tm['Emission Color'].default_value=(1,1,1,1); tm['Emission Strength'].default_value=.10
eyem={h.nm:[n for m in M if m.name.startswith('Human') and any(m.name==x.name for o in h.meshes if 'high-poly' in o.name for x in o.data.materials) for n in m.node_tree.nodes if n.name=='EnhancedEye'] for h in ALL}
C=bpy.data.cameras.new('c'); cam=obj(C); sc.camera=cam; C.dof.use_dof=True; C.sensor_fit='VERTICAL'; C.sensor_height=32; C.clip_start=.02
def shot(loc,tg,lens,fd,fs=2.0,roll=0):
    loc,tg=V(loc),V(tg); cam.location=loc; cam.rotation_euler=(tg-loc).to_track_quat('-Z','Y').to_euler(); cam.rotation_euler.rotate_axis('Z',math.radians(roll)); C.lens=lens; C.dof.focus_distance=(V(fd)-loc).length; C.dof.aperture_fstop=fs
def lerp(a,b,k): return a+(b-a)*k
# ---------- СЦЕНАРІЙ ----------
DUR=41.
CH=[5.42,7.72,11.86,12.24]          # ціна змінилась
SH=[6.35,9.25,12.75]               # подив діда
LID=[5.42,11.86,12.24]             # повіки «з очей» діда в плані цінника
SHOTS=[(0,'wide'),(2.3,'tag'),(3.7,'face'),(4.9,'tag'),(6.3,'face'),(8.0,'tag'),(9.2,'face'),(11.4,'tag'),(12.9,'ecu'),(17.6,'grab'),(21.6,'ecu2'),(23.4,'row'),(27.6,'tagya'),(28.6,'baba'),(31.0,'row2'),(34.0,'tags2'),(34.6,'tagya'),(35.2,'fd'),(35.95,'fb'),(36.7,'fs'),(37.5,'sign'),(39.2,'end')]
OFF,ON=31.9,33.3
def price(t): return 5 if t>=ON-.15 else sum(t>=b for b in CH)
def scene(t):
    s=[n for a,n in SHOTS if a<=t][-1]; t0=[a for a,n in SHOTS if a<=t][-1]; u=t-t0
    for h in ALL: h.reset()
    br=math.sin(t*1.9)
    # світло
    k=1.0
    if OFF<=t<ON: k=.35 if t<OFF+.08 else (.8 if OFF+.16<t<OFF+.22 else 0)
    elif ON<=t<ON+.3: k=(0,1,.2,1)[min(3,int((t-ON)/.08))]
    for l,p in lamps: l.energy=p*k
    if k==0:
        for f in fills: f.data.energy=2.8; f.data.color=(.35,.55,1)
    else:
        for f in fills: f.data.color=(1,.96,.92)
    BG[1].default_value=.12 if k else .035; M['ceil'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.10*k; sign.hide_render=t<ON
    for n,m in tags.items(): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.25 if k else .0
    # цінники
    g=price(t); d2=t>=ON-.15
    for (kk,i),o in tagO.items(): o.hide_render=(i!=g) if kk=='g' else (i!=int(d2))
    # --- дід
    did.rot('spine03','X',2+.35*br); shock=max([math.exp(-max(0,t-b-.3)*1.5)*ss(b,b+.22,t) for b in SH]+[0]); hold=ss(12.7,13.3,t)*(1-ss(OFF+.2,OFF+.5,t)); fin=pop(ON+.35,ON+.9,t)
    lean=.10*ss(6.2,7,t)*(1-ss(17.2,18,t)); did.rot('spine02','X',60*lean+3*hold)
    grab=ss(17.7,19.6,t); lift=ss(20.4,21.3,t)
    rc=ss(17.7,18.6,t)*(1-lift); did.rot('spine02','Z',20*rc); did.rot('spine01','Z',14*rc); did.rot('spine03','X',14*rc)
    # погляд: до цінника; у фіналі — на табличку
    tgt=tag('g'); 
    if t<1.5: tgt=V((lerp(-.75,.02,ss(.3,1.2,t)),TY,lerp(1.35,TZ,ss(.6,1.3,t))))
    if 37.3<=t<39.1: tgt=V((.02,TY,lerp(TZ,1.80,ss(37.3,37.7,t))))
    look_head=.5
    tr=hold*ss(14,17,t)*.35*math.sin(t*47)
    did.rot('head','Z',tr); did.look(tgt,look_head)
    # рука: навпомацки по пачку, очі не рухаються
    if t>17.6:
        rest=V((-.345,-.05,.90)); pre=PK+V((-.13,.165,.07)); fum=V((.05*math.sin((t-18.6)*7),0,.025*math.sin((t-18.6)*11)))*ss(18.3,18.6,t)*(1-ss(19.3,19.6,t)); con=PK+V((-.088,.052,.045))
        w=rest.lerp(pre,ss(17.7,18.5,t))+fum; w=w.lerp(con,ss(19.3,19.8,t)); held=V((-.22,-.34,1.17)); w=w.lerp(con+V((0,.17,.035)),ss(19.95,20.45,t)); w=w.lerp(held,lift)
        did.arm('R',w,(-.7,.35,-.8)); F=V((.05,-.5,-1)).lerp(V((.16,-.90,.42)),ss(17.7,18.5,t)).lerp(V((.16,-.97,.12)),ss(19.2,19.7,t)).lerp(V((.42,-.90,.12)),lift); U=V((.3,-1,.1)).lerp(V((-.1,.1,1)),ss(17.7,18.5,t)); did.hand('R',F,U)
        cl=ss(19.5,19.9,t); did.curl('R',{1:(22*cl,14*cl,10*cl),2:(10+26*cl,10+40*cl,6+24*cl),3:(10+27*cl,10+41*cl,6+24*cl),4:(10+28*cl,10+42*cl,6+24*cl),5:(10+30*cl,10+42*cl,6+24*cl)})
        scene.miss=did.miss; scene.flex=did.flex
        if t>=19.85:
            m=did.r.matrix_world@did.P['wrist.R'].matrix
            if scene.pk is None: scene.pk=True
            heroPack.matrix_world=m@scene.off
        else: heroPack.matrix_world=Matrix.Translation(PK)
    elif t<=17.6: heroPack.matrix_world=Matrix.Translation(PK)
    b=max([pulse(t,7.62,.17)*1.6]+[pulse(t,1.4,.12)]+[ss(32.0,32.1,t)*(1-ss(33.0,33.1,t)) if OFF<=t<ON+.2 else 0])
    if t>=37.5: b=max(b,pulse(t,40.1,.22)*1.6)
    tremb=hold*ss(13.5,16.5,t)*.12*(math.sin(t*39)+math.sin(t*61))
    sus=ss(6.9,7.4,t)*(1-hold)*(t<12.7)
    F=dict(brow=.18+.75*shock+.95*hold+.95*fin,browO=.05+.95*shock+1.15*hold+1.2*fin,browD=.55*sus*(1-min(1,shock)),squint=.28*sus*(1-min(1,shock)),wide=1.1*shock+1.75*hold+tremb+1.6*fin,down=.10*(1-hold)*(1-min(1,shock))*(1-fin)*(t<37.3),jaw=.03+.22*shock+.10*hold*ss(14,16,t)+.38*fin*(1-ss(37.3,38,t)*.6),frown=.28,press=.55*hold*(1-ss(14,16,t)*.5),stretch=.45*hold*ss(14.5,17,t),blink=b)
    if t>=39.1: F.update(brow=.75,browO=.15,browD=0,wide=.15,squint=.12,down=.05,jaw=.03,press=.5,frown=.75,shrug=.35)
    did.face(**F)
    red=hold*ss(13,17,t)+.35*(t>ON)
    for n in eyem['did']: n.inputs['EyeWhiteColor'].default_value=(.80,lerp(.74,.42,red),lerp(.70,.38,red),1)
    # --- баба і мужик тримають свої ціни
    for h,kk,ph in((baba,'ya',.7),(san,'ol',2.1)):
        h.rot('spine03','X',3+.35*math.sin(t*1.7+ph)); tg=tag(kk); aside=0
        if h is baba and 24<t<31.4: aside=0
        h.rot('head','Z',.35*math.sin(t*41+ph)); h.look(tg,.5); q=pop(ON+.45+.12*ph,ON+1.0+.12*ph,t); dk=ss(OFF+.2,OFF+.4,t)*(1-ss(ON,ON+.1,t))
        fc=dict(brow=.55+(.35 if h is baba else 1.1)*q,browO=.7+.3*q,wide=1.55*(1-dk)+.1*q,stretch=.3,press=.35*(1-q),jaw=.03+(.42 if h is baba else .50)*q*(1-ss(38,39,t)*.5),blink=dk,frown=.25)
        h.face(**fc)
    # баба: палець до губ «Тссс», очей із яєць не зводить
    if 27<=t<31.2:
        k=ss(29.0,29.6,t)*(1-ss(30.7,31.1,t))
        if k>0:
            mo=baba.W((baba.P['jaw'].tail)); lip=baba.W(baba.P['oris05'].head) if 'oris05' in baba.P else mo
            rw=V((1.0,-.09,.78)); w=rw.lerp(lip+V((-.03,-.03,-.17)),k); q0={h:baba.P[h].matrix_basis.copy() for h in ARMR}
            for it in range(3):
                for h in ARMR: baba.P[h].matrix_basis=q0[h]
                baba.up(); baba.arm('R',w,(-.7,.1,-1)); baba.hand('R',V((-.05,-.2,-1)).lerp(V((.0,.08,1)),k),V((.3,-1,0)).lerp(V((.10,.99,0)),k)); baba.curl('R',{2:(-6*k,-14*k,-8*k),3:(66*k,76*k,32*k),4:(66*k,78*k,32*k),5:(66*k,78*k,32*k)}); baba.thumb('R',k); baba.curl('R',{1:(0,12*k,30*k)})
                w+=(lip+V((0,-.010,-.012))-baba.W(baba.P['finger2-3.R'].tail))*ss(.6,1,k)
            scene.miss=baba.miss; scene.flex=baba.flex
            baba.face(brow=.55,browO=.75,browD=.25*k,wide=1.1,pucker=.75*k,press=.2,frown=.1)
    # сльоза по щоці діда
    tear.hide_render=not(14.6<t<17.6 or 21.6<=t<23.4)
    if not tear.hide_render:
        e=did.P['eye.R']; tt=(t-14.6) if t<17.6 else (t-20.6); z=.016+.018*tt**1.2; hm=did.P['head'].matrix; c=e.head; org=did.W(c+V((-.006,-.30,-z))); dg=bpy.context.evaluated_depsgraph_get(); eb=did.body.evaluated_get(dg); im=eb.matrix_world.inverted(); ok,p,nn,_=eb.ray_cast(im@org,(im.to_3x3()@did.r.matrix_world.to_3x3()@V((0,1,0))).normalized())
        if ok: tear.location=eb.matrix_world@p; tear.scale=[min(1,tt*2)*1.5]*3
    # --- камери
    nearvis=True; H=did.W(did.P['head'].head)
    E=V((0,-.10,1.62))
    if s=='wide': shot((lerp(-1.25,-1.05,u/2.3),-.30,1.62),(.12,-.28,1.30),30,(0,-.1,1.6),2.8)
    elif s=='tag': shot((.05,lerp(-.22,-.25,u/1.3),1.52),(.012,yf,1.50),42,tag('g'),5.6)
    elif s=='face': shot((.36,-1.08,1.50),(0,-.05,1.575),58,did.eyept(),2.4); nearvis=False
    elif s=='ecu': shot((lerp(.36,.31,u/5),lerp(-.90,-.76,u/5),1.57),(-.005,-.13,1.575),56,did.eyept(),2.4); nearvis=False
    elif s=='grab': shot((1.05,-.36,1.60),(-.02,-.33,1.47),30,did.eyept(),4.5)
    elif s=='ecu2': shot((-.17,-.78,1.57),(.005,-.13,1.575),56,did.eyept(),2.4); nearvis=False
    elif s in('row','row2','row3'):
        k=ss(23.7,27.0,t); x=lerp(-.62,-1.05,k); shot((x,-.50,1.64),(lerp(.05,1.25,k),lerp(-.05,-.17,k),1.47),lerp(40,36,k),(lerp(0,1.1,ss(24.3,26,t)),-.12,1.55),lerp(2.4,6,k))
    elif s=='fd': shot((.30,-.98,1.56),(-.005,-.13,1.575),lerp(52,60,ss(0,.7,u)),did.eyept(),2.4); nearvis=False
    elif s=='fb': e=eyeH['baba']; shot((.86,-.90,e.z+.0),(1.25,-.12,e.z-.055),lerp(52,60,ss(0,.7,u)),baba.eyept(),2.4); nearvis=False
    elif s=='fs': e=eyeH['santa']; shot((2.72,-.98,e.z-.06),(2.5,-.10,e.z-.045),lerp(48,56,ss(0,.7,u)),san.eyept(),2.4); nearvis=False
    elif s=='baba': shot((1.62,-.98,1.36),(1.25,-.05,1.37),52,baba.eyept(),2.8); nearvis=False
    elif s=='tagya': shot((1.30,lerp(-.20,-.23,u),1.53),(1.245,yf,1.505),38,tag('ya'),5.6)
    elif s=='tags2': shot((lerp(.02,.06,u),-.24,1.52),(.016,yf,1.50),40,tag('g'),5.6)
    elif s=='sign': shot((.03,lerp(.40,.35,u/1.7),1.70),(.02,yf,1.715),44,(.02,yf,1.80),5.6)
    elif s=='end': shot((.30,-1.02,1.54),(0,-.05,1.595),58,did.eyept(),2.4); nearvis=False
    # знімаємо крізь ближню полицю: ховаємо її від камери, світло й відбиття лишаються
    for o in near+[heroPack,sign]+list(tagO.values()): o.visible_camera=nearvis or (o is heroPack and t>=19.85)
    if s=='sign': did.r.hide_render=False
    ppl=s not in('tag','tags2','tagya','sign')
    for h in ALL:
        for o in h.meshes: o.visible_camera=ppl
    key.location=(cam.location.x-.9,-.95,2.45) if s in('face','ecu','ecu2','end','fd','fb','fs','baba') else (-.9,-.95,2.45)
    bpy.context.view_layer.update(); return s
ARMR=[b.name for b in baba.P if b.name.endswith('.R') and any(b.name.startswith(q) for q in('upperarm','lowerarm','wrist','finger'))]
scene.pk=None; scene.miss=scene.flex=0; scene.off=Matrix()
# зачеплення пачки: запам'ятати її положення відносно кисті в мить хвату
scene(19.84); scene.off=(did.r.matrix_world@did.P['wrist.R'].matrix).inverted()@Matrix.Translation(PK)
def lids(fn,t,s):   # повіки змикаються «з очей» героя
    if s!='tag': return
    a=max([max(0,1-max(0,abs(t-c)-.045)/.12) for c in LID]+[0])
    if a<=0: return
    from PIL import Image,ImageDraw,ImageFilter
    im=Image.open(fn).convert('RGB'); w,h=im.size; m=Image.new('L',(w,h),255); d=ImageDraw.Draw(m); g=(1-a)*h*.62; o=w*.55; d.ellipse((-o,h/2-g,w+o,h/2+g),fill=0) if g>2 else None; m=m.filter(ImageFilter.GaussianBlur(w*.03)) if g>2 else m
    im.paste((10,5,4),(0,0),m); im.save(fn)
if __name__=='__main__':
    sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=smp; c.use_denoising=True; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=4; c.use_adaptive_sampling=True; c.adaptive_threshold=.05; c.caustics_reflective=False; c.caustics_refractive=True; c.sample_clamp_indirect=4
    sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=W,HH; v=sc.view_settings; v.view_transform='AgX'; v.look='AgX - Medium High Contrast'; v.exposure=float(os.environ.get('EXP',.3))
    ts=[float(x) for x in os.environ['TS'].split(',')] if 'TS' in os.environ else [f/24 for f in range(*map(int,os.environ['FR'].split(',')),int(os.environ.get('STEP',2)))]
    for t in ts:
        fn=out+'%04d.png'%round(t*24)
        if os.path.exists(fn): continue
        q=time.time(); s=scene(t); sc.render.filepath=fn; bpy.ops.render.render(write_still=True); lids(fn,t,s); print('RENDER',round(t,2),s,round(time.time()-q,1),'miss',round(scene.miss,3),'flex',round(scene.flex),flush=True)
