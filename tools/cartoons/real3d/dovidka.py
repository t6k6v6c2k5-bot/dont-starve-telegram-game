# «Довідка», 40 с. S=… FR=a,b STEP=2 python dovidka.py <тека> семпли ширина висота
import bpy,os,sys,math,random,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
S=os.environ['S']; out,smp,W,HH=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
bpy.ops.wm.open_mainfile(filepath=S+'/test/cast2.blend'); sc=bpy.context.scene
import kit; from kit import *
kit.init(sc); M=bpy.data.materials; rnd=random.Random(3)
def lerp(a,b,k): return a+(b-a)*k
YW=-.60; ZC=1.05
# --- матеріали
wall=mat('wall',(.80,.80,.74),.85); green=mat('green',(.30,.46,.38),.55); wood=mat('wood',(.20,.095,.04),.42,coat=.2); fl=mat('floor',r=.35,im='floor',uv=.7); met=mat('met',(.55,.56,.58),.3,met=.8); black=mat('blk',(.03,.03,.035),.4); paper=mat('pap',(.86,.85,.80),.8)
gl=mat('glass',(.9,.96,1),.02); gp=gl.node_tree.nodes['Principled BSDF'].inputs; gp['Alpha'].default_value=.07; gp['Specular IOR Level'].default_value=.35
g_wall=[]; g_glass=[]; back=[]
def B(x0,x1,y0,y1,z0,z1,m,grp=None):
    o=obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0)); 
    if grp is not None: grp.append(o)
    return o
w0,w1,zt=-.46,.46,1.86
B(-3.5,3.5,YW-.06,YW+.06,0,ZC-.04,green,g_wall); B(-3.5,w0,YW-.06,YW+.06,ZC-.04,3,wall,g_wall); B(w1,3.5,YW-.06,YW+.06,ZC-.04,3,wall,g_wall); B(w0,w1,YW-.06,YW+.06,zt,3,wall,g_wall)
desk=B(-.75,.75,-1.02,-.27,ZC-.04,ZC,wood)
for a in((w0-.03,w0+.02,ZC,zt+.03),(w1-.02,w1+.03,ZC,zt+.03),(w0-.03,w1+.03,zt,zt+.05)): B(a[0],a[1],YW-.075,YW+.075,a[2],a[3],met,g_wall)
g_glass.append(obj(quad('gl',.92,zt-1.24,gl),(0,YW,(zt+1.24)/2))); g_glass.append(B(w0,w1,YW-.01,YW+.01,1.225,1.24,met))
swin=obj(quad('sw',.72,.24,mat('sw',im='s_win',r=.4,e=.1)),(0,YW+.066,2.08)); g_wall.append(swin)
sneed=obj(quad('sn',.42,.467,mat('sn',im='s_need',r=.6,e=.1)),(-.80,YW+.066,1.56)); g_wall.append(sneed)
CK=V((.86,YW+.085,1.80)); disc=lathe('ck',[(0,-.02),(.175,-.02),(.175,.025),(.158,.025),(.158,.008),(0,.008)],[black],K=48); co=obj(disc,CK); co.rotation_euler=(-math.pi/2,0,0); g_wall.append(co)
_a=[(math.cos(TAU*i/64),math.sin(TAU*i/64)) for i in range(64)]; face=obj(mesh('cf',[(-.157*x,0,.157*z) for x,z in _a],[tuple(range(64))],[mat('cf',im='clock',r=.5,e=.15)],uv=[[(.5+.46*x,.5+.46*z) for x,z in _a]]),CK+V((0,.012,0))); g_wall.append(face)
def hand_(n,l,w): return obj(mesh(n,[(-w,0,-.02),(w,0,-.02),(w*.6,0,l),(-w*.6,0,l)],[(1,0,3,2)],[black]),CK+V((0,.018,0)))
hh,mh=hand_('hh',.075,.0055),hand_('mh',.118,.0038); mh.location.y+=.003; g_wall+= [hh,mh]
lunch=obj(quad('ln',.56,.324,mat('ln',im='s_lunch',r=.5,e=.12)),(0,YW+.02,1.50))
g_glass.append(lunch)
# --- кабінет за вікном
B(-3.5,3.5,-3.02,-2.96,0,3,mat('wb',(.72,.70,.62),.85)); 
for z in(.5,.9,1.3,1.7,2.1): back.append(B(-1.7,1.7,-2.94,-2.62,z-.025,z,wood))
for x in(-1.7,-.57,.57,1.7): back.append(B(x-.015,x+.015,-2.94,-2.62,0,2.5,wood))
cols=[mat('f%d'%i,c,.6) for i,c in enumerate([(.10,.18,.38),(.42,.08,.07),(.09,.28,.16),(.55,.42,.16),(.30,.30,.32),(.62,.60,.52)])]
for z in(.5,.9,1.3,1.7,2.1):
    x=-1.66
    while x<1.62:
        w=rnd.uniform(.035,.075); h=rnd.uniform(.25,.32)
        if rnd.random()<.93 and all(abs(x+w/2-q)>.05 for q in(-.57,.57)): o=obj(box('fo',w-.004,.24,h,rnd.choice(cols)),(x+w/2,-2.78,z)); o.rotation_euler=(0,rnd.uniform(-.04,.04),0)
        x+=w
