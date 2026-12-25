# «Блокпост», 23 с. S=… FR=a,b STEP=2 python blokpost.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
from mathutils import Matrix
import bmesh,flora; from flora import needle,branch,tree,inst
sc,M=start('cast8'); rnd=random.Random(14); DUR=23.
snow=mat('snow',(.62,.68,.80),.8); road=mat('road',(.055,.058,.066),.55); con=mat('con',(.42,.42,.41),.9); red=mat('red',(.58,.02,.02),.5); wh=mat('wh',(.80,.80,.78),.5); blk=mat('blk',(.02,.02,.025),.5); met=mat('met',(.55,.56,.58),.35,met=.85); bark=mat('bark',(.12,.07,.04),.9); flora.BK[0]=bark; wood=mat('wd',(.28,.16,.08),.7); gold=mat('gold',(.9,.55,.12),.25,met=.9)
for m_,s_,d_ in((snow,9,.05),(con,30,.006),(road,40,.006)):
    t=m_.node_tree; ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=s_; ns.inputs['Detail'].default_value=8; tc=t.nodes.new('ShaderNodeTexCoord'); bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=d_; t.links.new(tc.outputs['Object'],ns.inputs[0]); t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
def B(x0,x1,y0,y1,z0,z1,m,bv=0):
    o=obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
    if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
    return o
def bar(a,b,r,m,K=14): a,b=V(a),V(b); o=obj(lathe('bar',[(0,0),(r,0),(r,(b-a).length),(0,(b-a).length)],[m],K=K),a); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,0,1)).rotation_difference(b-a); return o
N=70; vs=[(-16+32*i/N,-10+34*j/N,.05*math.sin(i*1.7)*math.cos(j*1.3)-.03+(.0 if abs(-16+32*i/N)<2.6 else .10)) for j in range(N+1) for i in range(N+1)]; obj(mesh('gr',vs,[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i) for j in range(N) for i in range(N)],[snow],sm=True))
for x in(-1.0,1.0): B(x-.16,x+.16,-10,24,-.012,.022,road,.01)
# бетонні блоки, шлагбаум, прожектор
for x,y,r in((-1.75,1.9,.1),(-1.7,.55,-.06),(1.9,2.1,-.12),(1.95,.7,.08),(-1.55,3.4,.2),(1.5,3.7,-.1)):
    o=B(x-.62,x+.62,y-.22,y+.22,0,.62,con,.03); o.rotation_euler=(0,0,r); q=B(x-.60,x+.60,y-.21,y+.21,.61,.66,snow,.02); q.rotation_euler=(0,0,r)
for i in range(4): o=obj(quad('sp',.15,.34,red if i%2 else wh),(-1.7-.42+i*.28,.55-.235,.32),math.pi); o.rotation_euler=(0,.3,math.pi-.06)
B(1.30,1.50,1.30,1.50,0,1.12,con,.02)
for i in range(12): bar((1.40-i*.27,1.40,1.05),(1.40-(i+1)*.27,1.40,1.05),.032,red if i%2 else wh)
sg=obj(quad('kp',1.25,.3125,mat('kpm',im='kpp',r=.5,e=.25)),(-1.75,2.35,1.95),math.pi); [bar((x,2.38,0),(x,2.38,2.1),.022,met) for x in(-2.25,-1.25)]; stp=obj(lathe('stp',[(0,0),(.26,0),(.26,.012),(0,.012)],[wh],K=8),(2.15,1.6,1.75)); stp.rotation_euler=(math.pi/2,0,0); obj(quad('st2',.40,.40,mat('stm',im='stop',r=.4,e=.25)),(2.15,1.585,1.75),math.pi); bar((2.15,1.62,0),(2.15,1.62,1.8),.02,met)
bar((-2.7,3.2,0),(-2.7,3.2,4.2),.05,met); lam=B(-2.9,-2.5,3.05,3.25,4.1,4.25,mat('lamp',(1,.86,.62),.5,e=30))
# ліс
spr=needle('spr',(.022,.075,.045)); BR=[branch('brs%d'%i,spr,11,.055,.0040,i,1.,.016) for i in range(2)]; T=tree('TT',4.2,1.15,BR,.22,10,.5,2)
for i in range(26): x=rnd.choice((-1,1))*rnd.uniform(3.2,9); y=rnd.uniform(3,17); inst(T,(x,y,0),rnd.uniform(0,6),rnd.uniform(.8,1.35))
for i in range(8): inst(T,(-7+i*2.1,19+rnd.uniform(-1,1),0),rnd.uniform(0,6),1.5)
# сани з мішком позаду
SX,SY=.35,2.55
for q in(-1,1):
    P_=[V((SX+q*.38,SY-.95,.42+.25)),V((SX+q*.38,SY-1.08,.42)),V((SX+q*.38,SY-1.0,.16)),V((SX+q*.38,SY-.80,.06)),V((SX+q*.38,SY+.9,.06))]
    for a,b in zip(P_,P_[1:]): bar(a,b,.022,gold)
    for y in(-.5,.1,.6): bar((SX+q*.38,SY+y,.06),(SX+q*.34,SY+y,.40),.016,wood)
