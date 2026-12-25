# «Комісія», 23 с. S=… FR=a,b STEP=2 python komisia.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
from mathutils import Matrix
import bones
sc,M=start('cast7'); rnd=random.Random(2); DUR=23.
wal=mat('wal',(.74,.76,.70),.85); grn=mat('grn',(.32,.52,.44),.45,coat=.2); wh=mat('wh',(.82,.83,.81),.4); wood=mat('wd',(.32,.18,.09),.45,coat=.2); fl=mat('flo',r=.35,im='floor',uv=.7); met=mat('met',(.62,.63,.65),.3,met=.85); blk=mat('blk',(.025,.025,.03),.5); rub=mat('rub',(.05,.05,.055),.8); gyp=mat('gyp',(.86,.85,.81),.9); red=mat('red',(.55,.04,.04),.4); lea=mat('lea',(.18,.09,.05),.5)
t=gyp.node_tree; n_=t.nodes.new('ShaderNodeTexNoise'); n_.inputs['Scale'].default_value=60; b_=t.nodes.new('ShaderNodeBump'); b_.inputs['Distance'].default_value=.003; tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],n_.inputs[0]); t.links.new(n_.outputs[0],b_.inputs['Height']); t.links.new(b_.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
def B(x0,x1,y0,y1,z0,z1,m,bv=0):
    o=obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
    if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
    return o
YB=1.45
B(-2.4,2.4,YB,YB+.1,1.25,2.7,wal); B(-2.4,2.4,YB,YB+.1,0,1.25,grn); B(-2.4,2.4,YB-.012,YB,1.235,1.265,wood); B(-2.4,2.4,-3.6,YB,-.03,0,fl); B(-2.4,2.4,-3.6,YB,2.7,2.73,wh)
for q in(-1,1): B(q*2.4-.03,q*2.4+.03,-3.6,YB,1.25,2.7,wal); B(q*2.4-.03,q*2.4+.03,-3.6,YB,0,1.25,grn)
B(-2.4,2.4,-3.63,-3.6,0,2.7,wal); B(-.5,.4,-3.6,-3.57,0,2.05,wood)
obj(quad('ok',.42,.60,mat('okm',im='okul',r=.6)),(.10,YB-.008,1.92),math.pi)
# шафа зі склом, кушетка
B(1.30,1.95,YB-.36,YB-.01,0,1.95,wh); B(1.34,1.91,YB-.372,YB-.36,.95,1.88,mat('skl',(.30,.40,.42),.08)); [B(1.605,1.635,YB-.385,YB-.37,z,z+.12,met) for z in(.55,1.3)]
for i in range(9): x=1.38+.058*i; h=rnd.uniform(.08,.16); obj(lathe('fl',[(0,0),(.02,0),(.02,h),(.009,h+.02),(.009,h+.04),(0,h+.04)],[rnd.choice([red,blk,wood,wh])],K=14),(x,YB-.40+.0,1.95))
# стіл лікаря, табличка, папери
TZ=.76; B(.10,1.35,-.18,.42,TZ-.035,TZ,wood,.005); B(.12,.16,-.15,.39,0,TZ-.035,wood); B(1.29,1.33,-.15,.39,0,TZ-.035,wood); B(.16,1.29,.30,.32,.25,TZ-.035,wood); B(.16,1.29,-.14,-.12,.18,TZ-.035,wood)
SG=[obj(quad('lk%d'%i,.52,.139,mat('lkm%d'%i,im='lk%d'%i,r=.5,e=.12)),(.72,-.146,.55),math.pi) for i in range(3)]
for i in range(14): o=obj(box('p',.21,.297,.004,wh),(1.12+rnd.uniform(-.006,.006),.12+rnd.uniform(-.006,.006),TZ+i*.0042),rnd.uniform(-.06,.06))
obj(lathe('cup',[(0,0),(.028,0),(.033,.08),(.030,.08),(.026,.008),(0,.008)],[blk],K=26),(.98,.30,TZ)); [obj(lathe('pn',[(0,0),(.0038,.004),(.0038,.14),(0,.145)],[m],K=8),(.98+dx,.30+dy,TZ+.01)).__setattr__('rotation_euler',(dy*8,dx*8,0)) for dx,dy,m in((-.010,.006,red),(.012,-.004,met),(.002,.012,wood))]
obj(lathe('pad',[(0,0),(.045,0),(.045,.014),(0,.014)],[blk],K=30),(.86,.22,TZ)); obj(lathe('pd2',[(0,.0145),(.038,.0145)],[mat('ink',(.45,.02,.03),.5)],K=30),(.86,.22,TZ))
OB=[obj(sheet('ob%d'%i,.21,.297,mat('obm%d'%i,im='obh%d'%i,r=.75)),(.62,.06,TZ+.002),0) for i in range(4)]   # догори ногами до лікаря — лицем до камери
st=lathe('stamp',[(0,0),(.030,0),(.032,.004),(.032,.016),(.013,.024),(.0085,.036),(.0085,.080),(.012,.090),(.011,.101),(0,.106)],[wood,red],lambda j,i:1 if j<2 else 0,K=28); STP=obj(st)
# стілець лікаря
B(.50,.92,.62,1.02,.44,.48,lea,.015); B(.50,.92,.99,1.03,.60,1.02,lea,.015); [B(x-.015,x+.015,y-.015,y+.015,0,.45,met) for x in(.53,.89) for y in(.65,1.0)]
# герої
hl=Human('hlop',(-.62,-.05,0),60); D3=[Human('lik%d'%i,(.71,.62,0),0) for i in(1,2,3)]; ALL=[hl]+D3
Ri=lambda h,v:h.r.matrix_world.to_3x3().inverted()@V(v)
def sit(h,z):
    for q in 'LR': h.rot('upperleg01.'+q,'X',-86); h.rot('lowerleg01.'+q,'X',84)
    hp=(h.P['upperleg01.L'].head+h.P['upperleg01.R'].head)/2; h.r.location.z=z+.105-hp.z; bpy.context.view_layer.update()
for h in D3: h.hang(.14); sit(h,.48); h.keep(); h.auto=True
hl.legs(4); hl.hang(.13); hl.rot('upperleg01.L','X',10); hl.rot('lowerleg01.L','X',16); hl.keep(); hl.auto=True; hl.up()
# гіпс на лівій нозі, пов'язка на голові
k_,a_=hl.P['lowerleg01.L'].head.copy(),hl.P['foot.L'].head.copy(); ax=(a_-k_).normalized(); L_=(a_-k_).length; cast=obj(lathe('gyps',[(.076,.02),(.082,.03),(.080,.12),(.082,.22),(.070,L_-.06),(.066,L_-.01),(.070,L_+.05),(.055,L_+.085),(0,L_+.09)],[gyp],K=26)); cast.modifiers.new('s','SOLIDIFY').thickness=.006
gm=Matrix.Translation(k_)@V((0,0,1)).rotation_difference(ax).to_matrix().to_4x4(); ft=obj(lathe('gst',[(0,-.05),(.040,-.03),(.050,.03),(.046,.10),(.030,.145),(0,.155)],[gyp],K=22)); fm_=Matrix.Translation(a_+V((0,-.01,-.045)))@Matrix.Rotation(math.radians(92),4,'X')
hd_=hl.P['head']; eL=(hl.P['eye.L'].tail+hl.P['eye.R'].tail)/2
def ring(z0,z1,rx,ry,cy,m,n='rg',K=44,lean=0):
    vs=[];Q_=5
    for i in range(K):
        a=TAU*i/K
        for j in range(Q_): u=j/(Q_-1); b=.0035*math.sin(u*math.pi*3+i*.4); vs.append((math.sin(a)*(rx-.010*u+b),cy-math.cos(a)*(ry-.008*u+b),lerp(z0,z1,u)+lean*math.cos(a)))
    return obj(mesh(n,vs,[(i*Q_+j,((i+1)%K)*Q_+j,((i+1)%K)*Q_+j+1,i*Q_+j+1) for i in range(K) for j in range(Q_-1)],[m],sm=True))
hv=bvh([o for o in hl.meshes if any(x in o.name for x in('body','short01'))]); c0=hl.W(V((0,eL.y+.085,eL.z+.062))); rr=[(hv.ray_cast(c0+hl.r.matrix_world.to_3x3()@V((math.sin(a)*.3,-math.cos(a)*.3,0)),-(hl.r.matrix_world.to_3x3()@V((math.sin(a),-math.cos(a),0))))[3] or .2) for a in(0,math.pi/2,math.pi,-math.pi/2)]; rf,rs,rb,rs2=[.3-x for x in rr]; print('head',rf,rs,rb,rs2)
BND=ring(eL.z+.036,eL.z+.088,max(rs,rs2)+.021,(rf+rb)/2+.017,eL.y+.085-(rf-rb)/2,gyp); hb=hd_.bone.matrix_local.inverted(); BND_L=hb.copy()
# милиці: верх під пахвою, низ на підлозі
def crutch():
    r=[]
    for dx in(-.022,.022): r.append(bones.tube([V((dx*(1.0 if z<.9 else 1.2),0,z)) if z>.32 else V((dx*z/.32,0,z)) for z in(.02,.32,.75,.95,1.20)],.0085,wood))
    r.append(obj(lathe('ch',[(0,-.045),(.013,-.045),(.013,.045),(0,.045)],[rub],K=14),(0,0,.80))); r[-1].rotation_euler=(0,math.pi/2,0)
    t_=obj(box('ct',.030,.17,.030,lea),(0,0,1.195)); t_.modifiers.new('b','BEVEL').width=.012; r.append(t_); r.append(obj(lathe('cg',[(0,0),(.016,0),(.012,.045),(0,.045)],[rub],K=14)))
    e=bpy.data.objects.new('crt',None); kit.col.objects.link(e); [setattr(o,'parent',e) for o in r]; e['n']=len(r); return e,r
CR=[crutch(),crutch()]
# скелет
SX,SY=-1.22,.72; root,skh,skj,sko=bones.build(SX,SY,28); skb=[o for o in sko if o.name.startswith('skull')]; bpy.context.view_layer.update(); f_=root.matrix_world.to_3x3()@V((0,-1,0)); c_=skh.matrix_world@V((0,-.35,.142)); sb=bvh(skb); SKD=decal(sb,c_,-f_,V((0,0,1)),.100,.036,'stmp','skd',.0012); SKD.parent=skh; SKD.matrix_parent_inverse=skh.matrix_world.inverted()
# штамп на пов'язці героя (у спокої голови)
bpy.context.view_layer.update(); HM=hl.r.matrix_world.copy(); BND.matrix_world=HM; bb=bvh([BND]); hf=HM.to_3x3()@V((0,-1,0)); HDC=decal(bb,HM@V((0,eL.y-.35,eL.z+.063)),-hf,V((0,0,1)),.115,.040,'stmp','hdc',.0012); HDI=HM.inverted()@HDC.matrix_world
# стетоскоп третього лікаря
tubm=mat('tubm',(.05,.10,.20),.35); PV=obj(quad('pv',.21,.297,mat('pvm',im='obh3',r=.75))); PV.data.materials[0].use_backface_culling=False; STB=bones.tube([V((0,0,0)),V((0,0,.1))],.004,tubm); SDK=obj(lathe('sdk',[(0,0),(.021,0),(.022,.004),(.022,.010),(.012,.014),(.008,.024),(0,.025)],[met],K=26))
# світло
for x in(-.9,.9): area((x,-.5,2.66),(x,-.3,0),.9,.35,36,(1,.98,.94),True)
area((-1.6,-2.6,2.1),(-.3,0,1.3),.9,.8,26,(1,.96,.90)); area((1.7,-1.9,1.9),(.5,.4,1.1),.7,.7,16,(.88,.94,1)); area((-2.1,.3,2.0),(SX,SY,1.4),.5,.6,9,(1,.94,.86)); Z.BG[0].default_value=(.8,.9,1,1); Z.BG[1].default_value=.06
PEN=obj(lathe('pen',[(0,0),(.0012,.004),(.0040,.018),(.0044,.12),(.0036,.138),(0,.139)],[mat('penm',(.03,.10,.45),.3)],K=16)); _b=obj(box('stb',.078,.030,.016,STP.data.materials[0])); _b.parent=STP
SHOTS=[(0,'a'),(2.7,'s0'),(3.9,'nod'),(5.5,'b'),(8.0,'s1'),(9.0,'c'),(11.6,'s2'),(12.6,'read'),(15.3,'turn'),(17.2,'skull'),(18.8,'two')]
def hammer(z,dok,p):   # рука лікаря зі штампом
    up=grip(dok,'R',V((p[0],p[1],z+.060)),(.55,-.80,-.05),(0,-.02,1),.012,(.6,.4,-.7),48,None,(1,.6,.7,.0)); STP.location=V((p[0],p[1],z)); STP.hide_render=False
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0; dn=0 if t<5.5 else 1 if t<9 else 2; dok=D3[dn]
    left=t>=12.6; fall=max(0,t-6.75) if s=='b' else 0
    pos=(-.26 if s!='c' else -.21,.10,72) if not left else (-.42,-.05,10); 
    if s in('two','turn','skull'): pos=(-.55,.18,14)
    yw_=14-22*(ss(15.9,16.5,t) if s=='turn' else 1-ss(20.25,20.65,t) if s=='two' else 0); pos=(pos[0],pos[1],yw_) if s in('two','turn') else pos
    if s=='nod': pos=(-.60,.28,-124)
    sg_=1 if t<2.7 else 0
    hl.r.location=(pos[0],pos[1],0); hl.r.rotation_euler=(math.radians(-88*min(1,(fall/.55)**2)) if s=='b' else 0,0,math.radians(pos[2])); bpy.context.view_layer.update()
    for h in [hl,dok]: h.reset()
    sw=math.sin(t*2.1); hl.rot('spine03','X',7+.6*sw); hl.rot('spine03','Y',1.2*math.sin(t*1.3)); dok.rot('spine03','X',10+.3*math.sin(t*1.5))
    # милиці й руки
    for (e,rs_),q,g in((CR[0],'R',-1),(CR[1],'L',1)):
        sh=hl.P['upperarm01.'+q].head; top=V((sh.x*1.02,sh.y+.005,sh.z-.155)); bot=V((sh.x*1.35+g*.12,sh.y-.23,.0)); d=(top-bot); H_=d.length; dirn=d.normalized(); bot=top-dirn*H_; m_=Matrix.Translation(bot)@V((0,0,1)).rotation_difference(dirn).to_matrix().to_4x4()@Matrix.Diagonal((1,1,H_/1.215,1)); e.matrix_world=hl.r.matrix_world@m_; hc=hl.r.matrix_world@(m_@V((0,0,.80)))
        free=(s in('two',) and False)
        if not free: grip(hl,q,hc,V((-g*.10,-.12,-1)),V((-g*.05,-1,.05)),.013,(.55,.75,-.2),40)
    hl.rot('head','X',0)
    # лікар: пише, не дивиться
    for d_ in D3:
        for o in d_.meshes: o.hide_render=d_ is not dok or s in('read','list','turn','skull')
    for j,o in enumerate(SG): o.hide_render=j!=dn or left
    for o in OB: o.location.y=9
    PEN.hide_render=True; STP.hide_render=True; STB.hide_render=SDK.hide_render=True
    dk=V((.62,.05,TZ)); DD=dict(down=.3,press=.25,frown=.25,brow=.0,browD=.15); dl=V((.60,-.02,TZ)); n_st=dn
    if s in('a','b','c','nod'):
        w=V((.70,.10,TZ+.045))+V((.014*math.sin(t*11),.006*math.sin(t*17),0)); hit_={'a':2.45,'b':7.72,'c':11.35}.get(s)
        dok.arm('L',V((.98,.12,TZ+.035)),(.8,.4,-.5)); dok.hand('L',(-.55,-.80,-.12),(-.6,.3,.35),45); dok.curl('L',{2:(10,14,8),3:(12,16,8),4:(14,18,9),5:(16,20,10)})
        if hit_ and t>hit_-.45: z=lerp(TZ+.22,TZ+.003,min(1,max(0,(t-hit_+.10)/.10))**2) if t<hit_+.05 else TZ+.003; hammer(z,dok,(.60,.02))
        else:
            p_=w; pu=V((.25,-.15,.95)).normalized(); PEN.hide_render=s=='nod'; PEN.location=V((p_.x,p_.y,TZ+.003)); PEN.rotation_mode='QUATERNION'; PEN.rotation_quaternion=V((0,0,1)).rotation_difference(pu)
            if not(s=='c' and 9.3<t<11.0): u_=grip(dok,'R',PEN.location+pu*.045,(-.35,-.90,-.10),(.25,-.15,.95),.005,(.6,.4,-.7),45,None,(1,.75,.45,.0)); 
        OB[dn].location=(.62,.06,TZ+.002)
    if s=='c':    # терапевт «слухає» милицю, не підводячи очей
        a=ss(9.3,9.8,t)*(1-ss(10.75,11.0,t)); cp=CR[1][0].matrix_world@V((0,0,.76)); dok.rot('spine05','Y',-14*a); dok.rot('spine03','Y',-10*a); hp=V((.60,.10,TZ+.06)).lerp(cp+V((.026,0,0)),a)
        PEN.hide_render=PEN.hide_render or a>.02; w_=hp+V((.10,.05,.02)); q0={x.name:x.matrix_basis.copy() for x in dok.P}
        for _ in range(3 if a>.02 else 0):
          for x in dok.P: x.matrix_basis=q0[x.name]
          dok.up(); dok.arm('R',w_,(-.5,.6,-.6)); dok.hand('R',V((-1,-.30,-.05)),V((0,-.1,1)),50); dok.curl('R',{2:(10,14,10),3:(14,18,12),4:(24,28,16),5:(30,34,18)}); dok.thumb('R',.9,.8,.45,0); tp_=dok.W((dok.P['finger2-3.R'].tail+dok.P['finger1-3.R'].tail)/2); w_=w_+(hp-tp_)
        if a>.02: hp=dok.W((dok.P['finger2-3.R'].tail+dok.P['finger1-3.R'].tail)/2).lerp(cp+V((.026,0,0)),.0); pass
        SDK.hide_render=STB.hide_render=False; SDK.location=hp+V((-.012,0,0)); SDK.rotation_euler=(0,math.pi/2,0)
        nk=dok.W(dok.P['neck02'].head); A_=hp+V((.012,0,0)); P_=[A_,A_+V((.06,.02,-.05)),nk+V((-.05,-.20,-.34)),nk+V((-.055,-.14,-.12)),nk+V((-.06,-.04,.0))]; Q_=[]
        for i_ in range(len(P_)-1):
            a0,b0,c0_,d0=P_[max(0,i_-1)],P_[i_],P_[i_+1],P_[min(len(P_)-1,i_+2)]
            for k__ in range(6): v=k__/6; Q_.append(.5*((2*b0)+(c0_-a0)*v+(2*a0-5*b0+4*c0_-d0)*v*v+(3*b0-a0-3*c0_+d0)*v**3))
        Q_.append(P_[-1]); co=[]
        old=STB.data; STB.data=None if 0 else old; new=bones.tube(Q_,.0042,tubm,'stb2'); me=new.data; STB.data=me; bpy.data.objects.remove(new); STB.matrix_world=Matrix(); bpy.data.meshes.remove(old) if old.users==0 else None
        DD.update(frown=.5,brow=.3*a,squint=.3*a); dok.rot('head','X',5*max(0,math.sin((t-10.0)*9))*ss(9.95,10.0,t)*(1-ss(10.7,10.8,t)))
    if s in('s0','s1','s2'):
        z=TZ+.003+(.14*(1-min(1,u/.10)**2) if u<.10 else 0)+.20*ss(.42,.85,u); hammer(z,dok,(.60,.085)); OB[dn if u<.10 else dn+1].location=(.62,.06+.076*dn,TZ+.002); 
        dok.arm('L',V((.98,.12,TZ+.035)),(.8,.4,-.5))
    # герой
    HE=hl.W((hl.P['eye.L'].head+hl.P['eye.R'].head)/2); SK=skh.matrix_world@V((0,-.08,.09)); F=dict(brow=.6,frown=.2,press=.1); lk=V((.70,.55,1.25)); hh=.55; bl=max(pulse(t,1.2,.1),pulse(t,4.2,.1),pulse(t,6.1,.1),pulse(t,9.6,.1),pulse(t,13.2,.1),pulse(t,16.9,.1),pulse(t,19.6,.1))
    if s=='a': lk=V((-1.2,.72,1.6)) if t<0 else V((.70,.55,1.25)); F.update(smile=.45,brow=.8,jaw=.06+.10*max(0,math.sin(t*10))*(.5<t<1.9))
    if s=='nod': lk=SK; F.update(smile=.9,cheek=.5,brow=.8); hl.rot('head','X',10*max(0,math.sin((t-4.3)*8))*(4.3<t<5.1))
    if s=='b': F.update(wide=1.2*ss(6.4,6.6,t),jaw=.05+.3*ss(6.45,6.65,t),brow=1.0); hl.rot('spine03','Y',9*ss(6.35,6.7,t))
    if s=='c': q=ss(9.9,10.2,t); lk=V((.70,.55,1.25)).lerp(CR[1][0].matrix_world@V((0,0,.98)),q); F.update(brow=1.0,browO=.5*q,frown=.5,jaw=.08*q)
    lh=V((-.42,-.60,1.10))
    if s=='read': q=ss(13.7,14.0,t); lk=lh.lerp(V((.4,-2.4,1.62)),q); F.update(brow=.9,frown=.7*q,puff=.8*pulse(t,14.6,.3),shrug=.5*q)
    if s=='turn': q=ss(15.95,16.5,t); lk=V((.4,-2.4,1.62)).lerp(SK,q); hh=.5+.12*q; F.update(brow=.7+.6*q,wide=1.2*ss(16.45,16.6,t),jaw=.22*ss(16.45,16.6,t))
    if s=='two':
        lk=SK.lerp(V((.3,-2.3,1.55)),ss(20.3,20.6,t)); hh=.62-.2*ss(20.3,20.6,t); w_=ss(21.12,21.2,t); F.update(brow=1.1,wide=.8*(1-w_),jaw=.16*ss(19.7,19.8,t)*(1-ss(20.3,20.6,t)),frown=.9*w_,shrug=.6*w_,press=.3*w_); bl=max(bl,pulse(t,21.22,.16)*1.2,pulse(t,22.2,.12))
    hl.look(lk,hh); F['blink']=bl; hl.face(**F)
    dok.look(dl,.55); DD['blink']=pulse(t,1.6,.1)+pulse(t,7.0,.1)+pulse(t,10.3,.1); dok.face(**DD)
    # скелет
    tn=ss(18.95,19.35,t) if s=='two' else 0; hdv=(hl.r.location-V((SX,SY,0))); ya=math.degrees(math.atan2(hdv.x,-hdv.y))-28; skh.rotation_euler=(0,0,math.radians(lerp(0,ya*.85,tn)+(1.5*math.sin(t*30)*math.exp(-max(0,t-19.35)*6) if t>19.35 else 0)-lerp(0,ya*.85,ss(20.4,20.7,t)) if s=='two' else 0)); jo=ss(19.55,19.62,t)*(1-ss(20.4,20.5,t)) if s=='two' else 0; skj.rotation_euler=(math.radians(15*jo+2.5*math.exp(-max(0,t-19.62)*8)*math.sin(max(0,t-19.62)*40)*(jo>0)),0,0)
    # пов'язка, гіпс
    bpy.context.view_layer.update(); BND.matrix_world=hl.r.matrix_world@hd_.matrix@hb; HDC.matrix_world=BND.matrix_world@HDI
    lb=hl.P['lowerleg01.L']; fb=hl.P['foot.L']; cast.matrix_world=hl.r.matrix_world@lb.matrix@lb.bone.matrix_local.inverted()@CM; ft.matrix_world=hl.r.matrix_world@fb.matrix@fb.bone.matrix_local.inverted()@FM
    SKD.hide_render=t<15.3
    HDC.hide_render=not(s=='two' and t>=21.2)
    if s=='two' and 20.35<t<22.4:    # рука зі штампом з-за кадру
        ex=1.0*(1-ss(20.4,20.95,t))+1.0*ss(21.65,22.3,t); n__=V((HDC.matrix_world.to_3x3()@V((0,0,0)))); c=BND.matrix_world@V((0,eL.y-.098,eL.z+.063)); fw=(BND.matrix_world.to_3x3()@V((0,-1,0))).normalized(); a=ss(20.9,21.2,t)*(1-ss(21.32,21.7,t)); p=c+fw*.004; far=c+fw*.12+V((.42+ex,-.06,-.30)); q_=far.lerp(p,a**.7 if t<21.25 else a); STP.hide_render=False; STP.location=q_; STP.rotation_mode='QUATERNION'; STP.rotation_quaternion=V((0,0,1)).rotation_difference(fw)
        dk_=D3[1]; dk_.r.location=(-.075+ex,-.17,.012*abs(math.sin(t*9))*(ex>.02)); dk_.r.rotation_euler=(0,0,math.radians(-100)); bpy.context.view_layer.update(); dk_.P['root'].bone; 
        for b in dk_.P: b.matrix_basis=Matrix()
        dk_.up(); dk_.hang(.12); dk_.rot('spine03','X',9); gp=q_+fw*.062; grip(dk_,'R',gp,Ri(dk_,V((-1,.05,.12))),Ri(dk_,fw),.012,(.7,.2,-.6),60,None,(1,.6,.7,0))
        for o in dk_.meshes: o.hide_render=False
    else:
        STP.rotation_mode='XYZ'; STP.rotation_euler=(0,0,0); D3[1].r.location=(.71,.62,DZ[1]); D3[1].r.rotation_euler=(0,0,0)
    bpy.context.view_layer.update(); mo=hl.W((hl.P['oris05'].head+hl.P['oris01'].head)/2); R3_=hl.r.matrix_world.to_3x3()@hl.P['head'].matrix.to_3x3()@hl.P['head'].bone.matrix_local.to_3x3().inverted(); fd=R3_@V((0,-1,0)); fd.z=0; fd.normalize(); ff=max(0,t-15.45); PV.hide_render=not(s in('read','turn') or s=='two' and False)
    PV.location=mo+fd*.020+V((.05*ff,0,-.142-3.2*ff*ff)); PV.rotation_euler=(math.radians(4+3*math.sin(t*2.3)+60*ff),0,math.atan2(fd.x,-fd.y)+math.pi)
    _b.hide_render=STP.hide_render
    # камери
    if s in('a','b','c'): shot((lerp(.02,.05,k),lerp(-2.95,-2.80,k),1.42),(.12,.1,1.06),30,(0,.2,1.2),4.5)
    elif s in('s0','s1','s2'): shot((.60,-.42,1.34),(.61,.045,TZ),40,(.6,.03,TZ),6)
    elif s=='nod': shot((-1.95,-1.05,1.56),(-.88,.50,1.40),34,(-.8,.45,1.5),4)
    elif s=='read': shot((-.20,-1.62,1.50),HE+V((.0,0,-.16)),lerp(46,49,k),hl.eyept(),4)
    elif s=='turn': shot((.18,-.86,1.60),HE+V((-.02,0,-.03)),lerp(46,50,k),hl.eyept(),2.6)
    elif s=='skull': f3=root.matrix_world.to_3x3()@V((.10,-1,0)); c=skh.matrix_world@V((0,-.04,.085)); shot(c+f3*lerp(.95,.60,ss(0,.8,k))+V((0,0,.02)),c,48,c+f3*.05,3.2)
    else: shot((.06,-1.62,1.56),(-.80,.42,1.40),lerp(41,43,k),(-.6,.15,1.6),4)
    for o in hl.meshes+[BND,cast,ft]+CR[0][1]+CR[1][1]: o.hide_render=s in('s0','s1','s2','skull')
    if HDC and s!='two': HDC.hide_render=True
lb_,fb_=hl.P['lowerleg01.L'],hl.P['foot.L']; hl.reset(); CM=lb_.bone.matrix_local@lb_.matrix.inverted()@gm; FM=fb_.bone.matrix_local@fb_.matrix.inverted()@fm_; DZ=[h.r.location.z for h in D3]
if __name__=='__main__': run(scene,SHOTS,DUR)