for x,y,n in((-.52,-.86,34),(.55,-.84,22)):
    for i in range(n): o=obj(box('p',.21,.297,.0032,paper),(x+rnd.uniform(-.006,.006),y+rnd.uniform(-.006,.006),ZC+i*.0034),rnd.uniform(-.05,.05))
# --- коридор за дідом
B(-3.5,3.5,2.30,2.36,0,1.15,green); B(-3.5,3.5,2.30,2.36,1.15,3,wall); B(-3.5,3.5,2.28,2.30,1.13,1.17,wood)
B(-2.2,-1.25,2.25,2.30,0,2.1,wood); B(-1.42,-1.36,2.20,2.25,.98,1.04,met)
for x in(.35,.9,1.45): B(x-.24,x+.24,1.75,2.15,.42,.47,cols[0]); B(x-.24,x+.24,2.13,2.18,.47,.95,cols[0]); B(x-.02,x+.02,1.9,1.95,0,.42,met)
po=obj(quad('po',.6,.42,mat('po',im='s_need',r=.6)),(.9,2.29,1.62),math.pi)
obj(mesh('fl',[(-3.5,-3,0),(3.5,-3,0),(3.5,2.4,0),(-3.5,2.4,0)],[(0,1,2,3)],[fl])); obj(mesh('ce',[(-3.5,-3,3),(3.5,-3,3),(3.5,2.4,3),(-3.5,2.4,3)],[(3,2,1,0)],[mat('ce',(.82,.82,.80),.9,e=.08)]))
for x in(-3.5,3.5): obj(mesh('sd',[(x,-3,0),(x,2.4,0),(x,2.4,3),(x,-3,3)],[(0,1,2,3)],[wall]))
# --- світло
for y in(-1.75,.9): area((0,y,2.95),(0,y,0),1.4,.3,33,(1,.96,.88),True); area((1.9,y,2.95),(1.9,y,0),1.2,.3,19,(1,.96,.88),True)
area((-.7,-.95,2.2),(0,0,1.5),.6,.4,5.5,(1,.97,.92)); area((.8,-.30,2.3),(0,-1.25,1.3),.6,.4,6,(1,.97,.93)); area((1.0,1.3,2.4),(0,0,1.5),.6,.4,10,(.88,.94,1)); area((-.9,-2.2,2.3),(0,-1.25,1.3),.6,.4,8,(.95,.96,1))
world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True; BG=world.node_tree.nodes['Background'].inputs; BG[0].default_value=(.85,.88,1,1); BG[1].default_value=.08
# --- папери
PW,PH=.21,.297; DOC={}
for k in('z1','z2','z3','z4','z4b','z4s'): DOC[k]=obj(sheet(k,PW*.8,PH*.8,mat(k,im=k,r=.75)),(0,9,ZC+.004),math.pi)
stk=[]
for i in range(52): stk.append((obj(box('st',.17,.24,.0034,paper) if i<51 else sheet('stt',.17,.24,mat('zz',im='zz',r=.75)),(0,9,0)),rnd.uniform(-.012,.012),rnd.uniform(-.012,.012),rnd.uniform(-.09,.09)))
SH=.0036
st=lathe('stamp',[(0,0),(.028,0),(.030,.004),(.030,.016),(.013,.024),(.0085,.036),(.0085,.080),(.012,.090),(.011,.101),(0,.106)],[wood],K=28); stp=obj(st)
# --- герої
did=Human('did',(0,0,0)); kas=Human('kasa',(0,-1.24,-.13),180); ALL=[did,kas]
did.hang(.175); did.keep(); kas.hang(.2); kas.keep(); RR=did.W(did.P['wrist.R'].head); RL=kas.W(kas.P['wrist.L'].head)
ke=kas.eyept(); print('kasa eye',ke,'did eye',did.eyept())
C=bpy.data.cameras.new('c'); cam=obj(C); sc.camera=cam; C.dof.use_dof=True; C.sensor_fit='VERTICAL'; C.sensor_height=32; C.clip_start=.02
def shot(loc,tg,lens,fd,fs=2.0):
    loc,tg=V(loc),V(tg); cam.location=loc; cam.rotation_euler=(tg-loc).to_track_quat('-Z','Y').to_euler(); C.lens=lens; C.dof.focus_distance=(V(fd)-loc).length; C.dof.aperture_fstop=fs
