# «Ялинка», 22 с. S=… FR=a,b STEP=2 python yalynka.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
import numpy as np
from mathutils import Matrix
sc,M=start('cast3',('tato','prod')); rnd=random.Random(4); DUR=22.5
wood=mat('wd',(.30,.18,.10),.75); wood2=mat('wd2',(.42,.27,.15),.7); snow=mat('snow',(.80,.84,.90),.75); blk=mat('blk',(.03,.03,.03),.5); bark=mat('bark',(.16,.09,.05),.9); terra=mat('terra',(.50,.17,.08),.75); soil=mat('soil',(.045,.028,.018),.95); redb=mat('redb',(.70,.02,.02),.12,met=.6); gold=mat('gold',(.9,.55,.12),.25,met=.9); wal=mat('blg',(.40,.41,.44),.9); 
t=snow.node_tree; ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=9; ns.inputs['Detail'].default_value=8; tc=t.nodes.new('ShaderNodeTexCoord'); bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.05; bu.inputs['Strength'].default_value=.7; t.links.new(tc.outputs['Object'],ns.inputs['Vector']); t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
import flora; from flora import needle,branch,tree,inst; flora.BK[0]=bark
spr=needle('spr',(.030,.115,.055)); pin=needle('pin',(.055,.17,.060))
BR=[branch('brs%d'%i,spr,13,.050,.0034,i) for i in range(3)]; BP=[branch('brp%d'%i,pin,9,.105,.0036,i+5,1.,.016) for i in range(2)]
T1=tree('T1',2.35,.70,BR,.115,11,.22,1); T2=tree('T2',1.45,.50,BP,.13,7,.22,2); T3=tree('T3',.72,.30,BP,.10,6,.14,3)
def B(x0,x1,y0,y1,z0,z1,m): return obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
# земля, паркан, вивіска, будинок
N=60; vs=[(-14+28*i/N,-16+32*j/N,.03*math.sin(i*1.7)*math.cos(j*1.3)-.03) for j in range(N+1) for i in range(N+1)]; obj(mesh('gr',vs,[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i) for j in range(N) for i in range(N)],[snow],sm=True))
for i in range(46): x=-4.6+i*.2; h=rnd.uniform(1.42,1.5); o=B(x-.088,x+.088,2.55,2.575,0,h,wood if i%3 else wood2); o.rotation_euler=(0,rnd.uniform(-.01,.01),0); B(x-.09,x+.09,2.54,2.585,h,h+.035,snow)
for x in(-1.65,1.65): B(x-.04,x+.04,2.05,2.13,0,2.75,wood)
sg=obj(quad('sg',3.3,.62,mat('sgm',im='bazar',r=.6)),(0,2.03,2.45),math.pi); B(-1.65,1.65,2.035,2.06,2.13,2.77,wood2); B(-1.68,1.68,2.0,2.10,2.77,2.82,snow)
bul=mat('bul',(1,.62,.22),.4,e=14)
for q in(0,1):
    for i in range(17): u=i/16; x=lerp(-1.65,1.65,u) if q==0 else lerp(1.65,4.2,u); z=2.10-.22*math.sin(u*math.pi) if q==0 else 2.6-.35*math.sin(u*math.pi); obj(lathe('bb',[(0,-.02),(.014,-.012),(.017,0),(.010,.02),(0,.024)],[bul],K=10),(x,1.98,z))
bw=B(-9,9,13,14,0,15,wal); wd=mat('wdk',(.05,.07,.10),.2); wl=mat('wdl',(1,.70,.35),.5,e=1.4)
for i in range(16):
    for j in range(5): x=-8.4+i*1.12; B(x-.32,x+.32,12.96,13,1.4+j*2.7,2.7+j*2.7,wl if rnd.random()<.33 else wd)
for x,y,c,s in((-1.35,1.75,T1,.9),(-2.1,1.5,T2,1.1),(1.35,1.7,T1,.95),(2.05,1.35,T2,1.15),(-1.05,1.45,T3,1.1),(2.9,1.8,T1,.85),(-3.1,1.9,T1,.8),(1.1,1.35,T3,1.2)): inst(c,(x,y,0),rnd.uniform(0,6),s)
# прилавок продавчині
CX=.02; B(CX-.42,CX+.42,.95,1.32,.80,.835,wood2); [B(CX+q*.38-.03,CX+q*.38+.03,y,y+.05,0,.80,wood) for q in(-1,1) for y in(.98,1.24)]; ctr=B(CX-.40,CX+.40,.985,1.0,.42,.80,wood)
# ялинки героя (одна з трьох у кадрі) і цінники
TP=V((.46,.02,0)); MT=[inst(T1,TP,.4),inst(T2,TP,.2),inst(T3,TP,.9)]; TG=[]
for i,(z,y) in enumerate(((1.18,-.56),(.88,-.41),(.44,-.25))):
    o=obj(quad('tg%d'%i,.21,.138,mat('tgm%d'%i,im='t%d'%(i+1),r=.7)),(TP.x-.03,TP.y+y,z),math.pi); o.rotation_euler=(.06,0,math.pi-.25); st=obj(box('st',.0015,.0015,.10,blk)); st.parent=o; st.location=(0,.0,.066); TG.append((o,st))