B(SX-.42,SX+.42,SY-.75,SY+.85,.38,.44,red,.02); B(SX-.42,SX-.38,SY-.75,SY+.85,.44,.72,red,.02); B(SX+.38,SX+.42,SY-.75,SY+.85,.44,.72,red,.02); B(SX-.42,SX+.42,SY+.81,SY+.86,.44,1.05,red,.02)
gm=[mat('g%d'%i,c,.4) for i,c in enumerate([(.06,.25,.55),(.65,.45,.05),(.08,.40,.14),(.50,.05,.30)])]
for i in range(9): w=rnd.uniform(.16,.28); x=SX+rnd.uniform(-.22,.22); y=SY+rnd.uniform(-.55,.6); z=.44+(.2 if i>5 else 0); o=B(x-w/2,x+w/2,y-w/2,y+w/2,z,z+w*.8,gm[i%4],.008); o.rotation_euler=(0,0,rnd.uniform(-.4,.4)); 
# мішок: відкритий (профіль змінюється)
sackm=mat('sack',(.40,.045,.035),.95); t=sackm.node_tree; ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=220; tc=t.nodes.new('ShaderNodeTexCoord'); bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.004; t.links.new(tc.outputs['Object'],ns.inputs[0]); t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
SK_K,SK_J=48,30; sack=obj(mesh('sack',[(0,0,0)]*(SK_K*(SK_J+1)),[(j*SK_K+i,j*SK_K+(i+1)%SK_K,(j+1)*SK_K+(i+1)%SK_K,(j+1)*SK_K+i) for j in range(SK_J) for i in range(SK_K)],[sackm],sm=True)); sack.modifiers.new('s','SOLIDIFY').thickness=.010; rope=obj(lathe('rope',[(.018,-.012),(.030,0),(.018,.012)],[gold],K=20))
def put_sack(p,h,cl,wob,t):   # h — висота, cl — стягнутість горловини 0..1
    co=[]
    for j in range(SK_J+1):
        v=j/SK_J; r=.36*(min(1,(v+.03)*6)**.45)*(1-.10*v)+.045*math.sin(v*math.pi)
        if v>.72: u=(v-.72)/.28; tgt=.045+.10*max(0,(u-.55)/.45) ; r=lerp(r*(1+.10*u),lerp(r,tgt,min(1,u*2.2)),cl)
        for i in range(SK_K):
            a=TAU*i/SK_K; f=1+(.045+.05*cl*v)*math.sin(a*7+v*3)*min(1,v*3+.2)+.03*math.sin(a*3+1)+wob*.05*math.sin(a*2+t*11+v*4); co+=[p[0]+r*f*math.cos(a),p[1]+r*f*math.sin(a)*.92,.02+v*h*(1+.02*math.sin(a*5))]
    sack.data.vertices.foreach_set('co',co); sack.data.update(); rope.location=(p[0],p[1],.02+.845*h); rope.scale=(1.9,1.8,1.5); rope.hide_render=cl<.95
