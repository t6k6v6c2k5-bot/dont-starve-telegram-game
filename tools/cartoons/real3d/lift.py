# «Ліфт», 23 с. S=… FR=a,b STEP=2 python lift.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
sc,M=start('cast3',('sus','hlop')); rnd=random.Random(5)
X=.70; Y0,Y1=-.78,.62; H=2.25; DUR=24.
lam=mat('lam',(.33,.20,.11),.38,coat=.15); met=mat('met',(.60,.61,.63),.32,met=.85); metd=mat('metd',(.42,.43,.45),.36,met=.8); wal=mat('wal',(.74,.72,.62),.85); grn=mat('grn',(.22,.40,.34),.6); fl=mat('fl',(.17,.16,.155),.6); blk=mat('blk',(.02,.02,.025),.5); ceil=mat('ceil',(.75,.75,.73),.8); wood=mat('wd',(.40,.24,.11),.5); cloth_=mat('clo',(.80,.76,.66),.95); red=mat('red',(.16,.30,.50),.9); wax=mat('wax',(.90,.84,.68),.5); steel=mat('steel',(.62,.63,.66),.22,met=.9); cupm=mat('cupm',(.85,.12,.08),.35); cupi=mat('cupi',(.85,.84,.80),.4); tea=mat('tea',(.30,.09,.015),.12)
for m_,tx,sc_ in((lam,'lam',(3,3,14)),(wood,'wd',(6,40,6))):   # деревина
    t=m_.node_tree; n=t.nodes.new('ShaderNodeTexNoise'); g=t.nodes.new('ShaderNodeMapping'); c=t.nodes.new('ShaderNodeTexCoord'); r=t.nodes.new('ShaderNodeValToRGB'); g.inputs['Scale'].default_value=(30,30,1.6) if tx=='lam' else (2,30,30); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=6; b=m_.node_tree.nodes['Principled BSDF'].inputs['Base Color']; q=tuple(b.default_value)[:3]; r.color_ramp.elements[0].color=tuple(x*.55 for x in q)+(1,); r.color_ramp.elements[1].color=tuple(x*1.25 for x in q)+(1,); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72
    t.links.new(c.outputs['Object'],g.inputs[0]); t.links.new(g.outputs[0],n.inputs['Vector']); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b)