# гілка в горщику
def pot(): 
    p=obj(lathe('pot',[(0,0),(.040,0),(.043,.003),(.055,.082),(.061,.084),(.062,.104),(.056,.105),(.054,.092),(0,.092)],[terra,soil],lambda j,i:1 if j==7 else 0,K=44)); return p
potO=pot(); r_=random.Random(9)
TL=.30; bm=branch('tw',pin,9,.042,.0010,21,TL,.0052,.32); tw=obj(bm); c0=np.array([v.co[:] for v in bm.vertices]); TI=int(np.argmax(c0[:,1]))
# кілька бічних гілочок
side=[]
for y,q in((.10,1),(.15,-1),(.20,1)): side.append((y,q))
ball=obj(lathe('ball',[(.0001,-.030)]+[(.030*math.cos(a),.030*math.sin(a)) for a in [math.radians(-80+i*10) for i in range(17)]]+[(.007,.030),(.007,.038),(0,.038)],[redb,gold],lambda j,i:1 if j>15 else 0,K=36)); thr=obj(lathe('thr',[(.0006,0),(.0006,1)],[blk],K=5))
tg4=obj(quad('tg4',.115,.0756,mat('tgm4',im='t4',r=.7)),(0,0,0),math.pi)
def twig(base,B_,wob=0):     # B_ — загальний вигин у радіанах; повертає кінчик
    s=c0[:,1]; sb=np.clip(s,0,TL); k=B_/TL**1.6; ang=k*sb**1.6; n=200; g=np.linspace(0,TL,n); ga=k*g**1.6; cx=np.concatenate([[0],np.cumsum(np.sin((ga[1:]+ga[:-1])/2))*TL/(n-1)]); cz=np.concatenate([[0],np.cumsum(np.cos((ga[1:]+ga[:-1])/2))*TL/(n-1)])
    px=np.interp(sb,g,cx); pz=np.interp(sb,g,cz); ex=(s-sb); X=px+np.cos(ang)*c0[:,2]+np.sin(ang)*ex; Z_=pz-np.sin(ang)*c0[:,2]+np.cos(ang)*ex; Y=c0[:,0]
    bm.vertices.foreach_set('co',np.stack([X,Y,Z_],1).ravel()); bm.update(); tw.location=base; return V(base)+V((cx[-8],0,cz[-8]))
# сніг
fm=obj(lathe('fk',[(0,-.004),(.0035,-.002),(.0035,.002),(0,.004)],[mat('fkm',(.9,.93,1),.8,e=.25)],K=6)); fm.location=(0,0,-5); FL=[]
for i in range(230): o=bpy.data.objects.new('fk',fm.data); sc.collection.objects.link(o); FL.append((o,rnd.uniform(-1.6,1.6),rnd.uniform(.5,4.6),rnd.uniform(0,3.2),rnd.uniform(.45,.8),rnd.uniform(0,6),rnd.uniform(.7,1.6)))
# світло: похмурий зимовий день
Z.BG[0].default_value=(.62,.72,.92,1); Z.BG[1].default_value=.55
sky=mat('sky',(.60,.68,.80),1,e=.75); 
area((-3.5,-4,5.),(0,0,1),4,4,330,(1,.95,.88)); area((3.2,1.5,4.2),(0,0,1.2),2,2,120,(.80,.88,1))
ta=Human('tato',(-.42,0,0),52); pr=Human('prod',(CX,1.55,-.025),-8); ALL=[ta,pr]
for h in ALL:
    h.legs(6); h.hang(.12)
    for q in 'LR': h.curl(q,{2:(12,18,12),3:(14,20,12),4:(16,22,12),5:(16,22,12)})
    h.keep()