# герої
myk=Human('mykola',(-.42,.05,0),10); elf=Human('elf',(.42,.25,0),-6); pol=Human('pol',(-.1,-1.2,0),180); ALL=[myk,elf,pol]
bd=[o for o in myk.meshes if 'beard' in o.name][0]     # борода біліша й довша
z_=[v.co.z for v in bd.data.vertices]; zt,zb=max(z_),min(z_)
for v in bd.data.vertices: k=max(0,(zt-v.co.z)/(zt-zb)-.35); v.co.z-=.095*k; v.co.y-=.030*k; v.co.x*=1+.18*k
if bd.data.shape_keys:
    for kb in bd.data.shape_keys.key_blocks:
        for i,d in enumerate(kb.data): k=max(0,(zt-d.co.z)/(zt-zb)-.35); d.co.z-=.095*k; d.co.y-=.030*k; d.co.x*=1+.18*k
hp_=[o for o in pol.meshes if 'cloche' in o.name][0]; bm_=bmesh.new(); bm_.from_mesh(hp_.data); zm=max(v.co.z for v in bm_.verts); bmesh.ops.delete(bm_,geom=[v for v in bm_.verts if v.co.z<zm-.128],context='VERTS'); bm_.to_mesh(hp_.data); bm_.free(); hp_.data.materials.clear(); hp_.data.materials.append(knit('kpol',(.022,.026,.045),(.014,.017,.030)))
eh=[o for o in elf.meshes if 'xmas' in o.name][0]; m=eh.data.materials[0].copy(); eh.data.materials[0]=m
for q in list(m.node_tree.nodes):
    if q.bl_idname=='ShaderNodeBsdfPrincipled':
        l=q.inputs['Base Color'].links
        if l: hs=m.node_tree.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Hue'].default_value=.86; hs.inputs['Value'].default_value=.6; so=l[0].from_socket; m.node_tree.links.new(so,hs.inputs['Color']); m.node_tree.links.new(hs.outputs[0],q.inputs['Base Color'])
for h in ALL:
    h.legs(6); h.hang(.13)
    for q in 'LR': h.curl(q,{2:(5,8,6),3:(7,10,7),4:(9,12,8),5:(10,12,8)}); h.thumb(q,1,.92,.22,.30)
    h.keep(); h.auto=True
# вуха ельфа
ear=[]; sk_=[m for m in elf.body.data.materials][0]
for q in(-1,1):
    vs=[];fs=[];Kk=10
    for j in range(8):
        u=j/7; w=.024*(1-u)**.8+.001; c=V((q*(.0+.034*u),.012*u,.030*u*u+.022*u))
        for i in range(Kk): a=TAU*i/Kk; vs.append((c.x+q*.004*math.sin(a),c.y+w*.45*math.cos(a)*1.4,c.z+w*math.sin(a)))
    fs=[(j*Kk+i,j*Kk+(i+1)%Kk,(j+1)*Kk+(i+1)%Kk,(j+1)*Kk+i) for j in range(7) for i in range(Kk)]; o=obj(mesh('ear',vs,fs,[mat('earm',(.72,.42,.32),.5)],sm=True)); ear.append((o,elf.P['head'].bone.matrix_local.inverted()@Matrix.Translation(V((q*.070,(elf.P['eye.L'].tail.y)+.105,elf.P['eye.L'].tail.z-.030)))))
