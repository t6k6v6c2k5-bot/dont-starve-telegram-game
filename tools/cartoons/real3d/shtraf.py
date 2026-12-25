# «Штраф», 22.5 с. S=… FR=a,b STEP=2 python shtraf.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
from mathutils import Matrix
import bmesh,car
sc,M=start('cast9'); rnd=random.Random(9); DUR=22.5
snow=mat('snow',(.60,.66,.78),.85); road=mat('road',(.05,.052,.058),.42); con=mat('con',(.36,.36,.36),.9); blk=mat('blk',(.02,.02,.025),.5); met=mat('met',(.40,.42,.44),.4,met=.8); wh=mat('wh',(.8,.8,.78),.5); wall=mat('wall',(.20,.18,.17),.9); wall2=mat('wall2',(.16,.17,.19),.9); dkw=mat('dkw',(.02,.025,.035),.12); ltw=[mat('ltw%d'%i,c,.5,e=e) for i,(c,e) in enumerate((((1,.72,.38),1.5),((1,.80,.52),1.1),((.62,.80,1),.8)))]
for m_,s_,d_ in((snow,9,.05),(road,40,.006)):
    t=m_.node_tree; ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=s_; ns.inputs['Detail'].default_value=8; tc=t.nodes.new('ShaderNodeTexCoord'); bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=d_; t.links.new(tc.outputs['Object'],ns.inputs[0]); t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
def B(x0,x1,y0,y1,z0,z1,m,bv=0):
    o=obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
    if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
    return o
def bar(a,b,r,m,K=14): a,b=V(a),V(b); o=obj(lathe('bar',[(0,0),(r,0),(r,(b-a).length),(0,(b-a).length)],[m],K=K),a); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,0,1)).rotation_difference(b-a); return o
def tube(P,r,m,K=12):
    for a,b in zip(P,P[1:]): bar(a,b,r,m,K)
# дорога, узбіччя, тротуар
B(-3.2,3.2,-9,60,-.10,0,road)
for q in(-1,1):
    B(min(q*3.2,q*3.4),max(q*3.2,q*3.4),-9,60,-.10,.14,con,.02); B(min(q*3.4,q*7),max(q*3.4,q*7),-9,60,-.10,.13,snow)
    n=60; vs=[]; 
    for j in range(n+1):
        y=-6+j*1.0; h=.30+.12*math.sin(j*1.7)+.08*math.sin(j*4.1)
        for i in range(9): u=i/8; vs.append((q*(2.75+1.15*u),y,.0+h*math.sin(math.pi*u)**.8*(1+.18*math.sin(i*2.3+j))))
    obj(mesh('bank',vs,[(j*9+i,j*9+i+1,(j+1)*9+i+1,(j+1)*9+i)[::q] for j in range(n) for i in range(8)],[snow],sm=True))
for i in range(12): B(1.64,1.76,-4+i*4.2,-2+i*4.2,.0,.004,wh)
# будинки: де-не-де світиться вікно
for q,x0,m_ in((-1,7.0,wall),(1,7.2,wall2)):
    for k in range(3):
        y0=3+k*13; H_=[14.5,17.4,14.5][k]; B(min(q*x0,q*(x0+9)),max(q*x0,q*(x0+9)),y0,y0+11.5,0,H_,m_)
        for fl in range(int(H_/2.9)):
            for c in range(5):
                y=y0+1.2+c*2.2; z=1.2+fl*2.9; m=rnd.choice(ltw) if rnd.random()<.22 else dkw; x=q*(x0-.012); obj(mesh('win',[(x,y-.55*q*-1,z),(x,y+.55*q*-1,z),(x,y+.55*q*-1,z+1.35),(x,y-.55*q*-1,z+1.35)],[(0,1,2,3)],[m])); B(min(x-.03*q,x),max(x-.03*q,x),y-.02,y+.02,z,z+1.35,con)
        for c in range(6): o=obj(quad('ew',1.1,1.35,rnd.choice(ltw) if rnd.random()<.2 else dkw),(q*(x0+1.2+c*1.7),y0-.012,1.2+2.9*rnd.randrange(4)),math.pi)