DUR=40.
SHOTS=[(0,'wide'),(2.1,'p1'),(4.0,'kf1'),(6.8,'need'),(8.5,'df1'),(10.2,'ck1'),(11.4,'p2'),(13.6,'kf2'),(16.2,'df2'),(17.5,'ck2'),(18.6,'stack'),(20.4,'kf3'),(22.3,'df3'),(23.7,'st1'),(25.0,'ck3'),(26.1,'lunch'),(27.7,'df4'),(30.3,'p3'),(32.5,'kf4'),(34.0,'st2'),(35.0,'df5'),(36.2,'z4'),(37.8,'df6')]
def push(h,cx,y,t):     # рука діда штовхає аркуш: кінчики пальців на папері
    w=V((cx-.055,y+.150,ZC+.038)); h.arm('R',w,(-.8,.3,-.6)); h.hand('R',(.24,-1,-.12),(1,.1,.05),48); h.curl('R',{2:(4,8,4),3:(5,9,4),4:(6,10,5),5:(8,10,5)}); scene.miss=h.miss; scene.flex=h.flex
def stampat(z,t):        # рука з печаткою: низ печатки на висоті z
    kas.arm('R',scene.sw+V((0,0,z)),(-1,.25,-.12)); kas.hand('R',(.66,-.74,-.08),(.04,0,1),45); kas.curl('R',{2:(50,62,34),3:(52,62,34),4:(54,64,34),5:(56,66,34)}); kas.thumb('R',1,.35,.92,.0); kas.curl('R',{1:(0,-34,-42)})
    f,u,N=kas.frame('R'); a=(kas.P['finger3-1.R'].head+kas.P['finger4-1.R'].head)/2-f*.012+N*.030; p=kas.W(a); stp.location=(p.x,p.y,p.z-.063); stp.hide_render=False; scene.miss=kas.miss; scene.flex=kas.flex; return p.z-.063