# напис на спині/грудях поліцейського й світловідбивні смуги
place=lambda h,x,y,yaw,z=0:(setattr(h.r,'location',(x,y,z)),setattr(h.r,'rotation_euler',(0,0,math.radians(yaw))),bpy.context.view_layer.update())
place(pol,0,0,0); pol.reset(); pol.up(); CAP=capsign(pol,hp_); jv=bvh([o for o in pol.meshes if 'suit05' in o.name]); PD=[]
for d,z,w,h,im,n in((V((0,1,0)),1.30,.17,.050,'polis','pb1'),(V((0,-1,0)),1.33,.30,.087,'polis','pb2')): o=decal(jv,V((.105 if d.y>0 else 0,-d.y*.6,z)),d,V((0,0,1)),w,h,im,n,.004); PD.append(o)
sm_=mat('refl',(.80,.82,.84),.25,e=.12)
for z in(1.02,1.12):
    vs=[];K_=60
    for i in range(K_):
        a=TAU*i/K_; dd=V((math.sin(a),-math.cos(a),0))
        for j in(0,1): p=V((0,.02,z+.028*j)); h=jv.ray_cast(p+dd*.6,-dd,.6); vs.append((h[0]+dd*.005) if h[0] and abs(h[0].x)<.235 else p+dd*.17)
    o=obj(mesh('smu',vs,[(2*i,2*((i+1)%K_),2*((i+1)%K_)+1,2*i+1) for i in range(K_)],[sm_],sm=True)); PD.append(o)
