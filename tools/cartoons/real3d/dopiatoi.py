# «До п'ятої», 23 с. S=… FR=a,b STEP=2 python dopiatoi.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
from mathutils import Matrix
sc,M=start('cast6'); rnd=random.Random(12); DUR=23.
import flora; from flora import needle,branch,tree,inst
wal=mat('wal',(.50,.30,.26),.9); wh=mat('wh',(.80,.79,.75),.5); wood=mat('wd',(.30,.16,.075),.42,coat=.25); fl=mat('flr',(.30,.18,.10),.4,coat=.2); blk=mat('blk',(.02,.02,.022),.45); met=mat('met',(.62,.60,.55),.25,met=.9); gold=mat('gold',(.9,.55,.12),.25,met=.9); cloth_=mat('tcl',(.82,.80,.74),.9); red=mat('red',(.58,.04,.04),.4); grn=mat('grn',(.10,.30,.10),.6); bark=mat('bark',(.16,.09,.05),.9); flora.BK[0]=bark; plate=mat('plate',(.86,.86,.83),.25,coat=.4); night=mat('night',(.012,.018,.05),.9,e=1.)
def B(x0,x1,y0,y1,z0,z1,m,bv=0):
    o=obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
    if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
    return o
YB=1.55; DX0,DX1,DH=.42,1.26,2.03
B(-2.4,DX0,YB,YB+.14,0,2.6,wal); B(DX1,2.4,YB,YB+.14,0,2.6,wal); B(DX0,DX1,YB,YB+.14,DH,2.6,wal); B(-2.4,2.4,-4,YB,-.03,0,fl); B(-2.4,2.4,-4,YB,2.6,2.63,wh)
for q in(-1,1): B(q*2.4-.02,q*2.4+.02,-4,YB,0,2.6,wal)
B(-2.4,2.4,-4.03,-4,0,2.6,wal); B(-1.6,-.2,-3.98,-3.60,0,1.9,wood); B(-1.55,-.25,-3.60,-3.59,1.0,1.85,mat('srv',(.35,.45,.55),.1)); B(.2,1.9,-3.99,-3.96,.2,2.3,mat('kylw',(.36,.07,.07),.95)); B(-2.4,DX0-.07,YB-.02,YB,0,.10,wood); B(DX1+.07,2.4,YB-.02,YB,0,.10,wood)
for a,b,c,d in((DX0-.07,DX0,0,DH+.07),(DX1,DX1+.07,0,DH+.07),(DX0,DX1,DH,DH+.07)): B(a,b,YB-.025,YB+.0,c,d,wood)
for i in range(24): x=-2.38+i*.2; B(x-.005,x+.005,YB-.003,YB,.10,2.6,mat('st%d'%i,(.62,.42,.30),.9)) if not(DX0-.08<x<DX1+.08) else None
WD=[o for o in sc.collection.objects if o.type=='MESH' and o.location.y>YB-.05 and o.location.x>.30]
# двері на завісах (права сторона), під'їзд за ними
door=B(DX0+.004,DX1-.004,-.022,.022,.008,DH-.006,mat('dr',(.22,.10,.05),.5,coat=.2)); me=door.data; hx=(DX1-DX0)/2-.004; 
for v in me.vertices: v.co.x-=hx
door.location=(DX1-.004,YB+.03,.008); WD+=[door]
def on_door(o,x,y,z): o.parent=door; o.location=(x,y,z); WD.append(o); return o
for z0,z1 in((.18,.92),(1.08,1.86)): on_door(obj(box('pn',.56,.014,z1-z0,wood)),-.42,-.026,z0).modifiers.new('b','BEVEL').width=.006
on_door(obj(box('zm',.05,.02,.17,met)),-.77,-.03,.93); hn=on_door(obj(lathe('hn',[(0,0),(.010,0),(.010,.11),(0,.11)],[met],K=14)),-.77,-.065,1.05); hn.rotation_euler=(0,math.pi/2,0)
B(DX0-.6,DX1+.6,YB+2.4,YB+2.44,0,2.6,mat('pd',(.30,.42,.36),.8)); B(DX0-.6,DX1+.6,YB+.14,YB+2.44,-.03,0,mat('pf',(.35,.35,.34),.7)); [B(DX0-.6+q*2.0-.02,DX0-.6+q*2.0+.02,YB+.14,YB+2.44,0,2.6,bpy.data.materials['pd']) for q in(0,1.02)]; LD=area((.84,YB+.9,2.3),(.84,YB,1.0),.7,.4,0,(.55,.72,1.))
# годинник над дверима
CK=V((.84,YB-.03,2.31)); o=obj(lathe('ck',[(0,-.02),(.185,-.02),(.185,.025),(.165,.025),(.165,.008),(0,.008)],[wood],K=48),CK); o.rotation_euler=(math.pi/2,0,0)
_a=[(math.cos(TAU*i/64),math.sin(TAU*i/64)) for i in range(64)]; obj(mesh('cf',[(.164*x,0,.164*z) for x,z in _a],[tuple(range(64))],[mat('cf',im='clock',r=.5,e=.25)],uv=[[(.5+.46*x,.5+.46*z) for x,z in _a]]),CK+V((0,-.012,0)))
def hand_(n,l,w): return obj(mesh(n,[(-w,0,-.02),(w,0,-.02),(w*.6,0,l),(-w*.6,0,l)],[(0,1,2,3)],[blk]),CK+V((0,-.018,0)))
hh_,mh_=hand_('hh',.080,.0065),hand_('mh',.128,.0045); mh_.location.y-=.003
# вікно з ніччю ліворуч і ялинка
B(-2.0,-1.2,YB-.012,YB-.002,1.0,2.15,night); 
for a in((-2.05,-2.0,.95,2.2),(-1.2,-1.15,.95,2.2),(-2.0,-1.2,2.15,2.2),(-2.0,-1.2,.95,1.0),(-1.62,-1.58,1.0,2.15)): B(a[0],a[1],YB-.04,YB,a[2],a[3],wh)
lw=mat('lw',(1,.65,.28),.5,e=5)
for i in range(12): x,z=rnd.uniform(-1.95,-1.25),rnd.uniform(1.05,2.1); B(x-.013,x+.013,YB-.016,YB-.013,z-.017,z+.017,lw)
spr=needle('spr',(.030,.115,.055)); BR=[branch('brs%d'%i,spr,13,.050,.0034,i) for i in range(3)]; T=tree('TT',1.75,.52,BR,.11,10,.16,2); EL=V((-.42,1.12,.16)); inst(T,EL,.3); obj(lathe('el',[(0,0),(.11,0),(.14,.17),(.125,.17),(.12,.15),(0,.15)],[red],K=30),(EL.x,EL.y,0))
bl=[mat('bl%d'%i,c,.4,e=8) for i,c in enumerate([(1,.2,.08),(1,.7,.12),(.15,.8,.25),(.25,.45,1)])]
for i in range(60): a=i*2.2; z=.30+i*.0255; r_=.50*(1-(z-.16)/1.76)+.012; obj(lathe('bu',[(0,-.008),(.009,0),(0,.010)],[bl[i%4]],K=8),(EL.x+r_*math.cos(a),EL.y+r_*math.sin(a),EL.z+z))
for i in range(14): a=i*2.9+.5; z=.32+i*.095; r_=.50*(1-(z-.16)/1.76); obj(lathe('kul',[(0,-.03)]+[(.030*math.cos(b),.030*math.sin(b)) for b in(-1,-.5,0,.5,1)]+[(0,.032)],[red if i%2 else gold],K=18),(EL.x+r_*math.cos(a),EL.y+r_*math.sin(a),EL.z+z-.03))
# стіл
TY,TZ=-.42,.76; B(-1.0,1.0,TY-.40,TY+.40,TZ-.03,TZ,cloth_,.006); 
for y in(TY-.402,TY+.402):
    vs=[];N=60
    for j in range(2):
        for i in range(N+1): vs.append((lerp(-1.0,1.0,i/N),y+(.012*math.sin(i*.9) if j==0 else 0)*(1 if y<TY else -1),TZ-.30 if j==0 else TZ-.004))
    obj(mesh('sk',vs,[(i,i+1,N+2+i,N+1+i) for i in range(N)],[cloth_],sm=True)).modifiers.new('s','SOLIDIFY').thickness=.003