# ліхтарі: стоять рядком і не світять
lof=mat('lof',(.30,.31,.33),.25); lon=mat('lon',(1,.80,.48),.4,e=0); LP=[]
for q in(-1,1):
    for k in range(6):
        y=2.6+k*7.5+(0 if q<0 else 3.2); x=q*3.75; bar((x,y,0),(x,y,5.6),.055,met); bar((x,y,0),(x,y,.7),.085,met); tube([(x,y,5.6),(x-q*.25,y,6.0),(x-q*.9,y,6.18),(x-q*1.35,y,6.15)],.034,met); hd=B(min(x-q*1.95,x-q*1.3),max(x-q*1.95,x-q*1.3),y-.13,y+.13,6.10,6.22,met,.03); gl=B(min(x-q*1.90,x-q*1.40),max(x-q*1.90,x-q*1.40),y-.10,y+.10,6.075,6.105,lon if (q<0 and k==0) else lof,.01); LP.append(V((x-q*1.65,y,6.05)))
        B(x-.10,x+.10,y-.10,y+.10,5.6,5.66,snow,.02); B(min(x-q*1.95,x-q*1.3),max(x-q*1.95,x-q*1.3),y-.12,y+.12,6.215,6.25,snow,.012)
LL=bpy.data.lights.new('ll','SPOT'); LL.spot_size=math.radians(110); LL.spot_blend=.6; LL.color=(1,.78,.46); LL.shadow_soft_size=.12; LO=obj(LL,LP[0]); 
# авто
CR,CO,CH=car.build((.42,.05,.045)); CY=.55
HL=bpy.data.lights.new('hl','SPOT'); HL.spot_size=math.radians(56); HL.spot_blend=.55; HL.color=(1,.90,.70); HL.shadow_soft_size=.05; HLO=obj(HL); HLO.parent=CR; HLO.location=(-.515,-.09,.65); HLO.rotation_euler=(math.radians(86),0,math.radians(180)); HLO.rotation_euler=V((0.0,-1,-.02)).to_track_quat('-Z','Y').to_euler()
sno_=[B(-.50,.50,1.85,3.05,1.375,1.425,snow,.02)]
for o in sno_: o.parent=CR
# герої
pol=Human('serg',(-1.25,-.55,0),120); vod=Human('vod',(1.42,1.55,0),-20); ALL=[pol,vod]
hp_=[o for o in pol.meshes if 'cloche' in o.name][0]; bm_=bmesh.new(); bm_.from_mesh(hp_.data); zm=max(v.co.z for v in bm_.verts); bmesh.ops.delete(bm_,geom=[v for v in bm_.verts if v.co.z<zm-.128],context='VERTS'); bm_.to_mesh(hp_.data); bm_.free(); hp_.data.materials.clear(); hp_.data.materials.append(knit('kpol',(.022,.026,.045),(.014,.017,.030)))
for h in ALL:
    h.legs(6); h.hang(.13)
    for q in 'LR': h.curl(q,{2:(5,8,6),3:(7,10,7),4:(9,12,8),5:(10,12,8)}); h.thumb(q,1,.92,.22,.30)
    h.keep(); h.auto=True