sp3=pol.P['spine02']; SPI=(pol.r.matrix_world@sp3.matrix).inverted(); PDL=[SPI@o.matrix_world for o in PD]
# ліхтарик, посвідчення, мандаринка
torch=obj(lathe('tor',[(0,0),(.015,0),(.016,.10),(.024,.125),(.026,.150),(.022,.150),(0,.146)],[blk,mat('tl',(1,.95,.82),.3,e=18)],lambda j,i:1 if j>4 else 0,K=24)); spl=bpy.data.lights.new('sp','SPOT'); spl.spot_size=math.radians(34); spl.spot_blend=.5; spl.color=(1,.94,.82); spl.shadow_soft_size=.02; SPO=obj(spl); 
pas=obj(box('pas',.125,.0016,.079,wh)); pf=obj(quad('pf',.123,.0775,mat('pfm',im='pos',r=.35,e=.12)),(0,.0012,.0395)); pf.parent=pas
mand=obj(lathe('mnd',[(0,-.028),(.022,-.02),(.032,0),(.022,.020),(0,.026)],[mat('mn',(.95,.40,.03),.5)],K=24)); lf_=obj(mesh('ml',[(0,0,.024),(.012,.004,.036),(.034,0,.034),(.014,-.010,.030)],[(0,1,2,3)],[mat('mll',(.05,.28,.05),.5)])); lf_.parent=mand
# сніг, світло
fm=obj(lathe('fk',[(0,-.004),(.0035,-.002),(.0035,.002),(0,.004)],[mat('fkm',(.9,.93,1),.8,e=.35)],K=6)); fm.location=(0,0,-5); FL=[]
for i in range(260): o=bpy.data.objects.new('fk',fm.data); sc.collection.objects.link(o); FL.append((o,rnd.uniform(-1.6,1.6),rnd.uniform(.6,5.5),rnd.uniform(0,3.2),rnd.uniform(.4,.75),rnd.uniform(0,6),rnd.uniform(.7,1.6)))
Z.BG[0].default_value=(.05,.075,.16,1); Z.BG[1].default_value=.55
area((-2.7,2.6,4.1),(0,.2,.8),.7,.5,300,(1,.80,.52)); area((2.2,-3.0,3.2),(0,0,1.2),1.4,1.2,85,(.62,.74,1)); area((-2.0,-2.6,2.2),(0,0,1.3),1.0,.8,42,(1,.86,.68)); area((1.5,4.5,2.6),(.2,.2,1.3),.8,.8,60,(.55,.70,1))
Ri=lambda h,v:h.r.matrix_world.to_3x3().inverted()@V(v)
mid=lambda h:h.W((h.P['eye.L'].head+h.P['eye.R'].head)/2)
SHOTS=[(0,'wide'),(2.5,'beard'),(4.5,'pas'),(6.0,'calc'),(7.7,'sal'),(9.6,'pe'),(11.0,'elf'),(12.9,'myk'),(14.2,'sack'),(18.0,'pol2'),(19.4,'end')]
SKP=(.80,.92)
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0; ins=ss(14.5,17.4,t) if t<18 else 1
    place(myk,-.40,.10,8); place(pol,-.22,-.98 if s!='beard' else -.70,172)
    # ельф: задкує до мішка, залазить і тоне в ньому
    st1=ss(14.62,14.98,t); hop=max(0,1-((t-14.80)/.33)**2) if 14.47<t<15.13 else 0; dwn=ss(15.7,17.2,t); ez=1.12*hop**.6-1.52*dwn if t>=14.2 else 0
    if t>=18: ez=-1.60
    place(elf,lerp(.42,SKP[0],st1) if t>=14.2 else .42,lerp(.18,SKP[1],st1) if t>=14.2 else .18,-8,ez); elf.r.scale=(1-.30*dwn,1-.25*dwn,1) if t>=14.2 else (1,1,1); bpy.context.view_layer.update()
    for h in ALL: h.reset()
    br=math.sin(t*1.7); myk.rot('spine03','X',2+.4*br); elf.rot('spine03','X',2+.4*math.sin(t*2.2)); pol.rot('spine03','X',2+.35*math.sin(t*1.5+1))
    ME,EE,PE=mid(myk),mid(elf),mid(pol); F=dict(brow=.4,press=.1); E=dict(brow=.3,press=.1); P=dict(press=.35,frown=.2,browD=.15); ml,el,pl=PE,PE,ME; mh=eh_=ph=.5
    bm=max(pulse(t,1.0,.1),pulse(t,8.4,.1),pulse(t,13.4,.1),pulse(t,19.9,.1),pulse(t,21.5,.2)); be=max(pulse(t,1.5,.1),pulse(t,11.5,.1),pulse(t,12.45,.1),pulse(t,14.5,.1)); bp=max(pulse(t,1.9,.1),pulse(t,6.4,.1),pulse(t,10.1,.1),pulse(t,18.6,.1))
    for o in(torch,SPO,pas,pf,mand,lf_): o.hide_render=True
    # ліхтарик у лівій руці поліцейського — весь час
    tg=ME+V((0,0,-.25)) if t<9.9 else ME.lerp(EE,ss(9.9,10.5,t)) if t<14.2 else EE+V((0,0,-.05)) if t<18 else V((SKP[0],SKP[1],.75))
    if s!='sal' or True:
        hp=pol.r.location+V((.30,.27,1.12)); hp=V((-.50,-.70,1.14)) if s!='beard' else V((-.52,-.44,1.14)); d=(tg-hp).normalized(); grip(pol,'L',hp,Ri(pol,(-.75,.62,.0)),Ri(pol,d),.015,(.6,.3,-.8),50); torch.hide_render=SPO.hide_render=False; torch.location=hp-d*.045; torch.rotation_mode='QUATERNION'; torch.rotation_quaternion=V((0,0,1)).rotation_difference(d); SPO.location=hp+d*.112; SPO.rotation_mode='QUATERNION'; SPO.rotation_quaternion=V((0,0,-1)).rotation_difference(d); spl.energy=22
    pull=0
    if s=='wide':
        a=ss(.2,.7,t)*(1-ss(1.7,2.2,t)); w=pol.rest_r.lerp(V((-.42,-.55,1.36)),a) if a>0 else pol.rest_r
        if a>0: pol.arm('R',w,(-.7,.3,-.6)); pol.hand('R',V((0,-.3,-1)).lerp(V((0,-.10,1)),a),V((.2,-1,.2)).lerp(V((1,0,0)),a),52); Z.miss=max(Z.miss,pol.miss)
        ml=PE; el=PE; F.update(smile=.6,cheek=.3); E.update(smile=.3); pl=ME
    if s=='beard':
        g=ss(2.6,2.95,t); pull=ss(3.0,3.25,t)*(1-ss(3.62,3.68,t))+.0; pull+=.22*math.exp(-(t-3.68)*7)*math.cos((t-3.68)*38)*(t>3.68); rel=ss(3.70,4.1,t); by=ME+V((.01,-.115-.05*max(0,min(1,pull))*(t<3.66),-.235-.09*max(0,min(1,pull))*(t<3.66)))
        w=pol.rest_r.lerp(by+V((.068,-.040,.016)),g*(1-rel)); pol.arm('R',w,(-.7,.3,-.7)); pol.hand('R',V((0,-.3,-1)).lerp(V((-.25,-1,.05)),g*(1-rel)),V((.2,-1,.2)).lerp(V((.15,.1,1)),g*(1-rel)),50); c_=g*(1-ss(3.62,3.70,t)); pol.curl('R',{2:(34*c_,46*c_,26*c_),3:(38*c_,48*c_,28*c_),4:(42*c_,50*c_,28*c_),5:(46*c_,50*c_,28*c_)}); pol.thumb('R',c_,.7,.65,0); Z.miss=max(Z.miss,pol.miss); pl=ME+V((0,0,-.12))
        hurt=ss(3.0,3.2,t)*(1-ss(3.9,4.2,t)); F.update(brow=1.2*hurt+.4,squint=.8*hurt,jaw=.22*hurt,stretch=.5*hurt,wide=.0); myk.rot('head','X',8*max(0,pull)*(t<3.66)); bm=max(bm,.35*hurt); E.update(wide=.8*hurt,brow=.9,jaw=.06); el=ME; P.update(brow=.8*ss(3.7,3.9,t),browD=.0,wide=.6*ss(3.7,3.9,t)); mh=.35
    if s in('pas','calc'):
        hp2=V((-.20,-.60,1.30)); up2=grip(pol,'R',hp2+V((-.050,0,-.010)),Ri(pol,(.42,.88,.15)),Ri(pol,(-.35,-.05,1)),.006,(.6,.3,-.8),50) if False else None
        c=V((-.17,-.62,1.27)); pol.arm('R',c+V((-.05,-.10,-.10)),(-.6,.3,-.8)); pinch(pol,"R",c+V((.060,0,.0)),(.04,-.75,.66),F=(-.75,.50,.42),fs=(2,3),pole=(.6,.35,-.75),lim=50,fk=.004,nk=.027,once=True); pas.hide_render=pf.hide_render=False; pas.location=c+V((0,-.026,-.030)); pas.rotation_euler=(.72,0,math.pi-.05)
        pl=c if s=='pas' or t<6.4 else c.lerp(V((-.9,.6,2.4)),ss(6.4,6.65,t)*(1-ss(7.0,7.15,t))); ph=.45; P.update(brow=.3+.9*ss(7.1,7.3,t),wide=1.1*ss(7.1,7.3,t),browD=.4*(t<7.0),jaw=.10+.18*ss(7.1,7.3,t) if t>6 else .02,press=.0,puckerX=0); P.pop('puckerX')
        for q,g in(('R',-1),): pass
        F.update(smile=.35); ml=PE
    if s=='sal':
        a=ss(7.8,8.02,t)*(1-ss(9.2,9.5,t)); tmp=PE+V((-.0,0,0)); te=pol.W(pol.P['head'].head)+Ri(pol,(0,0,0))*0; f__=V((.80,-.10,.59)).normalized(); n__=V((.25,-.62,-.74)); u__=f__.cross(n__).normalized(); ht=PE+pol.r.matrix_world.to_3x3()@V((-.082,-.005,.032)); w=ht+pol.r.matrix_world.to_3x3()@(f__*-.18); q0={x.name:x.matrix_basis.copy() for x in pol.P}
        for _ in range(4):
            for x in pol.P: x.matrix_basis=q0[x.name]
            pol.up(); pol.arm('R',pol.rest_r.lerp(w,a),(-1,.25,.10)); pol.hand('R',V((0,-.3,-1)).lerp(f__,a),V((.2,-1,.2)).lerp(u__,a),55)
            if a<1: break
            e_=ht-pol.W(pol.P['finger3-3.R'].tail); w+=e_
            if e_.length<.002: break
        Z.miss=max(Z.miss,pol.miss); pol.rot('spine03','X',-4*a); P.update(brow=.5,browD=0,press=.6,frown=0,wide=.3); F.update(smile=.95*a,cheek=.6*a,brow=.8); E.update(smile=.8*a,cheek=.4*a); el=PE
    if s in('pe','elf','myk'): 
        q=ss(9.9,10.5,t); pl=ME.lerp(EE,q); ph=.62; P.update(browD=.5*q,squint=.45*q,press=.5,frown=.35*q); a=ss(11.1,11.3,t); E.update(smile=.9*a,stretch=.8*a,jaw=.05*a,brow=1.2*a,wide=.9*a,press=0); el=PE.lerp(ME,ss(12.1,12.3,t)*(1-ss(12.6,12.75,t))); eh_=.4
        if s=='myk': b=ss(13.0,13.25,t); c=ss(13.65,13.9,t); ml=PE.lerp(EE,b).lerp(V((-1.6,-1.2,2.5)),c); F.update(brow=.7,pucker=1.0*c,funnel=.5*c,smile=0,press=0); mh=.55
    if s in('sack',):
        el=PE; E.update(smile=.7*(1-dwn),stretch=.7,brow=1.2,wide=.8,press=0); ml=EE.lerp(V((-1.6,-1.2,2.4)),ss(15.4,15.8,t)); F.update(brow=.8,pucker=.9*ss(15.6,15.9,t),funnel=.4*ss(15.6,15.9,t)); pl=EE if t<16.8 else V((SKP[0],SKP[1],1.0)); ph=.6
        elf_tuck=hop; [(elf.rot('upperleg01.'+q,'X',-70*hop),elf.rot('lowerleg01.'+q,'X',95*hop)) for q in 'LR']; a_=ss(15.15,15.4,t)*(1-ss(15.55,15.75,t))
        for q,g in(('R',-1),('L',1)): r_=V((SKP[0]-g*.0+g*-.0,0,0)); w=V((SKP[0]+g*.30,SKP[1]-.12,1.02)); elf.arm(q,elf.W(elf.P['wrist.'+q].head).lerp(w,a_*(1-dwn*.6)),(g*.8,.3,-.2)); Z.miss=0
    if s in('pol2','end'):
        pl=V((SKP[0],SKP[1],1.0)); ph=.6; P.update(browD=.5,squint=.35,frown=.4); ml=V((-1.6,-1.2,2.4)); F.update(brow=.8,pucker=.9,funnel=.4)
        if s=='end': b=ss(20.4,20.7,t); hq=ss(21.4,21.8,t); P.update(brow=1.1*b,browO=.5*b,browD=.5*(1-b),squint=0,wide=.7*b,frown=.4*(1-b),smile=.7*hq,cheek=.4*hq); ml=V((SKP[0],SKP[1],1.1)).lerp(V((-1.6,-1.2,2.4)),1-ss(20.5,20.8,t)); F.update(pucker=.9*(1-b),funnel=.4*(1-b),smile=.8*hq)
    # мішок
    if t<14.2: put_sack(SKP,1.02,0,0,t)
    elif s=='sack': cl=ss(17.25,17.6,t); put_sack(SKP,lerp(1.02,1.10,cl),cl,.4*ss(15.6,15.9,t)*(1-ss(17.6,17.9,t)),t)
    else: put_sack(SKP,1.10,1-.5*(ss(20.3,20.5,t) if s=='end' else 0),(.9*(math.sin(t*2.6)>.2) if t<20.2 else .3),t)
    if s=='end' and t>20.3:      # рука з мандаринкою з мішка
        a=ss(20.4,20.85,t); elf.r.scale=(.80,.80,1); place(elf,SKP[0]+.08,SKP[1]+.02,-8,-.60); elf.reset(); elf.arm('L',elf.W(V((.02,-.16,1.05))),(.3,.6,-1)); c=V((SKP[0]-.03,SKP[1]-.06,lerp(.95,1.40,a))); elf.arm('R',c+V((-.02,.05,-.09)),(.3,.6,-1)); elf.hand('R',Ri(elf,(-.05,-.25,1)),Ri(elf,(-1,0,0)),50); elf.curl('R',{2:(14,24,14),3:(16,26,14),4:(18,28,16),5:(20,28,16)}); elf.thumb('R',1,.62,.55,.45); mand.scale=(1.25,)*3; f_,u_,N_=elf.frame('R'); a0=(elf.P['finger3-1.R'].head+elf.P['finger4-1.R'].head)/2+f_*.026+N_*.040; mand.location=elf.W(a0); mand.hide_render=lf_.hide_render=False
    for h,l_,hh_,Fc,bk in((myk,ml,mh,F,bm),(elf,el,eh_,E,be),(pol,pl,ph,P,bp)): h.look(l_,hh_); Fc['blink']=min(1,bk); h.face(**Fc)
    # борода тягнеться
    bpy.context.view_layer.update(); bs=1+.55*max(-.3,pull); BDM(bs)
    for (o,L_) in ear: o.matrix_world=elf.r.matrix_world@elf.P['head'].matrix@L_
    CAP()
    for o,L_ in zip(PD,PDL): o.matrix_world=pol.r.matrix_world@sp3.matrix@L_
    hid=(s in('pol2',) or s=='end')
    for o in elf.meshes: o.hide_render=hid and not(s=='end' and t>20.3 and ('body' in o.name or 'suit05' in o.name)) or t>17.4 and not hid
    for o,_ in ear: o.hide_render=t>17.2
    # камери
    if s=='wide': shot((lerp(1.55,1.45,k),lerp(-3.05,-2.95,k),1.58),(-.02,.1,1.10),29,(0,0,1.4),4.5)
    elif s=='beard': shot((.55,-.86,1.56),(-.38,-.16,1.50),38,ME,3.2)
    elif s=='pas': shot((-.14,-.77,1.58),(-.155,-.60,1.262),30,(-.17,-.62,1.27),7)
    elif s=='calc': shot((.05,-.02,1.62),PE+V((0,.03,-.10)),lerp(44,48,k),pol.eyept(),2.6)
    elif s=='sal': shot((-1.00,.62,1.66),(-.18,-.95,1.42),36,pol.eyept(),4)
    elif s in('pe','pol2'): shot((.02,.06,1.60),PE+V((0,.03,-.05)),lerp(48,53,k),pol.eyept(),2.4)
    elif s=='elf': shot((.16,-.72,1.52),EE+V((0,-.02,-.05)),lerp(45,51,k),elf.eyept(),2.4)
    elif s=='myk': shot((-.12,-.86,1.62),ME+V((0,-.02,-.06)),lerp(45,48,k),myk.eyept(),2.4)
    elif s=='sack': shot((.62,-2.35,1.48),(.52,.4,1.02),31,(.5,.7,1.2),4)
    elif 20.3<=t<21.7: shot((lerp(.62,.64,ss(20.3,21.7,t)),-.62,1.50),(SKP[0]-.03,SKP[1]-.04,1.30),50,(SKP[0],SKP[1]-.06,1.4),4)
    else: shot((lerp(1.25,1.18,k),lerp(-3.05,-2.90,k),1.60),(.20,.30,1.12),29,(.6,.8,1.3),4.5)
    cl_=Z.cam.location; cm=Matrix.LocRotScale(None,Z.cam.rotation_euler,None).to_3x3(); fw=cm@V((0,0,-1)); fw.z=0; fw.normalize(); rt=fw.cross(V((0,0,1)))
    for o,x,d,z,sp_,p_,sz in FL: zz=((z-t*sp_)%3.2)-.1; o.location=V((cl_.x,cl_.y,0))+rt*(x*d*.5+.05*math.sin(t*1.3+p_))+fw*(d*.9+.1)+V((0,0,zz)); o.scale=(sz,)*3
# розтягування бороди: окремий ключ форми
if not bd.data.shape_keys: bd.shape_key_add(name='Basis')
_k=bd.shape_key_add(name='pull',from_mix=False)
for i,v in enumerate(bd.data.vertices): q=max(0,(zt-v.co.z)/(zt-zb)-.52)*1.45; _k.data[i].co=v.co+V((-v.co.x*.35*min(1,q),-.055*q,-.10*q))
_k.slider_min=-1; _k.slider_max=2
def BDM(s_): _k.value=(s_-1)/.55
place(pol,-.22,-.98,172); pol.reset(); pol.rest_r=pol.W(pol.P['wrist.R'].head)
if __name__=='__main__': run(scene,SHOTS,DUR)