for x in(-.9,.9):
    for y in(TY-.32,TY+.32): B(x-.025,x+.025,y-.025,y+.025,0,TZ-.03,wood)
def bowl(x,y,r,h,col,n=60):
    obj(lathe('bw',[(0,0),(r*.5,0),(r,h),(r*.96,h),(r*.48,.008),(0,.008)],[plate],K=40),(x,y,TZ)); q=random.Random(int(x*100)+n)
    for i in range(n): a=q.uniform(0,TAU); d=r*.86*math.sqrt(q.random()); s_=q.uniform(.007,.012); o=obj(box('ol',s_,s_,s_,q.choice(col)),(x+d*math.cos(a),y+d*math.sin(a),TZ+h*.72+.035*(1-(d/r)**2)+q.uniform(-.004,.004))); o.rotation_euler=(q.uniform(0,3),q.uniform(0,3),q.uniform(0,3))
    obj(lathe('bf',[(r*.82,h*.7),(r*.5,h*.7+.030),(0,h*.7+.040)],[mat('bfm%d'%int(x*100+500),(.80,.74,.55),.7)],K=30),(x,y,TZ-.004))
ol=[mat('o%d'%i,c,.6) for i,c in enumerate([(.85,.80,.60),(.75,.28,.04),(.18,.42,.08),(.80,.42,.34),(.88,.85,.72)])]; bowl(.0,TY-.02,.145,.085,ol,170); bowl(-.62,TY+.08,.10,.05,[mat('ho',(.45,.12,.05),.5),mat('ho2',(.62,.20,.10),.5)],60); bowl(.62,TY+.10,.10,.05,[mat('mn',(.95,.42,.03),.5)],1)
for i in range(7): a=i*TAU/6; obj(lathe('mand',[(0,-.028),(.022,-.02),(.032,0),(.022,.020),(0,.026)],[bpy.data.materials['mn']],K=18),(.62+(.045*math.cos(a) if i<6 else 0),TY+.10+(.045*math.sin(a) if i<6 else 0),TZ+.060+(.045 if i==6 else 0)))
bt=mat('bot',(.02,.09,.03),.08,coat=.5); obj(lathe('sham',[(0,0),(.043,0),(.045,.01),(.045,.16),(.030,.215),(.016,.25),(.015,.30),(.017,.302),(.017,.312),(0,.312)],[bt,gold],lambda j,i:1 if j>4 else 0,K=36),(-.27,TY+.14,TZ))
for x in(-.74,-.25,.27,.76): obj(lathe('tar',[(0,0),(.06,0),(.10,.012),(.098,.014),(.055,.004),(0,.004)],[plate],K=36),(x,TY-.20,TZ))
def glass():
    g=mat('gl_',(.95,.97,1),.03); p=g.node_tree.nodes['Principled BSDF'].inputs; p['Alpha'].default_value=.16; p['Specular IOR Level'].default_value=.8
    o=obj(lathe('kel',[(0,0),(.030,0),(.030,.002),(.004,.006),(.0035,.085),(.017,.105),(.024,.15),(.0225,.205),(.0215,.205),(.0230,.15),(.016,.107),(0,.092)],[g],K=30)); w=obj(lathe('vin',[(0,.094),(.015,.108),(.0222,.15),(.0222,.170),(0,.170)],[mat('vinm',(.95,.72,.25),.05)],K=26)); w.parent=o; return o,w