place=lambda h,x,y,yaw,z=0:(setattr(h.r,'location',(x,y,z)),setattr(h.r,'rotation_euler',(0,0,math.radians(yaw))),bpy.context.view_layer.update())
place(pol,0,0,0); pol.reset(); pol.up(); CAP=capsign(pol,hp_); jv=bvh([o for o in pol.meshes if 'suit05' in o.name]); PD=[]
for d,z,w,h,im,n in((V((0,1,0)),1.24,.15,.044,'polis','pb1'),(V((0,-1,0)),1.27,.30,.087,'polis','pb2')): PD.append(decal(jv,V((.105 if d.y>0 else 0,-d.y*.6,z)),d,V((0,0,1)),w,h,im,n,.004))
sm_=mat('refl',(.80,.82,.84),.25,e=.10)
for z in(.98,1.08):
    vs=[];K_=60
    for i in range(K_):
        a=TAU*i/K_; dd=V((math.sin(a),-math.cos(a),0))
        for j in(0,1): p=V((0,.02,z+.028*j)); h=jv.ray_cast(p+dd*.6,-dd,.6); vs.append((h[0]+dd*.005) if h[0] and abs(h[0].x)<.255 else p+dd*.18)
    PD.append(obj(mesh('smu',vs,[(2*i,2*((i+1)%K_),2*((i+1)%K_)+1,2*i+1) for i in range(K_)],[sm_],sm=True)))
sp3=pol.P['spine02']; SPI=(pol.r.matrix_world@sp3.matrix).inverted(); PDL=[SPI@o.matrix_world for o in PD]
# жезл зі світлом, блокнот, ручка
gm=mat('bt',(1,.035,.01),.4,e=0); bat=obj(lathe('bat',[(0,-.07),(.014,-.07),(.015,.07),(.019,.075),(.019,.34),(.015,.355),(0,.36)],[blk,gm],lambda j,i:0 if j<3 else 1,K=28)); BL=bpy.data.lights.new('bl','POINT'); BL.color=(1,.16,.06); BL.shadow_soft_size=.06; BLO=obj(BL)
pad=obj(box('pad',.105,.012,.150,mat('padb',(.05,.07,.16),.6))); pg=[obj(quad('pg%d'%i,.100,.1375,mat('pgm%d'%i,im='sht%d'%i,r=.7,e=0)),(0,.0068,.075)) for i in(1,2)]; pge=obj(quad('pge',.100,.1375,mat('pgem',(.93,.91,.84),.8)),(0,.0066,.075))
for o in pg+[pge]: o.parent=pad
pen=obj(lathe('pen',[(0,0),(.0012,.004),(.0040,.018),(.0044,.12),(.0036,.138),(0,.139)],[mat('penm',(.03,.10,.45),.3)],K=16))
# сніг, світло ночі
fm=obj(lathe('fk',[(0,-.004),(.0035,-.002),(.0035,.002),(0,.004)],[mat('fkm',(.9,.93,1),.8,e=.05)],K=6)); fm.location=(0,0,-5); FL=[]
for i in range(300): o=bpy.data.objects.new('fk',fm.data); sc.collection.objects.link(o); FL.append((o,rnd.uniform(-1.6,1.6),rnd.uniform(.6,6),rnd.uniform(0,3.2),rnd.uniform(.35,.65),rnd.uniform(0,6),rnd.uniform(.7,1.6)))
Z.BG[0].default_value=(.035,.055,.13,1); MOON=area((-6,-7,9),(0,1,.8),4,4,520,(.50,.64,1)); RIM=area((4,9,5),(0,0,1.2),2,2,260,(.45,.60,1)); FILL=area((.4,-3.4,1.7),(0,0,1.3),1.4,1.2,16,(.62,.72,1))
def setm(m,e): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=e
for m,c in((CH[-1],(1,.92,.74)),(CH[1],(1,.92,.74))): m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=c+(1,)
def squat(h,a):      # присісти: таз над стопами, коліна вперед
    if a<.5: return
    th=(h.P['lowerleg01.L'].head-h.P['upperleg01.L'].head).length; sh_=(h.P['foot.L'].head-h.P['lowerleg01.L'].head).length; z0=h.P['foot.L'].head.z
    for q in 'LR': h.rot('upperleg01.'+q,'X',-a); h.rot('lowerleg01.'+q,'X',2*a); h.rot('foot.'+q,'X',-a)
    h.r.location.z=z0-h.P['foot.L'].head.z; h.up()