# шапка продавчині — в'язана, біла, з помпоном
hat=[o for o in pr.meshes if 'cloche' in o.name][0]; hm=mat('knit',(.86,.80,.72),.95); hat.data.materials.clear(); hat.data.materials.append(hm); t=hm.node_tree; tc=t.nodes.new('ShaderNodeTexCoord'); wv=t.nodes.new('ShaderNodeTexWave'); wv.wave_type='BANDS'; wv.bands_direction='Z'; wv.inputs['Scale'].default_value=42; wv.inputs['Distortion'].default_value=1.2; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.006; t.links.new(tc.outputs['Object'],wv.inputs['Vector']); t.links.new(wv.outputs[1],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal']); cr=t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.50,.05,.07,1); cr.color_ramp.elements[1].color=(.88,.82,.75,1); cr.color_ramp.elements[0].position=.30; cr.color_ramp.elements[1].position=.36
sz=t.nodes.new('ShaderNodeSeparateXYZ'); mz=t.nodes.new('ShaderNodeMath'); mz.operation='PINGPONG'; mz.inputs[1].default_value=.03; dv=t.nodes.new('ShaderNodeMath'); dv.operation='DIVIDE'; dv.inputs[1].default_value=.03; t.links.new(tc.outputs['Object'],sz.inputs[0]); t.links.new(sz.outputs[2],mz.inputs[0]); t.links.new(mz.outputs[0],dv.inputs[0]); t.links.new(dv.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])
hz=max((hat.matrix_world@v.co for v in hat.data.vertices),key=lambda v:v.z); rp=random.Random(1); pv=[];pf=[]
for i in range(900):
    d=V((rp.gauss(0,1),rp.gauss(0,1),rp.gauss(0,1))).normalized(); s_=d.orthogonal().normalized()*.0016; o_=len(pv); pv+=[tuple(d*.012-s_),tuple(d*.012+s_),tuple(d*rp.uniform(.036,.045))]; pf.append((o_,o_+1,o_+2))