# телефон
tel=B(-.040,.040,-.0045,.0045,0,.163,blk,.004); ts=obj(quad('tls',.074,.151,mat('tlm',im='tel',r=.2,e=1.4)),(0,0,0),math.pi); ts.parent=tel; ts.location=(0,-.0052,.0815)
# світло
LM=area((0,-.5,2.5),(0,-.2,1),1.0,.7,46,(1,.84,.62)); LF=area((-1.2,-2.9,2.1),(0,0,1.2),1.0,.8,30,(1,.90,.78)); area((1.9,-1.2,1.9),(.3,.3,1.2),.5,.9,10,(1,.75,.55)); Z.BG[0].default_value=(.6,.55,.6,1); Z.BG[1].default_value=.05
# герої: господиня й троє гостей
sus=Human('sus',(0,.32,0),0); did=Human('did',(-.72,.30,0),8); tat=Human('tato',(.72,.30,0),-8); pro=Human('prod',(-1.25,.10,0),14); ALL=[sus,did,tat,pro]
HAT={h.nm:[o for o in h.meshes if any(x in o.name for x in('cap','cloche'))] for h in ALL}
ph_=[o for o in bpy.data.objects if o.name.startswith('prod.') and 'cloche' in o.name][0]; ph_.data.materials.clear(); ph_.data.materials.append(knit('kp',(.88,.82,.75),(.50,.05,.07))); POM=pompon(pro,ph_,mat('pomm',(.62,.06,.08),.95))
GL=[glass() for _ in ALL]
def relax(h,o=.12):
    h.legs(6); h.hang(o)
    for q in 'LR': h.curl(q,{2:(5,8,6),3:(7,10,7),4:(9,12,8),5:(10,12,8)}); h.thumb(q,1,.92,.22,.30)