Ri=lambda h,v:h.r.matrix_world.to_3x3().inverted()@V(v)
mid=lambda h:h.W((h.P['eye.L'].head+h.P['eye.R'].head)/2)
def hold(o,c,ax,off=0): o.location=V(c)-V(ax).normalized()*off; o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,0,1)).rotation_difference(V(ax).normalized())
SHOTS=[(0,'wide'),(2.6,'tap'),(4.5,'drv'),(6.2,'lamps'),(8.0,'cop'),(9.6,'dark'),(11.3,'lean'),(14.2,'t1'),(16.0,'drv2'),(18.2,'off'),(19.8,'t2'),(21.2,'fin')]
HP=V((-.515,CY-.04,.65))
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0
    CR.location=(0,CY+(9.5*(1-ss(-1.2,1.75,t)) if t<1.75 else 0),0); on=t<17.62; lamp=0
    if s=='lamps': lamp=(.9*(math.sin(t*47)>.1)*(6.95<t<7.12)+1.0*(7.12<=t<7.40)+(.7*(math.sin(t*60)>0))*(7.40<=t<7.50))
    setm(lon,9*lamp); LL.energy=520*lamp; setm(CH[-1],16 if on else 0); HL.energy=(260 if s not in('t1',) else 60) if on else 0; setm(CH[1],0)
    red=1 if (t<4.5 or t>=18.95) else 0
    # місця
    P0=dict(wide=(-1.35,-.35,128),tap=(1.00,-.12,212),drv=(-.35,-.75,150),lamps=(-.35,-.75,150),cop=(-.35,-.75,150),dark=(-.35,-.75,150)); p=P0.get(s,(-.98,.00,98)); place(pol,*p); place(vod,1.68 if s=='tap' else 1.40 if s=='drv' else 1.30,1.75,-32 if s not in('drv2','off','t2','fin') else -20)
    for h in ALL: h.rest_r=h.W(h.lr)
    for h in ALL: h.reset(); h.rot('spine03','X',1.5+.35*math.sin(t*1.6+(h is vod)))
    PE,VE=mid(pol),mid(vod); F=dict(press=.35,frown=.2,browD=.2); G=dict(brow=.4,press=.1); pl,vl=VE,PE; ph=vh=.5
    bp=max(pulse(t,x,.1) for x in(1.1,3.4,8.7,10.3,12.4,15.1,20.6)); bv=max(pulse(t,x,.1) for x in(1.6,5.0,12.0,16.7,18.0,21.75,21.98))
    for o in pg+[pge,pad,pen]: o.hide_render=True
    bat.hide_render=False; bd=V((0,0,-1)); 
    def notepad(c,n,up,pgi):    # блокнот: центр, нормаль (куди дивиться сторінка), верх
        n=V(n).normalized(); up=V(up); up=(up-n*up.dot(n)).normalized(); x=up.cross(n)*-1; m=Matrix((x,n,up)).transposed()
        if m.determinant()<0: x=-x; m=Matrix((x,n,up)).transposed()
        pad.rotation_mode='QUATERNION'; pad.rotation_quaternion=m.to_quaternion(); pad.location=V(c)-up*.075; pad.hide_render=False; (pge if pgi==0 else pg[pgi-1]).hide_render=False; return x,n,up
    if s=='wide':
        a=ss(-.2,.35,t)*(1-ss(2.0,2.5,t)); c=pol.rest_r.lerp(PE+V((.20,.27,-.02)),a); ax=V((.15,.1,1)); u_=grip(pol,'R',c,Ri(pol,V((0,0,-1)).lerp(V((.5,.8,.1)),a)),Ri(pol,V((.3,.4,-.6)).lerp(ax,a)),.015,(.6,.3,-.8),50); hold(bat,c,u_); pl=V((0,CR.location.y,1.0)); bd=u_
    elif s=='tap':
        squat(pol,26); pol.rot('spine05','X',12); pol.rot('spine03','X',14)
        kn=max(pulse(t,3.35,.12),pulse(t,3.72,.12)); tip=V((.555,CY-.055+.0,.70)); c=tip+V((.15,-.16,.27+.07*(1-kn)*ss(2.6,3.2,t))); q0={x.name:x.matrix_basis.copy() for x in pol.P}; c0=c.copy()
        for _ in range(4):
            for x in pol.P: x.matrix_basis=q0[x.name]
            Z.miss=0; u_=grip(pol,'R',c,Ri(pol,(-.55,.55,-.35)),Ri(pol,tip-c),.015,(.6,.3,-.8),55); c=tip+V((.0,-.02,.0))+(c0-tip)*(.16*(1-kn))-u_*.36
        for x in pol.P: x.matrix_basis=q0[x.name]
        u_=grip(pol,'R',c,Ri(pol,(-.55,.55,-.35)),Ri(pol,tip-c),.015,(.6,.3,-.8),55); hold(bat,c,u_); bd=u_; pl=V((.55,CY,.65)); ph=.7; pass
    elif s in('drv','lamps','cop'):
        w=pol.rest_r; hold(bat,w,(0,0,-1)); bat.hide_render=True
        if s=='drv':
            a=ss(4.95,5.35,t); up=V((-1.6,7,6.2)); c=VE+V((-.30,-.16,.12)); vod.arm('R',vod.rest_r.lerp(c,a),(-.6,.4,-.7)); vod.hand('R',Ri(vod,V((0,0,-1)).lerp(V((-.35,.25,.9)),a)),Ri(vod,V((-.2,-1,0)).lerp(V((-.6,-.6,.0)),a)),40); vod.curl('R',{2:(-6*a,-8*a,-4*a),3:(58*a,70*a,40*a),4:(62*a,72*a,40*a),5:(64*a,72*a,40*a)}); vod.thumb('R',a,.6,.7,0); Z.miss=max(Z.miss,vod.miss)
            vl=PE.lerp(V((-2.2,3.5,6)),ss(5.2,5.6,t)); G.update(brow=1.0,browO=.4*a,frown=.5,jaw=.08+.10*max(0,math.sin(t*9))*(t<5.2),shrug=.5*a); vh=.5
        if s=='cop': q=ss(8.75,9.1,t); pl=V((-2.1,2.6,6.0)).lerp(VE,q); ph=.55; F.update(brow=.6*(1-q),browD=.35*q,squint=.3*q,press=.7,frown=.4,puff=.35*pulse(t,9.35,.25)); vl=PE
    elif s=='dark':
        near=ss(10.05,10.55,t); fd=pol.r.matrix_world.to_3x3()@V((0,-1,0)); c=PE+fd*(.31-.12*near)+V((0,0,-.36+.11*near)); x,n,up=notepad(c,(PE-c),(0,0,1),0); pinch(pol,'L',c-up*.045+x*(.050 if x.dot(pol.r.matrix_world.to_3x3()@V((1,0,0)))>0 else -.050),n,None,(2,3),(.55,.25,-.8),45); pn=c+n*.008+V((.01*math.sin(t*9),0,.01)); u_=(n*.8+V((0,0,.5))+x*-.2).normalized(); gp=pn+u_*.045; grip(pol,'R',gp,-n+V((0,0,.25)) if 0 else Ri(pol,-n+V((0,0,.25))),Ri(pol,u_),.005,(.6,.4,-.7),45,None,(1,.75,.45,0)); hold(pen,pn,u_); pen.hide_render=False; pl=c; ph=.6; F.update(squint=1.0*near,browD=.6,jaw=.05,press=.2); bat.hide_render=True
    if s in('lean','t1','drv2','off','t2','fin'):      # нахилився до справної фари
        a=ss(11.45,12.35,t) if s=='lean' else 1; squat(pol,44*a); pol.rot('spine05','X',16*a); pol.rot('spine03','X',16*a); pol.rot('spine01','X',6*a); c=HP+V((-.05,-.42,.10)); c=(mid(pol)+V((.26,.20,-.30))).lerp(c,a); n=V((-.15,.55,.80)).lerp(V((-.30,.45,.84)),a); wr_=1 if s in('lean','t1','drv2') or t<18.5 else 0; pgi=(0 if t<13.2 else 1) if s!='t2' and s!='fin' else 2
        x,n,up=notepad(c,n,V((.9,.35,0)),pgi); ed=c-up*.055; side=pol.r.matrix_world.to_3x3()@V((1,0,0)); q=1 if x.dot(side)>0 else -1; pinch(pol,'L',c+x*q*.050-up*.045,n,None,(2,3),(.55,.25,-.8),50)
        if s in('off',) and t>18.9 or s in('t2','fin'):
            hip=pol.r.location+V((.10,-.30,.62)); c2=hip.lerp(c+V((-.04,-.24,.10)),ss(18.9,19.2,t)) if s!='t2' else c+V((-.12,.0,.22)); u_=grip(pol,'R',c2,Ri(pol,(.5,.4,-.2)),Ri(pol,(.45,.35,.35)),.015,(.6,.3,-.8),50); hold(bat,c2,u_); bd=u_
        else:
            j_=(math.sin(t*13),math.sin(t*19)) if t<14.9 else (0,0); dw=ss(18.45,18.85,t) if s=='off' else 0; pn=c+n*.008-up*(.045+.006*j_[1])+x*(.016*j_[0])-x*q*.01; u_=(n*.75-up*.5-x*q*.35).normalized(); pn=pn.lerp(pol.r.location+V((.10,-.30,.62)),dw); gp=pn+u_*.045; grip(pol,'R',gp,Ri(pol,-n*.6+up*.6),Ri(pol,u_),.005,(.6,.4,-.7),45,None,(1,.75,.45,0)); hold(pen,pn,u_); pen.hide_render=False; bat.hide_render=True
        pl=c; ph=.35; F.update(smile=.35 if t>12.6 and t<17.6 else 0,browD=.2,press=.3)
        if s=='off': pl=c.lerp(VE,ss(19.0,19.3,t)); F.update(wide=.5*(t<18.9),brow=.5)
        if s=='fin': pl=VE
        vl=PE.lerp(c,.6)
        if s=='drv2':
            a=ss(16.75,17.15,t); g=V((.70,1.62,.985+.20*ss(17.15,17.4,t)*(1-ss(17.50,17.62,t)))); w=vod.rest_r.lerp(g,a); vod.arm('R',w,(-.5,.5,-.7)); vod.hand('R',Ri(vod,V((0,0,-1)).lerp(V((-1,-.15,-.1)),a)),Ri(vod,V((-.2,-1,0)).lerp(V((0,-.4,1)),a)),45); Z.miss=max(Z.miss,vod.miss); vl=c.lerp(V((.2,-3.2,1.55)),ss(16.4,16.65,t)*(1-ss(17.0,17.2,t))).lerp(PE,ss(17.1,17.4,t)); G.update(brow=.9,frown=.6*(1-a),smile=.55*a,press=.4,shrug=.3)
        if s in('off','t2','fin'): G.update(brow=.6+.5*(t>19),wide=.6*(t>19),smile=.25*(t<19),jaw=.12*(t>21.2),frown=.5*(t>21.2)); vl=PE if s!='fin' else V((.0,-2.6,1.5)) if t>21.6 else c
    if s=='wide' or s=='tap': G.update(smile=.3)
    setm(gm,(2.2 if red else .0)); BL.energy=((26 if s=='t2' else 4.5 if s=='off' else 9) if red and not bat.hide_render else 0)
    for h,l_,hh_,Fc,bk in((pol,pl,ph,F,bp),(vod,vl,vh,G,bv)): h.look(l_,hh_); Fc['blink']=min(1,bk); h.face(**Fc)
    bpy.context.view_layer.update(); BLO.location=bat.matrix_world@V((0,0,.21)) if not bat.hide_render else (0,0,-9); BLO.location=V(BLO.location)+V((0,-.03,.03))
    CAP()
    for o,L_ in zip(PD,PDL): o.matrix_world=pol.r.matrix_world@sp3.matrix@L_
    for o in vod.meshes: o.hide_render=s=='wide'
    for o in pol.meshes+PD: o.hide_render=s in('drv','lamps')
    dk=ss(17.62,17.66,t); lv=1-.45*dk; Z.BG[1].default_value=.9*lv; MOON.data.energy=520*lv; RIM.data.energy=260*lv; FILL.data.energy=(230 if s=='fin' else 110 if s in('drv','drv2') else 120 if s in('cop','dark') else 22)*(1-.35*dk)
    # камери
    if s=='wide': shot((lerp(1.55,1.40,k),-4.0,1.45),(-.42,1.6,1.40),24,(-.9,-.2,1.3),5)
    elif s=='tap': shot((-.10,-1.95,1.12),(.62,CY-.1,.86),30,(.45,CY,.66),5)
    elif s=='drv': shot((.62,-.05,1.42),VE+V((-.10,.25,.02)),lerp(33,35,k),vod.eyept(),3)
    elif s=='lamps': shot((-.4,-1.4,1.25),(-2.0,5.2,lerp(5.3,5.6,k)),26,LP[0],8)
    elif s in('cop',): shot((.42,.55,1.52),PE+V((0,0,-.05)),lerp(50,55,k),pol.eyept(),2.6)
    elif s=='dark': shot((.30,.45,1.56),PE+V((0,-.05,-.14)),36,pol.eyept(),3)
    elif s=='lean': shot((lerp(1.02,.95,k),lerp(-2.75,-2.60,k),1.12),(-.42,.05,.86),30,(-.6,-.1,1),4.5)
    elif s=='t1': shot(c+n*.42+V((0,-.03,.02)),c,50,c,7)
    elif s=='drv2': shot((.58,-.25,1.46),VE+V((-.12,0,-.16)),34,vod.eyept(),3)
    elif s=='off': shot((.70,-2.85,1.20),(-.18,.35,.98),26,(-.4,0,1),5)
    elif s=='t2': shot(c+n*.42+V((0,-.03,.02)),c,46,c,7)
    else: shot((.45,.10,1.50),VE+V((0,0,-.04)),lerp(44,48,k),vod.eyept(),2.6)
    if s in('t1','t2'): Z.cam.rotation_euler=Matrix((up.cross(n),up,n)).transposed().to_euler(); Z.cam.location=c+n*.34; Z.C.lens=42; Z.C.dof.focus_distance=.34
    cl_=Z.cam.location; cm=Matrix.LocRotScale(None,Z.cam.rotation_euler,None).to_3x3(); fw=cm@V((0,0,-1)); fw.z=0; fw.normalize(); rt=fw.cross(V((0,0,1)))
    for o,x,d,z,sp_,p_,sz in FL: zz=((z-t*sp_)%3.2)-.1; o.location=V((cl_.x,cl_.y,0))+rt*(x*d*.5+.05*math.sin(t*1.3+p_))+fw*(d*.9+.35)+V((0,0,zz+(3 if s=='lamps' else 0))); o.scale=(sz,)*3
for h,(x,y,a) in((pol,(-.98,.00,98)),(vod,(1.30,1.75,-32))): place(h,x,y,a); h.reset(); h.lr=h.P['wrist.R'].head.copy(); h.rest_r=h.W(h.lr)
if __name__=='__main__': run(scene,SHOTS,DUR)