def B(x0,x1,y0,y1,z0,z1,m): return obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
cab=[B(-X-.03,X+.03,Y1,Y1+.03,0,H,lam),B(-X-.03,-X,Y0,Y1,0,H,lam),B(X,X+.03,Y0,Y1,0,H,lam),B(-X,X,Y0,Y1,-.03,0,fl),B(-X,X,Y0,Y1,H,H+.03,ceil)]
B(-X,X,Y1-.012,Y1,0,.12,met); B(-X,-X+.012,Y0,Y1,0,.12,met); B(X-.012,X,Y0,Y1,0,.12,met)
for x in(-.35,0,.35): B(x-.003,x+.003,Y1-.004,Y1,.12,H,metd)
rail=obj(lathe('rl',[(0,0),(.017,0),(.017,1.3),(0,1.3)],[met]),(-.65,Y1-.055,.92)); rail.rotation_euler=(0,math.pi/2,0)
for x in(-.5,.5): B(x-.012,x+.012,Y1-.055,Y1,.905,.93,met)
notice=obj(quad('no',.36,.256,mat('no',im='l_not',r=.6)),(0,Y1-.008,1.86),math.pi)
lampm=mat('lampm',(1,.97,.90),.5,e=5); lamp=B(-.35,.35,-.25,.15,H-.02,H,lampm)
# панель кнопок на правій стіні (дивиться в -X)
P0=V((X,-.42,1.14)); B(X-.012,X,-.42-.12,-.42+.12,.88,1.42,met); BT=[]
for i in range(12):
    y=P0.y+(1-i%3)*.066; z=1.36-(i//3)*.074; b=obj(lathe('bt%d'%i,[(0,.010),(.022,.010),(.024,.007),(.024,0)],[mat('bm%d'%i,(.610,.617,.631),.4)],K=24),(X-.012,y,z)); b.rotation_euler=(0,-math.pi/2,0)
    q=obj(mesh('bl%d'%i,[(0,-.0208*math.cos(TAU*j/32),.0208*math.sin(TAU*j/32)) for j in range(32)],[tuple(range(32))],[mat('bq%d'%i,im='b_%d'%((9,10,11,0,1,2,3,4,5,6,7,8)[i]),r=.4)],uv=[[(.5+.5*math.cos(TAU*j/32),.5+.5*math.sin(TAU*j/32)) for j in range(32)]]),(X-.0225,y,z)); BT.append((b,q))
B(X-.014,X-.011,-.42-.055,-.42+.055,1.02,1.09,blk)
# портал, двері, коридор
DH=2.08; DW=.46
fr=[B(-X-.03,-DW,Y0-.10,Y0-.0,0,H,metd),B(DW,X+.03,Y0-.10,Y0-.0,0,H,metd),B(-DW,DW,Y0-.10,Y0-.0,DH,H,metd)]
dl_=B(-DW-.01,0,Y0-.065,Y0-.04,0,DH,met); dr_=B(0,DW+.01,Y0-.065,Y0-.04,0,DH,met); drs=[dl_,dr_]
for o,q in((dl_,1),(dr_,-1)):
    for w,dy,h_ in((.004,-.0135,blk),): e=obj(box('sm',.007,.004,DH-.004,h_)); e.parent=o; e.location=(q*(DW+.01)/2-q*.0035,dy,.002)
    e=obj(box('sm2',.05,.003,DH-.004,metd)); e.parent=o; e.location=(q*((DW+.01)/2-.055),-.0135,.002)

drc=[c_ for o in drs for c_ in o.children]; DX=(dl_.location.x,dr_.location.x)
YH=Y0-.10
hall=[B(-3,-DW-.09,YH-.06,YH,1.3,3,wal),B(DW+.09,3,YH-.06,YH,1.3,3,wal),B(-3,-DW-.09,YH-.06,YH,0,1.3,grn),B(DW+.09,3,YH-.06,YH,0,1.3,grn),B(-DW-.09,DW+.09,YH-.06,YH,DH+.08,3,wal)]
port=[B(-DW-.09,-DW,YH-.09,YH-.0,0,DH+.08,metd),B(DW,DW+.09,YH-.09,YH-.0,0,DH+.08,metd),B(-DW,DW,YH-.09,YH-.0,DH,DH+.08,metd)]
ind=[obj(mesh('ind'+k,[(-.055,0,-.055),(.055,0,-.055),(.055,0,.055),(-.055,0,.055)],[(0,1,2,3)],[mat('in'+k,im='l_'+k,r=.4,e=2.)],uv=[Q]),(0,YH-.068,2.32)) for k in('3',)]; hall+=ind+[B(-.085,.085,YH-.066,YH-.05,2.25,2.39,blk)]
B(-3,3,-4.2,Y0-.0,-.03,-.001,fl); cb=B(DW+.17,DW+.25,YH-.075,YH-.06,1.02,1.18,met); hall.append(cb); hall.append(obj(lathe('cbb',[(0,.012),(.02,.012),(.02,0)],[mat('cbl',(1,.25,.05),.4,e=2)]),(DW+.21,YH-.075,1.12))); hall[-1].rotation_euler=(math.pi/2,0,0)
inside=[B(-X,X,Y0-.001,Y0+.0,DH,H,metd)]
# світло
L1=area((0,-.05,H-.04),(0,-.05,0),.7,.4,30,(1,.95,.86)); L2=area((0,-1.9,1.9),(0,.1,1.35),1.0,.6,10,(1,.95,.88)); L1.data.specular_factor=.3; L2.data.specular_factor=.05; LE=area((-.3,-1.3,2.15),(0,.2,1.2),.8,.5,2.4,(.35,.55,1.)); LH=area((0,-1.9,2.9),(0,-1.2,0),1.6,.8,55,(1,.95,.86)); LK=area((.7,-2.4,2.2),(0,Y0,1.2),.8,.8,22,(1,.96,.9))
def pt(loc,e,c,r=.02): l=bpy.data.lights.new('p','POINT'); l.energy=e; l.color=c; l.shadow_soft_size=r; return obj(l,loc)
CL=pt((0,0,0),4,(1,.56,.22),.03); CF=area((0,-1.0,.95),(0,.15,1.45),.7,.5,0,(1,.60,.28)); BG=Z.BG; BG[0].default_value=(.7,.8,1,1)
slit=mat('slit',(0,0,0),1,e=1); slo=B(-.0028,.0028,Y0-.0785,Y0-.0765,.004,DH-.004,slit); LG=area((0,-1.02,1.1),(0,-3,.6),.03,1.8,0,(1,.50,.16))
# табурет із причандаллям
ST=V((0,-.22,.52)); stool=[obj(box('sts',.40,.30,.025,wood),ST-V((0,0,.025)))]
for a,b in((1,1),(1,-1),(-1,1),(-1,-1)):
    o=obj(box('leg',.024,.024,.495,wood),ST+V((a*.165,b*.12,-.52))); o.rotation_euler=(0,a*b*.0,0); stool.append(o)
for y in(-.12,.12): stool.append(B(-.165,.165,ST.y+y-.01,ST.y+y+.01,.20,.225,wood))
NZ=ST.z+.002; vs=[];fs=[];N=22      # серветка з рушниковим краєм, краї звисають
for j in range(N+1):
    for i in range(N+1):
        x,y=(i/N-.5)*.38,(j/N-.5)*.26; e=max(0,abs(x)-.197); z=-e*2.0+.0012*math.sin(x*60)*math.sin(y*50); vs.append((math.copysign(min(abs(x),.203+.02*(e>0)),x),y,z+.0015))
for j in range(N):
    for i in range(N): a=j*(N+1)+i; fs.append((a,a+1,a+N+2,a+N+1))
nap=obj(mesh('nap',vs,fs,[cloth_,red],[(1 if ((i%N)//2+(i//N)//2)%2 else 0) for i in range(N*N)],sm=True),(0,ST.y,NZ))
def candle():
    o=obj(lathe('can',[(0,0),(.046,0),(.050,.006),(.050,.012),(.030,.012),(.026,.014),(.0225,.016),(.0225,.098),(.019,.101),(.006,.099),(0,.099)],[wax,steel],lambda j,i:1 if j<5 else 0,K=32)); w=obj(lathe('wk',[(0,0),(.0014,0),(.0012,.012),(0,.012)],[blk],K=8)); f=obj(lathe('fl',[(0,0),(.0045,.004),(.0066,.012),(.0058,.022),(.0030,.034),(0,.044)],[mat('flm',(1,.52,.13),.5,e=26)],K=16)); w.parent=o; w.location=(0,0,.099); f.parent=o; f.location=(0,0,.105); return o,f
can,flame=candle()
def thermos():
    return obj(lathe('th',[(0,0),(.040,0),(.043,.004),(.043,.03),(.0445,.032),(.0445,.215),(.040,.232),(.031,.240),(.031,.262),(.026,.264),(.024,.255),(0,.250)],[steel,cupm,blk],lambda j,i:1 if j==4 else 2 if j>9 else 0,K=40))
the=thermos(); lid=obj(lathe('lid',[(0,0),(.034,0),(.036,.003),(.036,.040),(.032,.046),(0,.047)],[cupm],K=40))
def cup(n): 
    o=obj(lathe(n,[(0,0),(.028,0),(.031,.004),(.036,.075),(.0365,.078),(.0345,.077),(.0300,.008),(0,.008)],[cupm,cupi],lambda j,i:1 if j>4 else 0,K=36)); t=obj(lathe(n+'t',[(0,0),(.0335,0)],[tea],K=36)); t.parent=o; t.location=(0,0,.060); return o,t
c1,t1=cup('c1'); c2,t2=cup('c2')
lig=obj(lathe('lig',[(0,0),(.0022,0),(.0022,.308),(.0034,.310),(.0034,.320),(0,.322)],[wood,blk],lambda j,i:1 if j>2 else 0,K=10)); lfl=obj(lathe('lf',[(0,0),(.003,.003),(.0042,.009),(.0025,.020),(0,.028)],[bpy.data.materials['flm']],K=12))
stream=obj(lathe('strm',[(.0045,0),(.004,.05),(.0036,.16)],[tea],K=12))
smk=[]
sm=mat('smk',(1,1,1),1); sp=sm.node_tree.nodes['Principled BSDF'].inputs; t=sm.node_tree; nt=t.nodes.new('ShaderNodeTexCoord'); sg=t.nodes.new('ShaderNodeTexGradient'); sg.gradient_type='SPHERICAL'; mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(30,30,16); mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=.13; t.links.new(nt.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],sg.inputs[0]); t.links.new(sg.outputs[1],mu.inputs[0]); t.links.new(mu.outputs[0],sp['Alpha']); sp['Emission Color'].default_value=(1,.9,.75,1); sp['Emission Strength'].default_value=.25
for i in range(8): smk.append(obj(mesh('sm',[(-.04,0,-.07),(.04,0,-.07),(.04,0,.07),(-.04,0,.07)],[(0,1,2,3)],[sm])))
bagm=mat('bag',(.12,.16,.30),.8); sumka=obj(bag('sum',.40,.20,.34,bagm,bagm),(0,0,0),.1)
sump=[sumka]
for s_ in(-1,1):
    h=[(.12*math.cos(a),0,.33+.15*math.sin(a)) for a in [math.pi*i/14 for i in range(15)]]; o=obj(mesh('hd',[(x+dx,y+s_*.03,z+dz) for x,y,z in h for dx,dz in((-.008,0),(.008,0))],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(14)],[bagm]),(0,0,0),.1); sump.append(o); o.modifiers.new('s','SOLIDIFY').thickness=.006
packed=[obj(box('ps',.29,.025,.42,wood),(-.035,-.235,.10))]+[obj(box('pl',.022,.022,.50,wood),(-.035+x,-.262,.09),0) for x in(-.11,.11)]
def fist(h):
    for q in 'LR': h.curl(q,{2:(12,18,12),3:(14,20,12),4:(16,22,12),5:(16,22,12)})
sus=Human('sus',(-.32,.18,0),12); hl=Human('hlop',(.335,.20,0),-12); ALL=[sus,hl]
sus.legs(5); sus.hang(.12); fist(sus); sus.keep(); hl.legs(6); hl.hang(.08); fist(hl); hl.keep(); SE,HE=sus.eyept(),hl.eyept(); print('eyes',SE,HE); IND=V((0,Y0-.1,2.0))
SHOTS=[(0,'two'),(2.6,'h1'),(4.6,'pan'),(6.0,'s1'),(8.6,'h2'),(10.2,'st'),(12.4,'pour'),(14.2,'tea'),(17.4,'out'),(20.1,'btn'),(20.95,'out')]
OFF,ON=2.2,16.5
def steam(p,t,k0,n=4,g=1):
    for i in range(n):
        o=smk[k0+i]; u=(t*.45+i/n)%1; o.location=V(p)+V((.012*math.sin(t*1.3+i*2)*u,-.004*i,.03+.13*u)); q=(.35+.9*u); q*=g; o.scale=(q,1,q); o.hide_render=g<.1; o.rotation_euler=(0,0,Z.cam.rotation_euler.z)
def poke(tip,b):    # лівою рукою хлопець тисне кнопку в точці tip; b — від спокою до натиску
    q0={x.name:x.matrix_basis.copy() for x in hl.P}; Ri=hl.r.matrix_world.to_3x3().inverted(); w=tip-V((.165,-.015,-.022))
    for _ in range(4):
        for x in hl.P: x.matrix_basis=q0[x.name]
        hl.up(); hl.arm('L',hl.rest_l.lerp(w,b),(.5,.3,-.8) if Z.pan else (.4,.6,-.6)); hl.hand('L',Ri@V((0,0,-1)).lerp(V((1,-.06,.02)),b),V((0,-1,0)).lerp(V((0,-.55,.85)),b),50); hl.curl('L',{2:(10-6*b,12-4*b,7),3:(14+44*b,14+70*b,50*b),4:(17+45*b,16+70*b,50*b),5:(20+44*b,17+69*b,50*b)}); hl.thumb('L',.9*b,.5,.85,-.1); e=tip-hl.W(hl.P['finger2-3.L'].tail)
        if b<1 or e.length<.001: w+=e*0; break
        w+=e
    Z.miss=max(Z.miss,hl.miss,e.length if b==1 else 0); Z.flex=max(Z.flex,hl.flex)
def lips(h,out,up): return h.W((h.P['oris05'].head+h.P['oris01'].head)/2)+h.r.matrix_world.to_3x3()@V((0,-out,up))
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0; tf=t; Z.pan=s in('pan','btn')
    if s=='st': n_=min(3,1+int(u/.6)); tf=3+n_*.31+(int(t*12)%4)*.09; Z.key=('st',n_,int(t*12)%4)
    if s=='out' and (t<17.76 or 21.76<=t<22.25): Z.key='shut'
    if s=='out' and t>=22.45: Z.key=('dark',int(t*12)%6); tf=5+(int(t*12)%6)*.0833
    q_=s in('pan','btn'); hl.r.location=(.02,-.60 if s=='btn' else -.66,0) if q_ else (.335,.20,0); hl.r.rotation_euler=(0,0,math.radians(90 if q_ else -12)); bpy.context.view_layer.update()   # для кнопок повернувся до панелі
    for h in ALL: h.reset()
    sus.rot('spine03','X',2+.35*math.sin(t*1.7)); hl.rot('spine03','X',1.5+.4*math.sin(t*(2.6 if OFF<t<10 else 1.8)))
    on=1. if t<1.75 else (0 if int(t*24)%4<2 else .7) if t<OFF else 0 if t<ON else (.6 if int(t*24)%4<2 else .1) if t<ON+.25 else 1.
    lit=ss(7.0,7.2,t); fk=1+.10*math.sin(tf*17)+.07*math.sin(tf*29+1)
    hs=1. if t<22.25 else .25 if t<22.33 else .8 if t<22.42 else 0
    if t>=22.25: on=hs
    inn=s!='out'; sp_=slit.node_tree.nodes['Principled BSDF'].inputs; sp_['Emission Color'].default_value=(1,.95,.88,1) if hs>0 else (1,.42,.10,1); sp_['Emission Strength'].default_value=2.2*hs if hs>0 else 5.5*fk*ss(22.45,22.7,t)+.0; sp_['Base Color'].default_value=(0,0,0,1); LG.data.energy=0 if hs>0 or s!='out' else 6*fk; L1.data.energy=26*on; lampm.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=5*on+.02; L2.data.energy=9*on if inn else 0; LE.data.energy=((15 if s in('two','h1','s1') else 9)*(1-on)*(1-.6*lit)) if inn else 0; LH.data.energy=0 if inn else 48*hs; LK.data.energy=0 if inn else 20*hs; BG[1].default_value=(.02+.05*on)*(1 if hs>.5 or s!='out' else .35)
    for o in stool+[nap,can,flame,the,c1,t1,c2,t2,stream,lid,lig,lfl]+smk: o.hide_render=True
    early=t<10.2; bp=V((-.03,-.235,0)) if early else V((-.50,-.18,0))
    for o in sump: o.location=bp
    for o in packed: o.hide_render=not early
    if early: the.hide_render=lid.hide_render=False; the.location=(.105,-.215,.16); the.rotation_euler=(0,.10,0); lid.rotation_euler=(0,.10,0); lid.location=the.location+V((.0234,0,.2328))
    if s in('h1','pan','h2','btn'): the.hide_render=lid.hide_render=True
    cl=None; D=dict(brow=0,frown=.15,down=.03,press=.12); G=dict(brow=.3,press=.1,frown=0,smile=.15,down=.03); hlk=sulk=IND; hh=sh=.72 if s=='two' else .55
    bh=max(pulse(t,.9,.1),pulse(t,3.2,.09),pulse(t,3.75,.09),pulse(t,9.0,.1),pulse(t,15.3,.12),pulse(t,16.6,.15),pulse(t,19.4,.1)); bs=max(pulse(t,1.3,.1),pulse(t,6.5,.18),pulse(t,8.0,.12),pulse(t,16.62,.15),pulse(t,18.9,.1),pulse(t,20.1,.1))
    if s=='two' and t>OFF: hlk=V((-.1,-.3,2.1)); D.update(wide=.8,brow=.8,jaw=.08)
    if s=='h1':
        g=(math.sin(max(0,u-.5)*5.2)); hlk=V((.0+.35*g*ss(.45,.6,u),-1.2,1.75+.15*math.cos(u*3))); D.update(brow=.85,browO=.4,wide=1.05,jaw=.12+.05*math.sin(t*9),press=0,frown=.25,stretch=.45,down=0); hh=.45
    if s=='pan':
        j=2; by=P0.y+(1-j%3)*.066; bz=1.36; ph=(u/.36)%1; d=(1-math.cos(ph*TAU))/2 if .12<u<1.25 else 0; tip=V((X-.0335+.0045*d-.028*(1-d),by,bz))
        poke(tip,1); hlk=tip; BT[2][0].location.x=X-.012+.004*d; BT[2][1].location.x=X-.0225+.004*d
    if s in('s1','h2'):   # сусідка тримає запалену свічку
        c=V((-.20,-.16,1.13)); up=grip(sus,'R',c,sus.r.matrix_world.to_3x3().inverted()@V((.90,-.42,.05)),(.02,-.02,1),.0225,(.5,.5,-.7),45); can.hide_render=flame.hide_render=False if lit>0 else True; can.hide_render=False; can.location=c-V((0,0,.050)); cl=can.location+V((0,0,.125))
        if s=='s1' and t<8.3:   # запальничка в лівій руці: піднести, підпалити, прибрати
            a=ss(6.05,6.75,t)*(1-ss(7.35,8.1,t)); d_=V((-.76,.10,.64)).normalized(); tip=can.location+V((.004,-.003,.110)); tp=V((.16,-.12,1.02)).lerp(tip,a); g_=tp-d_*.285; u_=grip(sus,'L',g_,sus.r.matrix_world.to_3x3().inverted()@V((-.35,-.90,-.25)),sus.r.matrix_world.to_3x3().inverted()@d_,.004,(.6,.4,-.7),50,None,(1,.5,.85,-.2)); lig.rotation_mode='QUATERNION'; lig.rotation_quaternion=V((0,0,1)).rotation_difference(d_); lig.location=tp-d_*.322; lig.hide_render=False; lfl.location=tp-d_*.004; lfl.hide_render=not(6.3<t<7.62)
            if t<=7.05: ml=lfl.location+V((0,0,.012))
        sh=.5; G.update(brow=.9,browO=.3,smile=.15+.75*ss(7.3,7.9,t),cheek=.5*ss(7.3,7.9,t),press=.05,frown=0); sulk=cl.lerp(HE,ss(8.0,8.3,t)) if s=='s1' else HE
        if s=='h2': q=ss(8.8,9.1,t); hlk=IND.lerp(cl,ss(8.6,8.9,t)).lerp(SE,ss(9.4,9.6,t)); hh=.7; D.update(brow=1.1*q,browO=.5*q,wide=.5*q,jaw=.13*q,press=0,frown=0)
    if s in('st','pour','tea','out','btn'):
        for o in stool+[nap,can,flame]: o.hide_render=False
        can.location=(.085,ST.y+.080,NZ+.002); cl=can.location+V((0,0,.125))
        if s=='st': n=min(3,1+int(u/.6))
        else: n=3
        if n>=1: the.hide_render=False
        the.location=(-.125,ST.y+.02,NZ+.002); the.rotation_euler=(0,0,.4); lid.hide_render=n<1; lid.rotation_euler=(0,0,0); lid.location=the.location+V((0,0,.234))
        if s=='pour': lid.location=(-.055,ST.y+.085,NZ+.002)
        A,B_=V((.045,ST.y-.075,NZ+.002)),V((.150,ST.y-.035,NZ+.002))
        if s in('st','pour'):
            c1.rotation_euler=c2.rotation_euler=(0,0,0)
            for o,p,m_ in((c1,A,2),(c2,B_,3)): o.location=p; o.hide_render=n<m_
        if s=='pour':
            a=ss(0,.25,u)*(1-ss(1.45,1.7,u)); fz=lerp(.012,.060,ss(.35,1.5,u)); t1.hide_render=t1.parent.hide_render=False; t1.location.z=fz; r=.0305+.0035*fz/.077; t1.scale=(r/.0335,)*2+(1,); th=math.radians(lerp(60,112,a)); mo=A+V((0,0,.150)); the.rotation_euler=(0,th,0); ax=V((math.sin(th),0,math.cos(th))); dn=V((ax.z,0,-ax.x)); the.location=mo-ax*.262-dn*.026+V((-.05*(1-a),0,.05*(1-a)))
            if .3<u<1.45: stream.hide_render=False; stream.location=(A.x,A.y,A.z+fz); stream.scale=(1,1,(mo.z-A.z-fz+.003)/.16)
            steam(A+V((0,0,.06)),t,0)
        if s in('tea','out','btn'):
            sip=ss(14.7,15.2,t)*(1-ss(15.9,16.3,t)); si2=ss(18.2,18.7,t)*(1-ss(19.3,19.7,t))
            Ri=lambda h,v:h.r.matrix_world.to_3x3().inverted()@V(v)
            p1=V((-.18,-.12,1.10)); m1=lips(sus,.060,-.030); p1=p1.lerp(m1,si2)
            up=grip(sus,'R',p1,Ri(sus,(.80,-.60,.02)),(.0,-.02+.47*si2,1),.034,(.5,.4,-.8),45); c1.location=p1-up*.040; c1.rotation_mode='QUATERNION'; c1.rotation_quaternion=V((0,0,1)).rotation_difference(up); c1.hide_render=t1.hide_render=False; t1.location.z=.064; t1.scale=(1.02,1.02,1)
            p2=V((.13,-.10,1.16)); m2=lips(hl,.060,-.030); p2=p2.lerp(m2,sip)
            up=grip(hl,'R',p2,Ri(hl,(.72,-.69,.02)),(.0,-.02+.47*sip,1),.034,(.6,.3,-.8),45); c2.location=p2-up*.040; c2.rotation_mode='QUATERNION'; c2.rotation_quaternion=V((0,0,1)).rotation_difference(up); c2.hide_render=t2.hide_render=False; t2.location.z=.064; t2.scale=(1.02,1.02,1)
            steam(c1.location+V((0,0,.06)),t,0,4,1-si2); steam(c2.location+V((0,0,.06)),t+.4,4,4,1-sip)
            a=ss(16.5,16.75,t)
            if s=='tea':
                hh=sh=lerp(.55,.8,a); hh-=.4*sip; bh=max(bh,ss(14.75,14.95,t)*(1-ss(16.0,16.2,t)))
                hlk=c2.location.lerp(SE,ss(16.0,16.25,t)*0+ss(14.2,14.4,t)*(1-ss(14.6,14.8,t))).lerp(V((0,-1.0,1.92)),a); sulk=HE.lerp(V((0,-1.0,1.92)),a); D.update(brow=.15+.6*a,smile=.75*(1-a)*(1-sip),cheek=.5*(1-a),frown=0,press=.1,squint=.35*a); G.update(smile=.7*(1-.7*a),cheek=.5,brow=.2,squint=.4*a,frown=0,press=.05)
            else:
                o_=V((1.1,-2.8,1.45)); g=ss(19.6,19.95,t); hlk=o_.lerp(SE,g); sulk=o_.lerp(HE,g); b=ss(19.8,20.05,t)*(1-ss(21.3,21.7,t)); hlk=hlk.lerp(V((X,-.42,1.2)),b); D.update(brow=.35*(1-g),smile=.55*g,cheek=.4*g,frown=0,press=.15); G.update(smile=.6*g,cheek=.45*g,brow=.15,frown=0,press=.1+.2*si2)
                if b>0: hl.arm('L',hl.rest_l,(.5,.7,-.5)); tp=V((X-.0335+.004*pulse(t,20.55,.16)-.022*(1-pulse(t,20.55,.16)),-.42,1.36)); hlk=o_.lerp(SE,g).lerp(tp,b); poke(tp,b)
    CL.data.energy=(3.2*fk*max(lit,.35*ss(6.28,6.33,t) if s=='s1' else 0) if cl else 0)*(1-.5*on); CF.data.energy=(3.0*(1+.4*(fk-1))*lit if cl and s in('s1','h2','tea') else 0)*(1-on); CL.location=cl or (0,0,5); flame.scale=(1+.06*math.sin(tf*23),1,(1+.10*math.sin(tf*17)+.05*math.sin(tf*31))*max(.05,lit)); flame.rotation_euler=(.05*math.sin(tf*7),.06*math.sin(tf*5),0)
    if s in('s1','h2') and lit<=0: flame.hide_render=True
    if cl: CL.location=V(cl)+V((0,0,.012))
    if s=='s1' and t<=7.05: CL.location=ml
    hl.look(hlk,hh); D['blink']=bh; hl.face(**D); sus.look(sulk,sh); G['blink']=bs; sus.face(**G)
    # двері
    op=0 if inn else ss(17.75,18.55,t)*(1-ss(21.0,21.75,t)); dl_.location.x=DX[0]-.44*op; dr_.location.x=DX[1]+.44*op
    # камери
    if s=='two': shot((0,lerp(-2.05,-1.98,k),1.33),(0,.1,1.20),31,(0,.05,1.4),4)
    elif s=='btn': shot((.30,-.70,1.50),(X-.03,-.43,1.33),40,(X-.03,-.44,1.35),4.5)
    elif s=='h1': shot((.10,-.72,1.60),(HE.x-.01,HE.y,HE.z-.055),lerp(44,49,k),hl.eyept(),2.2)
    elif s=='pan': shot((.30,-.76,1.50),(X-.03,-.47,1.33),40,(X-.03,-.47,1.34),4.5)
    elif s=='s1': shot((-.06,-.88,1.34),(-.25,.02,1.30),lerp(40,44,k),sus.eyept(),3.0)
    elif s=='h2': shot((.02,-.70,1.50),(HE.x-.02,HE.y,HE.z-.085),lerp(38,41,k),hl.eyept(),2.4)
    elif s=='st': shot((.05,-.95,1.16),(0,ST.y+.0,NZ+.075),37,(0,ST.y-.02,NZ+.06),5)
    elif s=='pour': shot((.12,-.72,.86),(.03,ST.y-.05,NZ+.085),40,(A.x,A.y,NZ+.06),4)
    elif s=='tea': shot((0,lerp(-1.95,-1.85,k),1.36),(0,.05,1.15),31,(0,.05,1.4),4)
    else: shot((.0,-3.15,1.45),(0,Y0,1.24),36,(0,-.4,1.3),5.6)
    for o in fr+drs+port+hall+inside: o.hide_render=False; o.visible_camera=not inn
    for o in drs+drc: o.hide_render=inn
    slo.hide_render=inn or op>.002
    BT[2][0].location.x=BT[2][0].location.x or X-.012
    rail.hide_render=False
    if s in('st','pour'):
        for h in ALL:
            for o in h.meshes: o.visible_camera=False
    else:
        for h in ALL:
            for o in h.meshes: o.visible_camera=True
    Z.movers=[]
hl.rest_l=hl.W(hl.P['wrist.L'].head); hl.rest_l=V(hl.rest_l)
if __name__=='__main__': run(scene,SHOTS,DUR)