for h in ALL: relax(h); h.keep(); h.auto=True
def place(h,x,y,yaw): h.r.location=(x,y,0); h.r.rotation_euler=(0,0,math.radians(yaw)); bpy.context.view_layer.update()
Ri=lambda h,v:h.r.matrix_world.to_3x3().inverted()@V(v)
def mid(h,b): return h.W(h.P[b].head)
SHOTS=[(0,'toast'),(2.4,'ck1'),(3.6,'tired'),(6.2,'tel'),(7.6,'sit'),(9.0,'ck2'),(10.2,'row'),(13.4,'sf'),(14.6,'ck3'),(15.8,'open'),(17.6,'cry'),(19.0,'back')]
def walk(t):      # кроки до столу
    k_=ss(19.12,19.25,t)*(1-ss(20.1,20.3,t)); sv=math.sin((t-19.12)*13)*k_; tat.r.location.z=.012*abs(sv)
    for q,g in(('L',1),('R',-1)): tat.rot('upperleg01.'+q,'X',-16*sv*g); tat.rot('lowerleg01.'+q,'X',14*max(0,sv*g))
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0; A=s in('toast','ck1','tired','tel','sit','ck2'); late=t>=3.6
    # години: 0:00 -> 2:40 -> 4:55 -> 5:00
    m=lerp(0,160,ss(.12,1.05,u)) if s=='ck1' else lerp(165,295,ss(.12,1.05,u)) if s=='ck2' else (299 if u<.42 else 300+.22*math.exp(-(u-.42)*9)*math.sin((u-.42)*50)) if s=='ck3' else 0 if t<2.4 else 162 if t<9 else 296 if t<14.6 else 300
    mh_.rotation_euler=(0,(m%60)/60*TAU,0); hh_.rotation_euler=(0,(m/720)*TAU,0)
    if A: place(sus,.10,.34,-2); place(did,-.44,.32,6); place(tat,.62,.32,-10); place(pro,-.98,.26,14)
    else: place(sus,.50,.98,150); place(tat,1.02,.84,180); place(did,.70,.10,174); place(pro,1.34,.14,186)
    if s=='back': place(tat,lerp(1.02,.02,ss(19.42,20.15,t)),lerp(lerp(.84,.48,ss(19.12,19.5,t)),.20,ss(19.85,20.3,t)),lerp(180,360,ss(19.15,19.75,t)))
    if s=='sit':
        for h in(did,tat,pro): h.r.rotation_euler.z+=math.radians(24)
        bpy.context.view_layer.update()
    if s=='tel': place(tat,.14,.34,-4)
    for h in ALL: h.reset()
    op=ss(15.95,16.6,t) if not A else 0; door.rotation_euler=(0,0,math.radians(-96*op)); LD.data.energy=26*op; LR.data.energy=0 if A or s=='back' else 16
    for o in did.meshes: o.hide_render=s=='back'      # дід уже пішов
    for h in(did,tat,pro):
        for o in HAT[h.nm]: o.hide_render=A or (h is did and s=='back')
    for g,w in GL: g.hide_render=w.hide_render=not A or s=='tel'
    tel.hide_render=ts.hide_render=s!='tel'
    F={h.nm:dict(brow=.1,press=.1) for h in ALL}; lk={h.nm:V((0,-2,1.5)) for h in ALL}; hd={h.nm:.5 for h in ALL}; bk={h.nm:pulse(t,1.0+j*.35,.1) for j,h in enumerate(ALL)}
    sw=lambda j,a=1:a*math.sin(t*1.5+j*1.7)
    if A:
        e=ss(3.6,4.2,t) if s!='toast' and s!='ck1' else 0; up=(1-e)*(ss(.0,.5,t)); 
        for j,h in enumerate(ALL):
            g,w=GL[j]; x=h.r.location.x; q='R' if j!=1 else 'L'; c=V((x+(.02 if q=='R' else -.02),TY+.42,1.12)).lerp(V((x*.80+(-.10 if q=='R' else .10),TY+.36,1.36+.010*math.sin(t*9+j))),up)
            u_=grip(h,q,c,Ri(h,((.72 if q=='R' else -.72),-.68,.05)),Ri(h,(.0,.02,1)),.012,(.6,.3,-.8),48); g.location=c-u_*.055; g.rotation_mode='QUATERNION'; g.rotation_quaternion=V((0,0,1)).rotation_difference(u_)
            h.rot('spine03','X',2+9*e+.8*sw(j)*e+.3*sw(j)); h.rot('spine03','Y',5*e*(-1)**j)
        if s in('toast','ck1'):
            for n in F: F[n].update(smile=1.1,cheek=.6,brow=.5,jaw=.12); 
            for h in ALL: lk[h.nm]=V((0,TY+.30,1.55))
        else:
            y1=pulse(t,4.9,.7); y2=pulse(t,5.4,.6)
            F['did'].update(blinkX=0,jaw=.75*y1,brow=.6*y1,squint=.6*y1); F['prod'].update(jaw=0,frown=.4,press=.3); F['tato'].update(brow=.6,frown=.5); F['sus'].update(smile=.45,brow=.7,press=.3); F['did'].pop('blinkX')
            bk['did']=max(.55,y1); bk['prod']=.62+.38*max(0,math.sin(t*1.1)); bk['sus']=.45+.55*pulse(t,5.7,.35); bk['tato']=.35
            for h in ALL: lk[h.nm]=V((h.r.location.x*.7,-1.0,1.0)); hd[h.nm]=.6
            if s=='sit': 
                for h in ALL: lk[h.nm]=V((h.r.location.x+1.3,-.15,2.05)) if h is not sus else V((0,-1,.9)); hd[h.nm]=.5
                F['tato'].update(frown=.9,brow=1.0); F['sus'].update(smile=.0,frown=.7); bk['tato']=pulse(t,8.4,.2); bk['did']=.4
            if s=='tired' and t>5.3: e5=ss(5.3,5.7,t); lk['tato']=lk['tato'].lerp(V((1.9,-.25,1.35)),e5); bk['tato']=.35*(1-e5); F['tato'].update(brow=.9,frown=0,smile=.4)
    else:
        for j,h in enumerate((did,tat,pro)):     # сплять стоячи, гойдаються разом
            w_=0 if (h is tat and t>18.9) else 1; a=math.sin(t*1.6+.25*j); h.rot('spine03','X',(9+2*a)*w_); h.rot('spine03','Y',3.5*a*w_); bk[h.nm]=w_; hd[h.nm]=.75; f=h.r.matrix_world.to_3x3()@V((0,-1,0)); lk[h.nm]=mid(h,'head')+f*.6+V((0,0,-.38)); F[h.nm].update(jaw=.10+.08*max(0,a),press=0,brow=.0)
        ck=CK; 
        if s in('row','sf','ck3'): lk['sus']=CK; F['sus'].update(wide=.9,brow=.7,press=.5,frown=.3,stretch=.2); hd['sus']=.6
        if s in('open','cry'): 
            q=ss(16.6,17.0,t); lk['sus']=V((.84,YB+1.0,1.45)) if s=='open' else V((1.7,2.2,1.72)); F['sus'].update(smile=1.2*q,cheek=.7*q,brow=1.1*q,browO=0,jaw=.12*q,shrug=.4*q,squint=.35*q); bk['sus']=pulse(t,18.4,.25)*1.2
        if s!='back': kn=V((DX0+.085,YB-.045,1.05)).lerp(V((.42,1.36,1.02)),op); sus.arm('L',kn+V((-.05,-.115,.01)),(.6,.4,-.7)); sus.hand('L',Ri(sus,(.45,.89,.0)),Ri(sus,(0,0,1)),50); cu_=1-.6*op; sus.curl('L',{2:(38*cu_,48*cu_,28*cu_),3:(40*cu_,50*cu_,28*cu_),4:(42*cu_,50*cu_,28*cu_),5:(44*cu_,50*cu_,28*cu_)}); sus.thumb('L',1,.6,.7*cu_,0); Z.miss=max(Z.miss,sus.miss)
        if s=='back':
            place(sus,.50,1.02,-14-14*ss(20.2,20.6,t)); sus.reset(); d1=ss(20.3,20.7,t); lk['sus']=V((.3,.2,1.4)); F['sus'].update(smile=1.0*(1-d1),cheek=.6*(1-d1),brow=1.0,frown=1.0*d1,jaw=.05+.12*d1,shrug=.6*d1); bk['sus']=pulse(t,20.0,.1)+pulse(t,21.6,.3)*1.2; hd['sus']=.45
            fk0=V((-.17,TY+.31,TZ+.012)); q=ss(20.05,20.4,t); e=ss(20.45,20.85,t); mo=ss(21.15,21.65,t); dn_=V((-.15,-.45,-.88)).normalized(); up_=V((-.12,.80,.55)).normalized()
            tat.rot('spine05','X',(16*q)*(1-.6*mo)); tat.rot('spine03','X',14*q*(1-.4*mo)); tat.look(V((0,TY,TZ+.08)),.5)
            MO=tat.W((tat.P['oris05'].head+tat.P['oris01'].head)/2); ax=dn_.lerp(up_,mo).normalized(); a0=fk0+V((0,0,.035)); c=a0.lerp(V((.04,TY+.10,TZ+.20)),e).lerp(MO-ax*.135+V((0,-.012,0)),mo)
            if q>0: grip(tat,'R',tat.rest_r.lerp(c,q),Ri(tat,V((0,-.3,-1)).lerp(V((.45,-.85,-.15)),q).lerp(V((.75,.35,.15)),mo)),Ri(tat,(.2,-.2,1)),.006,(.6,.3,-.8),50)
            if q<1: fork.location=fk0; fork.rotation_euler=(math.pi/2-.05,0,.3); fork.rotation_mode='XYZ'
            else: fork.location=c; fork.rotation_mode='QUATERNION'; fork.rotation_quaternion=V((0,0,1)).rotation_difference(ax)
            tat.reset(); walk(t); tat.rot('spine05','X',(16*q)*(1-.6*mo)); tat.rot('spine03','X',14*q*(1-.4*mo))
            if q>0: grip(tat,'R',tat.rest_r.lerp(c,q),Ri(tat,V((0,-.3,-1)).lerp(V((.45,-.85,-.15)),q).lerp(V((.75,.35,.15)),mo)),Ri(tat,(.2,-.2,1)),.006,(.6,.3,-.8),50)
            lk['tato']=V((.8,-.6,1.55)).lerp(V((0,TY,TZ+.08)),ss(19.4,19.9,t)); F['tato'].update(brow=.7,browO=.3,smile=.8*ss(19.9,20.3,t),cheek=.4,jaw=.10*(math.sin(t*14)>0)*(t>21.6)); bk['tato']=pulse(t,19.15,.12)+pulse(t,19.45,.1); hd['tato']=.5
            sus.rot('clavicle.L','Y',0)
    fork.hide_render=s!='back'
    if s=='tel':
        c=V((.03,-.08,1.26)); u_=grip(tat,'R',c,Ri(tat,(.80,-.55,.15)),Ri(tat,(-.05,-.25,1)),.022,(.6,.3,-.8),50)
        for o in(tel,ts): o.hide_render=False
        tel.rotation_euler=(-.25,0,math.pi+.10); tel.location=c+V((-.020,.012,-.026))
    for h in ALL: h.look(lk[h.nm],hd[h.nm]); F[h.nm]['blink']=min(1,bk[h.nm]); h.face(**F[h.nm])
    POM().hide_render=A
    if s in('toast','tired','sit'): shot((lerp(-.10,-.05,k),lerp(-3.25,-3.10,k),1.50),(-.14,0,1.22),32,(0,.2,1.4),4)
    elif s[:2]=='ck': shot((.80,.42,2.24),CK,lerp(45,50,k),CK,5.6)
    elif s=='tel': shot((.07,.20,1.52),(.045,-.10,1.27),34,(.03,-.08,1.27),4)
    elif s=='row': shot((lerp(.92,.88,k),lerp(2.75,2.62,k),1.52),(.84,.5,1.24),30,(.7,.86,1.5),4.5)
    elif s=='sf': shot((.86,1.62,1.42),mid(sus,'head')+V((0,.02,.03)),lerp(40,45,k),sus.eyept(),2.6)
    elif s=='open': shot((.80,lerp(3.55,3.35,k),1.46),(.84,.9,1.20),34,(.7,.9,1.5),4.5)
    elif s=='cry': shot((.86,1.62,1.42),mid(sus,'head')+V((0,.02,.03)),lerp(42,47,k),sus.eyept(),2.4)
    else: shot((lerp(.0,.08,k),-2.35,1.50),(.38,.35,1.20),29,(.2,.3,1.4),4)
    for h in ALL:
        for o in h.meshes: 
            o.visible_camera=not(s[:2]=='ck' or (s in('cry','sf') and h is not sus) or s=='tel' and h is not tat)
    for o in WD: o.hide_render=s in('row','sf','cry')
    for o in sls: o.hide_render=s!='cry' or t<17.9
    if s=='cry':
        for j,o in enumerate(sls): e=sus.P['eye.'+'LR'[j]].tail; uu=min(1,max(0,(t-17.9-.12*j)/1.1)); o.location=sus.W(e+V((0,-.010+.006*uu,-.016-.050*uu)))
fork=obj(lathe('fork',[(0,-.06),(.0035,-.055),(.0025,.05),(.007,.075),(.0085,.11),(.004,.13),(0,.13)],[met],K=10)); fork.scale=(1,.4,1)
tr=mat('tear',(.85,.93,1),.02); tr.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.6; sls=[obj(lathe('tr',[(0,-.005),(.0035,-.002),(.003,.002),(0,.008)],[tr],K=12)) for _ in(0,1)]
LR=area((1.0,2.1,2.0),(.9,.4,1.2),.8,.5,0,(1,.88,.74)); tat.rest_r=V((.2,.2,.8))
if __name__=='__main__': run(scene,SHOTS,DUR)