scene=None
def _scene(t):
    s=[n for a,n in SHOTS if a<=t][-1]; t0=[a for a,n in SHOTS if a<=t][-1]; nxt=[a for a,n in SHOTS if a>t]; u=t-t0; du=(nxt[0] if nxt else DUR)-t0; k=u/du
    for h in ALL: h.reset()
    br=math.sin(t*1.8); did.rot('spine03','X',2+.35*br); kas.rot('spine03','X',2+.35*math.sin(t*1.6+1))
    for d in DOC.values(): d.location.y=9
    for o,_,_,_ in stk: o.location.y=9
    if t>=23.7:
        for i,(o,a,b_,r) in enumerate(stk): o.location=(.37+a,-.42+b_,ZC+.001+i*SH); o.rotation_euler=(0,0,math.pi+r)
    stp.hide_render=True; lunch.hide_render=not(26.1<=t<32.3); scene.miss=scene.flex=0
    # годинник: хвилини від 0:00
    m=lerp(9*60+5,11*60+40,ss(0,1,k)) if s=='ck1' else lerp(11*60+40,12*60+57,ss(0,1,k)) if s=='ck2' else (12*60+59+(1 if u>.45 else 0)+(.18*math.exp(-(u-.45)*9)*math.sin((u-.45)*50) if u>.45 else 0)) if s=='ck3' else 545 if t<10.2 else 700 if t<17.5 else 777 if t<25 else 780+(t-25)*.05
    mh.rotation_euler=(0,-(m%60)/60*TAU,0); hh.rotation_euler=(0,-(m/720)*TAU,0)
    KE=ke; DE=V((0,-.12,1.62)); need=V((-.80,YW,1.56)); D=dict(brow=.15,frown=.2,down=.05,jaw=.02); K=dict(brow=0,browD=.25,press=.3,frown=.35,down=.05); dl=KE; kl=DE; dh=.55; kh=.5
    bd=max(pulse(t,1.3,.1),pulse(t,9.15,.12),pulse(t,9.55,.12),pulse(t,16.75,.1),pulse(t,28.6,.22)*1.4,pulse(t,35.3,.1),pulse(t,39.0,.25)*1.4)
    bk=max(pulse(t,5.1,.12),pulse(t,14.6,.12),pulse(t,21.0,.1),pulse(t,33.0,.1))
    if s in('wide','p1'):
        y=lerp(-.33,-.60,ss(1.0,3.0,t)); DOC['z1'].location=(0,y,ZC+.004); push(did,.02,y+.055,t); dl=V((0,y,ZC)).lerp(KE,ss(1.35,1.75,t)); kl=DE.lerp(V((0,y,ZC)),ss(1.2,1.6,t))
    elif s=='kf1':
        DOC['z1'].location=(0,-.84,ZC+.004); r=ss(4.9,5.3,t); kl=V((0,-.84,ZC)).lerp(DE,r); p=ss(5.5,6.1,t); K.update(brow=.7*r*(1-p*.4),browD=.3*(1-r),browO=.5*r,squint=.35*r,press=.25,frown=.3,down=.05*r)
        if p>0:
            kas.arm('L',RL.lerp(V((-.36,-1.04,KE.z-.15)),p),(.8-.6*p,.3+.7*p,-.7+.2*p)); kas.hand('L',V((.1,-.2,-1)).lerp(V((.95,-.32,.0)),p),V((.0,-1,.1)).lerp(V((-.1,.1,1)),p),42); kas.curl('L',{2:(2,3,2),3:(64*p,76*p,32*p),4:(66*p,78*p,32*p),5:(66*p,78*p,32*p)}); kas.thumb('L',.8*p); scene.miss=kas.miss; scene.flex=kas.flex
            kl=kl.lerp(need,.75*ss(6.15,6.45,t))
    elif s=='df1': a=ss(8.9,9.0,t); dl=need.lerp(KE,ss(9.6,9.9,t)); D.update(brow=.9,browO=.2,browD=.35,squint=.25,jaw=.12+.06*math.sin(t*5),funnel=.2,frown=.25)
    elif s=='p2': y=lerp(-.33,-.60,ss(11.5,13.0,t)); DOC['z2'].location=(0,y,ZC+.004); push(did,.02,y+.055,t)
    elif s=='kf2':
        DOC['z2'].location=(0,-.84,ZC+.004); r=ss(14.3,14.6,t); kl=V((0,-.84,ZC)).lerp(DE,r); n=ss(14.9,15.1,t); kas.rot('head','Z',9*math.sin((t-14.9)*8.5)*n*(1-ss(15.8,16.1,t))); K.update(brow=.75*(1-r)+.2,browO=.8*(1-r)+.3*n,browD=.1,smile=.55*n,press=.1,frown=.1*(1-n),squint=.55*n)
    elif s=='df2': tw=.55*(math.sin(t*31)>.2)*ss(16.5,16.7,t); D.update(brow=.25,browD=.5,wide=.35,press=.7,frown=.5); D['eyeSquintRight']=tw; D['cheekSquintRight']=tw
    elif s in('stack','kf3','df3'):
        dz=0 if t>19.2 else lerp(.26,0,min(1,(ss(18.6,19.2,t))**2.2)); y=-.42 if t<19.6 else -.42
        yy=-.42 if s=='stack' else -.45
        for i,(o,a,b_,r) in enumerate(stk): sq=1-.10*math.exp(-(t-19.2)*9)*(t>=19.2); o.location=(a,yy+b_,ZC+.001+dz+i*SH*sq); o.rotation_euler=(0,0,math.pi+r)
        if s!='st1':
            for sd,q in(('R',-1),('L',1)): zz=ZC+lerp(.075,.035,ss(0,.12,dz))+dz+(.0 if t<19.3 else 0); did.arm(sd,V((q*.140,yy+.10,zz)),(q*.8,.3,-.5)); did.hand(sd,(-q*.10,-1,-.05),(-q*.12,0,1)); did.curl(sd,{2:(6,8,4),3:(7,9,4),4:(8,9,5),5:(9,10,5)}); did.thumb(sd,.4,.8,.3)
            scene.miss=did.miss; scene.flex=did.flex
        if s=='stack': dl=V((0,yy,ZC+.18)).lerp(KE,ss(19.35,19.7,t)); D.update(browD=.55,press=.7,frown=.4,wide=.2); kl=V((0,yy,ZC+.15)); K.update(brow=1.2,browO=.4,browD=0,frown=0,wide=.9,jaw=.18,press=0)
        if s=='kf3': q=pop(20.4,20.9,t)*1; g=ss(21.3,21.7,t); kl=V((0,yy,lerp(ZC+.22,ZC+.02,ss(20.5,21.2,t)))).lerp(DE,g); K.update(brow=1.2*(1-g)+.2,browO=.45*(1-g),browD=.12*g,wide=1.0*(1-g),jaw=.20*(1-g),press=.2*g,puff=.6*pulse(t,21.75,.35),frown=.15*g)
        if s=='df3': q=ss(22.4,22.9,t); D.update(brow=.15,browO=.9*q,smile=1.0*q,cheek=.6*q,frown=0,wide=.5*q,jaw=.16*q); dl=KE+V((0,0,-.03))
    elif s in('df4','p3'):
        a=ss(29.0,29.4,t); dl=V((0,YW,1.50)); D.update(brow=.1+.1*a,browD=.15+.35*a,down=.1,frown=.6*(1-a),press=.5,jaw=.0,smile=.0,wide=.0,squint=.25*a); D['browOuterUpLeft']=1.2*a; D['mouthSmileLeft']=1.1*a; D['cheekSquintLeft']=1.0*a
        did.rot('head','Y',7*a)
        if s=='df4' and t>28.9: # рука до внутрішньої кишені
            p=ss(28.95,29.5,t); did.arm('R',RR.lerp(V((-.30,-.36,1.02)),p).lerp(V((-.30,-.36,1.02)).lerp(V((-.075,-.225,1.21+.012*math.sin(t*9)*(t>29.5))),p),p),(-.8,-.1,-.6)); did.hand('R',V((.05,-.12,-1)).lerp(V((.85,.12,.35)),p),V((.25,-1,0)).lerp(V((-.35,-.1,.9)),p)); did.curl('R',{2:(12,12,8),3:(14,14,8),4:(16,14,8),5:(18,14,8)}); scene.miss=did.miss; scene.flex=did.flex
        if s=='p3': y=lerp(-.33,-.52,ss(30.4,31.6,t)); DOC['z3'].location=(0,y,ZC+.004); push(did,.02,y+.055,t)
    elif s=='kf4': DOC['z3'].location=(0,-.80,ZC+.004); kl=V((0,-.80,ZC)).lerp(DE,ss(33.1,33.35,t)); q=pop(32.55,33.0,t); K.update(brow=1.35*q,browO=.5*q,browD=0,wide=1.3*q,jaw=.27*q,press=0,frown=0)
    elif s=='df5': q=ss(35.0,35.4,t); D.update(brow=0,browO=.8*q,smile=1.05*q,cheek=.65*q,squint=.25*q,frown=0,jaw=.18*q); dl=KE
    elif s=='df6': q=ss(38.0,38.5,t); dl=V((0,-.55,1.22)); D.update(brow=.2+.6*q,browD=.1,smile=1.0*(1-q),cheek=.6*(1-q),frown=.85*q,shrug=.4*q,press=.3*q,jaw=.02); dh=.35
    if s in('st1','st2'):
        top='z4' if s=='st2' else None
        if s=='st1': DOC['z1'].location=(.0,-.86,ZC+.004); z=lerp(.16,.026,ss(23.9,24.6,t))+.0025*math.sin(t*40)*ss(24.6,24.7,t); 
        else: DOC['z4b' if u<.3 else 'z4s'].location=(0,-.86,ZC+.004); z=lerp(.15,.0,min(1,(u/.22)**2)) if u<.22 else lerp(0,.17,ss(.42,.8,u))
        scene.sw=V((.06,-1.0,ZC+.10)); 
        for _ in range(3):
            q0={b.name:b.matrix_basis.copy() for b in kas.P}; r=stampat(z,t); e=ZC+.006+z-r; ex=V((-.037,-.797,0))-V((stp.location.x,stp.location.y,0))
            if abs(e)+ex.length<.002: break
            scene.sw+=V((ex.x,ex.y,e))
            for b in kas.P: b.matrix_basis=q0[b.name]
            kas.up()
    if s in('z4','df5','df6'): DOC['z4'].location=(0,-.43,ZC+.004)
    if s=='lunch': f=min(1,u/.16); lunch.location.z=lerp(1.95,1.50,f*f); lunch.rotation_euler=(0,.10*math.exp(-max(0,u-.16)*5)*math.sin(max(0,u-.16)*22),0)
    else: lunch.location.z=1.50; lunch.rotation_euler=(0,0,0)
    did.look(dl,dh); D['blink']=max(D.get('blink',0),bd); did.face(**D); kas.look(kl,kh); K['blink']=bk; kas.face(**K)
    # --- камери
    vis=dict(w=True,g=True,d=True,k=True)
    if s=='wide': shot((lerp(.78,.72,k),lerp(1.02,.94,k),1.78),(-.10,-.62,1.44),31,(0,-.6,1.45),4.0)
    elif s in('p1','p2'): shot((.14,-.10,1.62),(.055,lerp(-.42,-.485,k),ZC),44,(0,-.47,ZC),5.6); vis['d']='hand'
    elif s=='p3': shot((.14,-.06,1.62),(.055,lerp(-.38,-.43,k),ZC),44,(0,-.44,ZC),5.6); vis['d']='hand'
    elif s in('kf1','kf2','kf3','kf4'): shot((.30,-.42 if s!='kf1' else -.30,KE.z+.03),(0 if s!='kf1' else lerp(-.10,-.30,ss(5.5,6.2,t)),-1.14,KE.z-.045),lerp(44,49,k) if s!='kf1' else 30,kas.eyept(),2.4); vis.update(w=False,g=False,d=False)
    elif s in('df1','df2','df3','df4','df5','df6'): x=.30; q=s=='df4'; shot((x,-.98,1.56 if s!='df6' else 1.47),(-.0,-.13,1.575 if not q else 1.51),lerp(52,57,k) if not q else 43,did.eyept(),2.4); vis.update(w=False,g=False,k=False)
    elif s=='need': shot((-.70,.62,1.58),(-.80,YW,1.555),lerp(40,43,k),(-.80,YW,1.56),5.6); vis['d']=False
    elif s[:2]=='ck': shot((.80,.42,1.80),(.86,YW,1.80),lerp(45,50,k),CK,5.6); vis['d']=False
    elif s=='stack': shot((.74,.42,1.72),(.02,-.40,1.34),28,(0,-.38,1.35),4.5)
    elif s in('st1','st2'): shot((-.22,-.42,1.38),(-.02,-.83,ZC+.045),42,(-.03,-.80,ZC+.03),4.5); vis.update(w=False,g=False,d=False)
    elif s=='lunch': shot((.12,.62,1.60),(0,YW,1.55),38,(0,YW,1.5),4.5); vis['d']=False
    elif s=='z4': shot((.05,-.10,1.52),(0,-.425,ZC),lerp(40,44,k),(0,-.43,ZC),5.6); vis['d']=False
    if s=='lunch' or 26.1<=t<32.3: vis['k']=False
    for o in g_wall: o.visible_camera=vis['w']
    for o in g_glass: o.visible_camera=vis['g']
    for o in did.meshes: o.visible_camera=bool(vis['d'])
    for o in kas.meshes: o.visible_camera=vis['k']; o.hide_render=26.1<=t<32.3
    bpy.context.view_layer.update(); return s
class _S:
    miss=flex=0
    def __call__(s,t): return _scene(t)
scene=_S()
def render_setup():
    sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=smp; c.use_denoising=True; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=4; c.transparent_max_bounces=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.05; c.caustics_reflective=False; c.caustics_refractive=True; c.sample_clamp_indirect=4
    sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=W,HH; v=sc.view_settings; v.view_transform='AgX'; v.look='AgX - Medium High Contrast'; v.exposure=float(os.environ.get('EXP',.2))
if __name__=='__main__':
    render_setup()
    ts=[float(x) for x in os.environ['TS'].split(',')] if 'TS' in os.environ else [f/24 for f in range(*map(int,os.environ['FR'].split(',')),int(os.environ.get('STEP',2)))]
    for t in ts:
        fn=out+'%04d.png'%round(t*24)
        if os.path.exists(fn): continue
        q=time.time(); s=scene(t); sc.render.filepath=fn; bpy.ops.render.render(write_still=True); print('RENDER',round(t,2),s,round(time.time()-q,1),'miss',round(scene.miss,3),'flex',round(scene.flex),flush=True)