pom=obj(mesh('pom',pv,pf,[mat('pomm',(.62,.06,.08),.95)])); hb=pr.P['head']; POM=(hb.bone.matrix_local.inverted()@pr.L(hz+V((0,0,.018))))
SHOTS=[(0,'w1'),(2.2,'t1'),(3.6,'f1'),(5.3,'w2'),(6.4,'t2'),(7.4,'f2'),(8.6,'w3'),(9.7,'t3'),(10.7,'f3'),(12.1,'sel'),(13.8,'t4'),(15.2,'walk')]
hf=bpy.data.objects.new('hf',fm.data); sc.collection.objects.link(hf); hf.scale=(3.2,)*3; Z.b0=V((0,0,0))
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0; W=s=='walk'
    ws=15.2; v=1.0; stop=18.4; dist=v*(min(t,stop)-ws) if W else 0; dist-=0 if not W else 0
    ph=(t-ws)*TAU*.95; mv=(1-ss(stop-.35,stop+.05,t)) if W else 0
    yaw=0 if W else 52+(26*ss(.55,.95,u) if s=='f3' else 0); ta.r.location=(-.05+.010*math.sin(ph)*mv,-1.2-dist,.018*abs(math.sin(ph))*mv) if W else (-.42,0,-.032); ta.r.rotation_euler=(0,.012*math.sin(ph)*mv,math.radians(yaw+2.5*math.sin(ph)*mv)); bpy.context.view_layer.update()
    for h in ALL: h.reset()
    ta.rot('spine03','X',2+.4*math.sin(t*1.8)-(4*ss(ws,ws+.3,t) if W else 0)); pr.rot('spine03','X',2+.35*math.sin(t*1.5+1))
    if s=='walk': ta.rot('spine03','Z',-2.5*math.sin(ph)*mv)
    TE=ta.W((ta.P['eye.L'].head+ta.P['eye.R'].head)/2); PE=pr.eyept()
    n=dict(w1=0,t1=0,f1=0,w2=1,t2=1,f2=1,w3=2,t3=2,f3=2).get(s,-1)
    for j in range(3):
        MT[j].hide_render=j!=n
        for o in TG[j]: o.hide_render=j!=n
    bl=max(pulse(t,1.2,.1),pulse(t,3.75,.1),pulse(t,8.0,.12),pulse(t,11.2,.1),pulse(t,16.1,.1),pulse(t,17.6,.1),pulse(t,20.1,.2)*1.2,pulse(t,21.05,.09)); bp=max(pulse(t,12.6,.1),pulse(t,13.3,.1))
    D=dict(brow=.1,smile=.2,frown=0,press=.05); G=dict(brow=.1,press=.2,down=.03); lk=V((TP.x,TP.y,1.5)); pk=TE; hh=.6; ph_=.5
    if s=='w1': a=ss(1.5,2.0,t); lk=V((TP.x,TP.y,lerp(1.5,2.2,ss(.0,.8,t)))).lerp(TG[0][0].location,a); D.update(brow=.7,browO=.3,smile=.95,cheek=.55,jaw=.08,wide=.3); hh=.7
    if s in('f1','f2','f3'):
        tg=TG[n][0].location; e=ss(.25,.55,u); aw=V((2.2,-1.2,1.75)); q=ss(.75,.95,u) if s!='f3' else ss(.55,.75,u); lk=tg.lerp(aw,0)
        if s=='f1': D.update(brow=.7+.9*e,browO=.3+.7*e,smile=.95*(1-e),cheek=.55*(1-e),wide=1.25*e,jaw=.05+.26*e,frown=.25*e); lk=tg.lerp(V((TP.x,TP.y,.95)),ss(1.15,1.4,u))
        if s=='f2': D.update(brow=.5,browD=.5*e,smile=.45*(1-e),press=.8*e,frown=.45*e,squint=.3*e,wide=0); D['eyeSquintRight']=.7*(math.sin(t*33)>.2)*ss(.5,.55,u)*(1-ss(.9,1.0,u)); lk=tg.lerp(V((TP.x,TP.y,.5)),ss(1.0,1.15,u))
        if s=='f3': D.update(brow=1.3*ss(.15,.35,u)+.2,browO=.6*pulse(u,.45,.35),smile=0,frown=.7*ss(.15,.35,u),shrug=.8*ss(.15,.4,u),press=.1,puff=.9*pulse(u,.55,.3)); lk=tg.lerp(TG[n][0].location+V((.1,-.6,.9)),ss(.15,.3,u)*(1-q)).lerp(PE,q); hh=.6-.32*q
    if s=='w2': lk=TG[1][0].location+V((0,.1,.25)); D.update(smile=.55,brow=.35,cheek=.3)
    if s=='w3': lk=TG[2][0].location+V((0,.1,.1)); D.update(smile=.25,brow=.5,press=.3)
    if s=='sel': a=ss(12.45,12.7,t); b=ss(13.1,13.4,t); G.update(brow=.9*a*(1-b)+.2,browO=.9*a*(1-b),smile=.65*b,cheek=.4*b,press=.15,squint=.2*b); pk=TE.lerp(V((CX+.12,1.1,.80)),b); ph_=.55-.25*b
    # горщик
    if W:
        c=ta.r.location+V((.0,-.335,1.105+.006*math.sin(ph*2+.6)*mv)); d_=ss(18.72,19.2,t)*(t<20.9); B_=.42+.05*math.sin(ph*2)*mv+1.72*d_+.16*math.exp(-max(0,t-19.2)*4)*math.sin(max(0,t-19.2)*20)*(19.2<t<20.9)+(1.72*math.exp(-(t-20.9)*3.6)*math.cos((t-20.9)*21) if t>=20.9 else 0)
        potO.location=c-V((0,0,.052)); R_=ta.r.matrix_world.to_3x3().inverted()
        for q in 'RL': g=1 if q=='R' else -1; grip(ta,q,c+V((0,0,-.018)),R_@V((g*.12,-1,.10)),(0,.10,1),.053,(.7,.45,-.6),50,16,(1,.97,.12,.10))
        dn=ss(18.55,18.8,t)*(1-ss(19.9,20.2,t))+ss(21.0,21.15,t)*(1-ss(21.6,21.9,t)); far=V((1.2,c.y-3.6,1.72)); lk=far.lerp(c+V((.10,0,.10)),dn); hh=.5+.14*dn; bl=max(bl,.28*dn)
        D.update(brow=.35+.5*dn,browO=.3*(1-dn)+.6*pulse(t,19.5,.4),smile=.75*(1-dn)+.0,cheek=.45*(1-dn),press=.35,frown=.5*dn,shrug=.2,jaw=0)
        ta.rot('neck02','X',-6*(1-dn))
    else:
        a4=lerp(.42,1,ss(0,.35,u)) if s=='t4' else 1; c=V((CX+.08,1.12+.30*(1-a4),.887-.22*(1-a4)**2+.05*math.sin(a4*math.pi))); potO.location=c-V((0,0,.052)); B_=.42
    if s=='t4': b4=ss(.75,1.15,u); R4=pr.r.matrix_world.to_3x3().inverted(); grip(pr,'R',c+V((0,0,-.012)).lerp(V((-.10,.12,.10)),b4),R4@V((.12,-1,-.1)),(0,.1,1),.053,(.6,.5,-.6),50,16,(1,.97,-.02,.22))
    show=W or s=='t4'
    for o in(potO,tw,ball,thr): o.hide_render=not show
    tg4.hide_render=s!='t4'; tg4.location=potO.location+V((-.0,-.064,.045)); tg4.rotation_euler=(.10,0,math.pi)
    if show:
        tip=twig(potO.location+V((0,0,.088)),B_); sw=.10*math.sin(ph*2-.8)*mv; r3=min(.055,max(.036,tip.z-potO.location.z-.092-.031)); bp_=tip+V((sw*.05,-.040,-r3)); floor_=potO.location.z+.105+.030
        if abs(bp_.x-potO.location.x)<.09 and bp_.z<floor_: bp_.z=floor_
        ball.location=bp_; ball.rotation_euler=(0,sw,0); thr.location=bp_+V((0,0,.036)); thr.scale=(1,1,max(.001,tip.z-bp_.z-.036)); 
        if s=='t4': thr.hide_render=True; ball.location=(CX+.215,1.09,.866); ball.rotation_euler=(1.9,0,.5)
        if W and t>=20.9: q_=t-20.9; ball.location=Z.b0+V((.05*q_,-.10*q_,-4.9*q_*q_)); thr.hide_render=True
        elif W: Z.b0=V(bp_)
        fk_=ss(17.9,18.68,t); hf.hide_render=not(W and 17.9<t<20.9); hf.location=tip+V((.10*(1-fk_)*math.sin(t*5),-.03,.42*(1-fk_)+.006))
    ta.auto=s=='f3'; pr.auto=s=='sel'; hh=max(hh,.42) if s=='f3' else hh
    ta.look(lk,hh); D['blink']=bl; ta.face(**D); pr.look(pk,ph_); G['blink']=bp; pr.face(**G)
    pom.matrix_world=pr.r.matrix_world@pr.P['head'].matrix@Matrix.Translation(POM); pom.hide_render=s in('t1','t2','t3')
    # камери
    if s in('w1','w2','w3'): shot((lerp(.02,.0,k),lerp(-3.75,-3.65,k),1.25),(0,0,1.12),33,(-.2,0,1.3),3.2)
    elif s in('t1','t2','t3'): g=TG[n][0].location; shot(g+V((-.10,-.62,.05)),g+V((0,0,-.01)),lerp(36,40,k),g,4)
    elif s in('f1','f2','f3'): shot((.36,-.95,1.66),TE+V((.02,-.02,-.055)),lerp(49,54,k),ta.eyept(),2.4)
    elif s=='sel': shot((.40,.42,1.50),(pr.r.location.x+.02,1.45,PE.z-.10),lerp(38,41,k),pr.eyept(),2.6)
    elif s=='t4': shot((CX-.04,.52,1.10),(CX+.09,1.12,.965),lerp(33,36,k),(CX+.08,1.08,.95),4)
    else: y=ta.r.location.y; q=ss(18.5,19.2,t)*(1-ss(20.2,20.9,t)); shot((.10,y-1.75,1.47),(.03,y-.1,lerp(1.395,1.375,ss(18.4,19.2,t))),lerp(58,60,ss(18.4,20,t)),ta.eyept().lerp(V((c.x,c.y,1.2)),q*.8),3.4)
    hf.hide_render=hf.hide_render or not W
    for o in ta.meshes: o.hide_render=s in('t1','t2','t3','t4','sel')
    for o in pr.meshes: o.hide_render=s in('t1','t2','t3') or False
    for o in pr.meshes: o.visible_camera=s!='t4' or True
    # сніжинки — у просторі перед камерою
    cm=Z.cam.matrix_basis if 0 else Matrix.LocRotScale(Z.cam.location,Z.cam.rotation_euler,None); cl=Z.cam.location
    fw=(cm.to_3x3()@V((0,0,-1))); fw.z=0; fw.normalize(); rt=fw.cross(V((0,0,1)))
    for o,x,d,z,sp_,p_,sz in FL:
        zz=((z-t*sp_)%3.2)-.1; o.location=V((cl.x,cl.y,0))+rt*(x*d*.5+.05*math.sin(t*1.3+p_))+fw*(d*.9+.1)+V((0,0,zz)); o.scale=(sz,)*3; o.hide_render=s in('t1','t2','t3','t4') and d<1.2
if __name__=='__main__': run(scene,SHOTS,DUR)
