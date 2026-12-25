# «Безкоштовно», 23 с. S=… FR=a,b STEP=2 python bezkosht.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
sc,M=start('cast5'); rnd=random.Random(6); DUR=23.
import flora; from flora import needle,branch,tree,inst; from mathutils import Matrix
wh=mat('wh',(.80,.80,.76),.45); gr=mat('gr',(.38,.40,.42),.5); blk=mat('blk',(.025,.025,.03),.5); fl=mat('fl',(.20,.205,.21),.6); yel=mat('yel',(.85,.50,.02),.35,coat=.3); blu=mat('blu',(.05,.12,.34),.85); blu2=mat('blu2',(.10,.22,.50),.8); wood=mat('wd',(.35,.19,.09),.5,coat=.2); met=mat('met',(.6,.61,.63),.3,met=.85); redm=mat('redm',(.60,.05,.05),.35); bark=mat('bark',(.16,.09,.05),.9); flora.BK[0]=bark
def B(x0,x1,y0,y1,z0,z1,m,bv=0):
    o=obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0)); 
    if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
    return o
def bar(a,b,r,m,K=14): a,b=V(a),V(b); o=obj(lathe('bar',[(0,0),(r,0),(r,(b-a).length),(0,(b-a).length)],[m],K=K),a); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,0,1)).rotation_difference(b-a); return o
XW,YF,YE,HC=1.26,-1.75,6.2,2.22
B(-XW,XW,YF-.8,YE,-.04,0,fl); B(-XW,XW,YF-.8,YE,HC,HC+.04,wh); B(-XW,XW,YE,YE+.05,0,HC,wh)
for q in(-1,1):
    B(q*XW-.03,q*XW+.03,-.10 if q<0 else YF-.8,YE,0,.86,wh); B(q*XW-.03,q*XW+.03,YF-.8,YE,1.86,HC,wh)
    for y in(-.10,1.42,2.94,4.46,5.98): B(q*XW-.035,q*XW+.035,y-.05,y+.05,.86,1.86,gr)
    for x in(.55,): B(q*x-.09,q*x+.09,YF,YE,HC-.012,HC-.002,mat('tub',(1,.97,.90),.5,e=5.))
    bar((q*.42,-.4,1.93),(q*.42,YE,1.93),.016,yel)
    for y in((2.2,3.8,5.3) if q<0 else(.62,2.2,3.8,5.3)): bar((q*.42,y,0),(q*.42,y,HC),.016,yel)
B(XW-.035,XW+.035,YF-.8,-.10,0,1.86,wh)
# вулиця за вікнами: сутінки, вогні
ng=mat('ng',(.030,.045,.095),1,e=1.); lws=[mat('lw%d'%i,c,.5,e=e) for i,(c,e) in enumerate([((1,.60,.24),7),((1,.80,.5),5),((.55,.75,1),4),((1,.15,.08),5)])]
for q in(-1,1):
    B(q*7-.02,q*7+.02,-9,16,-2,6,ng)
    for i in range(46): y=rnd.uniform(-6,14); z=rnd.uniform(.5,3.6); r_=rnd.uniform(.04,.09); B(q*6.9-.02,q*6.9+.02,y-r_,y+r_,z-r_,z+r_,rnd.choice(lws))
B(-7,-1.32,-9,16,-.36,-.30,mat('snow',(.75,.80,.88),.8)); bar((-2.55,-1.35,-.3),(-2.55,-1.35,2.0),.022,mat('stp',(.5,.5,.52),.4,met=.6)); zu=obj(quad('zu',.42,.588,mat('zum',im='zup',r=.4,e=.5)),(-2.515,-1.35,1.72),-math.pi/2); area((-2.4,-1.0,3.2),(-2.5,-1.0,0),.8,.8,38,(1,.78,.50))
for i in range(9): B(-6.0,-5.9,-4+i*.9,-3.55+i*.9,-.3,1.1+.2*(i%2),mat('zab%d'%i,(.10,.11,.14),.9))
gl=mat('glass',(.75,.85,.95),.25); gp=gl.node_tree.nodes['Principled BSDF'].inputs; gp['Alpha'].default_value=.16
for q in(-1,1): obj(mesh('gls',[(q*XW,-.05 if q<0 else YF,.86),(q*XW,YE,.86),(q*XW,YE,1.86),(q*XW,-.05 if q<0 else YF,1.86)],[(0,1,2,3)],[gl]))
# передня стінка (кабіна) — за спиною діда; двері ліворуч
B(-XW,XW,YF-.03,YF+.03,0,.95,wh); B(-XW,XW,YF-.03,YF+.03,1.88,HC,wh); B(-.03,.03,YF-.03,YF+.03,.95,1.88,gr); obj(quad('cab',2.5,.93,mat('cabg',(.03,.04,.06),.15)),(0,YF-.01,1.415))
sfree=obj(quad('sf',.80,.27,mat('sfm',im='free',r=.5,e=.25)),(-.02,YF+.036,2.065)); B(-.36,.36,1.52,1.58,1.965,2.145,blk,.01); led=obj(quad('led',.68,.136,mat('ledm',im='kinc',r=.4,e=3.)),(0,1.517,2.055),math.pi); led2=obj(quad('led2',.70,.14,mat('ledn',im='kolo',r=.4,e=3.)),(0,1.517,2.055),math.pi)
dfr=[B(-XW-.03,-XW+.03,-1.62,-1.55,0,1.95,gr),B(-XW-.03,-XW+.03,-.17,-.10,0,1.95,gr)]
dr=[B(-XW-.02,-XW+.02,-1.55,-.865,.02,1.88,gr),B(-XW-.02,-XW+.02,-.855,-.17,.02,1.88,gr)]
# валідатор
VP=V((.40,-.62,0)); vpo=bar((.40,-.62,0),(.40,-.62,HC),.016,yel); vb=B(.33,.47,-.60,-.54,1.08,1.34,blu2,.012); vs_=obj(quad('vs',.115,.161,mat('vsm',im='valid',r=.35,e=.5)),(.40,-.538,1.235)); vl=mat('vl',(.1,1,.2),.4,e=0); vlo=obj(lathe('vl',[(0,0),(.009,0),(.009,.004),(0,.004)],[vl]),(.40,-.540,1.115)); vlo.rotation_euler=(-math.pi/2,0,0)
card=obj(mesh('card',[(-.0428,.0006,-.027),(.0428,.0006,-.027),(.0428,.0006,.027),(-.0428,.0006,.027),(-.0428,-.0006,-.027),(.0428,-.0006,-.027),(.0428,-.0006,.027),(-.0428,-.0006,.027)],[(1,0,3,2),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[mat('cardm',(.06,.30,.16),.3)])); st_=obj(box('cs',.0856,.0004,.010,blk),(0,.0010,.008)); st_.parent=card; ch_=obj(box('cc',.012,.0006,.010,mat('chp',(.8,.55,.15),.3,met=.8)),(.025,.0010,-.012)); ch_.parent=card
# крісла: два ряди з кожного боку
def seat(x,y):
    o=B(x-.22,x+.22,y-.22,y+.20,.40,.47,blu,.03); p=obj(box('sb',.44,.07,.62,blu),(x,y+.235,.44)); p.rotation_euler=(-.13,0,0); p.modifiers.new('b','BEVEL').width=.03; B(x-.18,x+.18,y+.27,y+.29,.5,1.0,gr); B(x-.03,x+.03,y-.02,y+.04,0,.40,gr)
SX=(.63,1.02)
for q in(-1,1):
    for y in(1.05,2.55,3.6,4.65):
        for x in(.66,1.02) if y>2 else(.66,1.03): seat(q*x,y)
# килим на вікні праворуч, фіранка й вазон ліворуч
o=obj(mesh('ky',[(XW-.045,.05,.72),(XW-.045,1.36,.72),(XW-.045,1.36,1.90),(XW-.045,.05,1.90)],[(3,2,1,0)],[mat('kym',im='kylym',r=.95)],uv=[[(1,1),(1,0),(0,0),(0,1)]]))
cur=mat('cur',(.86,.80,.62),.9); vs=[];fs=[]
for k,(y0,y1) in enumerate(((.16,.46),(1.04,1.38))):
    n=len(vs); N=26
    for j in range(2):
        for i in range(N+1): vs.append((-XW+.07+.016*math.sin(i*1.5),lerp(y0,y1,i/N),.80 if j==0 else 1.90))
    fs+=[(n+i,n+i+1,n+N+2+i,n+N+1+i) for i in range(N)]
obj(mesh('cu',vs,fs,[cur],sm=True)).modifiers.new('s','SOLIDIFY').thickness=.003; bar((-XW+.07,-.05,1.905),(-XW+.07,1.42,1.905),.008,wood)
B(-XW+.03,-XW+.20,.45,.98,.86,.885,wood); terra=mat('terra',(.50,.17,.08),.7); grn=mat('grn',(.06,.26,.06),.6); obj(lathe('vz',[(0,0),(.042,0),(.058,.09),(.05,.09),(0,.085)],[terra]),(-XW+.12,.72,.885))
for i in range(16):
    a=i*2.4; r_=.05+.012*(i%4); p=V((-XW+.12+r_*math.cos(a)*.8,.72+r_*math.sin(a),1.02+.012*(i%5))); o=obj(mesh('lf',[(-.022,0,0),(0,-.004,-.03),(.022,0,0),(0,.004,.035)],[(0,1,2,3)],[grn]),p,a); o.rotation_euler=(.7,0,a+1.57); bar((-XW+.12,.72,.965),p,.0015,grn,6)
for i in range(4): obj(lathe('fl',[(0,0),(.016,.006),(.012,.014),(0,.012)],[redm],K=9),(-XW+.12+.03*math.cos(i*1.7),.72+.035*math.sin(i*1.7),1.09+.012*(i%2)))
# ялинка в проході ззаду
spr=needle('spr',(.030,.115,.055)); BR=[branch('brs%d'%i,spr,13,.050,.0034,i) for i in range(3)]; T=tree('TT',1.35,.42,BR,.105,10,.16,2); EL=V((-.02,3.05,.16)); inst(T,EL,.3); obj(lathe('el',[(0,0),(.10,0),(.13,.17),(.115,.17),(.11,.15),(0,.15)],[redm],K=30),(EL.x,EL.y,0))
bl=[mat('bl%d'%i,c,.4,e=8) for i,c in enumerate([(1,.2,.08),(1,.7,.12),(.15,.8,.25),(.25,.45,1)])]; gold=mat('gold',(.9,.55,.12),.25,met=.9)
for i in range(44): a=i*2.2; z=.30+i*.0265; r_=.40*(1-(z-.16)/1.36)+.012; obj(lathe('bu',[(0,-.008),(.009,0),(0,.010)],[bl[i%4]],K=8),(EL.x+r_*math.cos(a),EL.y+r_*math.sin(a),EL.z+z))
for i in range(12): a=i*2.9+.5; z=.32+i*.085; r_=.40*(1-(z-.16)/1.36); obj(lathe('kul',[(0,-.028)]+[(.028*math.cos(b),.028*math.sin(b)) for b in(-1,-.5,0,.5,1)]+[(0,.03)],[redm if i%2 else gold],K=18),(EL.x+r_*math.cos(a),EL.y+r_*math.sin(a),EL.z+z-.03))
st=[(.075*(1 if i%2==0 else .42)*math.sin(i*math.pi/5),0,.075*(1 if i%2==0 else .42)*math.cos(i*math.pi/5)) for i in range(10)]; o=obj(mesh('star',st+[(0,-.018,0),(0,.018,0)],[(i,(i+1)%10,10) for i in range(10)]+[((i+1)%10,i,11) for i in range(10)],[gold]),(EL.x,EL.y,EL.z+1.42))
for q in(0,1):
    for i in range(24): y=lerp(-.2,5.8,i/23); obj(lathe('gb',[(0,-.012),(.010,0),(0,.014)],[bl[(i+q)%4]],K=8),((-.42 if q else .42),y,1.895-.035*abs(math.sin(i*1.05))))
# мотузка з пранням поперек салону
RY=2.02; RZ=lambda x:1.86-.05*(1-(x/.95)**2); 
for i in range(14): a,b=lerp(-1.2,1.2,i/14),lerp(-1.2,1.2,(i+1)/14); bar((a,RY,1.86-.05*(1-(a/1.2)**2)),(b,RY,1.86-.05*(1-(b/1.2)**2)),.003,wh,6)
def cloth_(n,poly,x,m,w=0):
    vs=[(px,.010*math.sin(px*38+i)+.008*math.sin(pz*21),pz) for i,(px,pz) in enumerate(poly)]; o=obj(mesh(n,vs,[tuple(range(len(vs)))],[m]),(x,RY,1.86-.05*(1-(x/1.2)**2)+.004)); o.modifiers.new('s','SOLIDIFY').thickness=.006
    for px in(min(p[0] for p in poly if p[1]>-.02),max(p[0] for p in poly if p[1]>-.02)): B(x+px*.8-.004,x+px*.8+.004,RY-.012,RY+.012,o.location.z-.045,o.location.z+.02,wood)
    return o
tsh=[(-.10,0),(-.20,-.04),(-.27,-.15),(-.20,-.20),(-.155,-.15),(-.155,-.50),(.155,-.50),(.155,-.15),(.20,-.20),(.27,-.15),(.20,-.04),(.10,0),(.05,-.035),(-.05,-.035)]; sock=[(-.04,0),(-.04,-.20),(-.045,-.25),(-.13,-.27),(-.13,-.32),(.0,-.33),(.04,-.28),(.04,0)]; short=[(-.17,0),(-.20,-.30),(-.03,-.30),(0,-.13),(.03,-.30),(.20,-.30),(.17,0)]
cloth_('ts',tsh,-.72,mat('c1',(.72,.74,.78),.9)); cloth_('sh',short,.98,mat('c2',(.08,.20,.45),.9)); cloth_('so1',sock,.52,mat('c3',(.62,.10,.08),.95)); cloth_('so2',sock,.70,mat('c4',(.62,.10,.08),.95)); cloth_('so3',sock,-.25,mat('c5',(.75,.60,.12),.95))
# взуття біля дверей, табличка, килимок
B(-1.14,-.48,-.02,.42,.0,.012,mat('kmk',(.16,.10,.06),.95)); sh_=obj(quad('ssh',.38,.27,mat('sshm',im='s_shoes',r=.7)),(-.985,-.01,1.40),math.pi); [bar((-.985+q*.15,-.008,1.53),(-.985+q*.15,-.008,HC),.0022,blk,6) for q in(-1,1)]
def boot(x,y,m,h=.13,r=0):   # черевик носом у -Y
    vs=[];fs=[]; P=[(-.045,.13,0),(-.05,.05,0),(-.042,-.05,0),(-.030,-.13,0),(0,-.155,0),(.030,-.13,0),(.042,-.05,0),(.05,.05,0),(.045,.13,0),(0,.145,0)]
    for z,k,yk in((0,1,1),(.03,1.04,1.02),(.065,.95,.92)): vs+=[(a*k,b*yk,z if b>-.0 or z<.05 else z-.012) for a,b,_ in P]
    for z in(.10,h): vs+=[(a*.82,max(b,.0)*.9+.02,z) for a,b,_ in P]
    n=len(P)
    for j in range(4): fs+=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n)]
    fs.append(tuple(range(n))[::-1]); o=obj(mesh('bt',vs,fs,[m],sm=True),(x,y,.012),r); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.006; q=o.modifiers.new('d','SUBSURF'); q.levels=1; q.render_levels=2; return o
bm=[mat('bm%d'%i,c,.5) for i,c in enumerate([(.09,.045,.02),(.03,.03,.035),(.35,.07,.10),(.10,.14,.08)])]
for i,(x,m) in enumerate(((-1.03,1),(-.82,2),)): boot(x-.052,.20,bm[m],.20 if m==2 else .13,.05); boot(x+.052,.21,bm[m],.20 if m==2 else .13,-.06)
MY=[boot(-.665,.20,bm[0],.13,.02),boot(-.560,.205,bm[0],.13,-.03)]
# капці
pl=mat('pled',(.45,.06,.05),.95); t=pl.node_tree; ch=t.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value=60; ch.inputs[1].default_value=(.50,.06,.05,1); ch.inputs[2].default_value=(.10,.07,.20,1); tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],ch.inputs[0]); t.links.new(ch.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])
def slipper(k=1.):
    vs=[];fs=[];mi=[]; O=[(.050*math.sin(a)*(1.0 if math.cos(a)<0 else .92),-.02-.145*math.cos(a)) for a in [TAU*i/28 for i in range(28)]]
    for z in(0,.018): vs+=[(x*1.04,y*1.03,z) for x,y in O]
    fs=[(i,(i+1)%28,28+(i+1)%28,28+i) for i in range(28)]+[tuple(range(28))[::-1],tuple(range(28,56))]; mi=[1]*30; n=len(vs); A_=9;R_=8
    for j in range(R_+1):      # верх: півкупол над носком
        y=-.165+.135*j/R_; w=.050*math.sqrt(max(.02,1-((y+.06)/.108)**2)) if y<-.06 else .050; h=.018+.062*math.sin(min(1,(j+.35)/R_*1.05)*math.pi/2)
        for i in range(A_+1): a=math.pi*i/A_; vs.append((w*1.05*math.cos(a),y,.018+(h-.018)*math.sin(a)**.8))
    for j in range(R_):
        for i in range(A_): a=n+j*(A_+1)+i; fs.append((a,a+1,a+A_+2,a+A_+1)); mi.append(0)
    return obj(mesh('sl',vs,fs,[pl,mat('sole',(.10,.07,.05),.9)],mi,sm=True))
SL=[slipper(),slipper()]; KS=[slipper(),slipper()]; o_=[q.modifiers.new('s','SOLIDIFY') for q in SL+KS]
for q in o_: q.thickness=.005
# світло
for y in(-.9,.7,2.3,3.9): area((0,y,HC-.03),(0,y,0),1.3,.5,17,(1,.95,.86))
area((0,.55,1.95),(0,-.6,1.4),.8,.5,9,(1,.93,.82)); area((0,-1.0,2.0),(0,1.3,1.1),1.0,.5,13,(1,.92,.80)); area((-2.4,.8,1.7),(0,.8,1.0),1.0,1.,14,(.45,.60,1)); Z.BG[0].default_value=(.5,.6,.9,1); Z.BG[1].default_value=.04
# --- мешканці
import bmesh
def roll_up(nm,suit,zc,zk):
    b=bpy.data.objects[nm+'.body']
    for m in b.modifiers:
        if m.type=='MASK' and m.name.startswith('Delete') and m.vertex_group in b.vertex_groups: b.vertex_groups[m.vertex_group].remove([v.index for v in b.data.vertices if v.co.z<zk])
    o=bpy.data.objects[nm+'.'+suit]; bm_=bmesh.new(); bm_.from_mesh(o.data); bmesh.ops.delete(bm_,geom=[v for v in bm_.verts if v.co.z<zc],context='VERTS'); bm_.to_mesh(o.data); bm_.free()
roll_up('santa','male_casualsuit01',.34,.40)
bh_=[o for o in bpy.data.objects if o.name.startswith('baba.') and 'cloche' in o.name][0]; bh_.data.materials.clear(); bh_.data.materials.append(knit('kb',(.80,.74,.66),(.10,.22,.42))); 
did=Human('did2',(-.02,-.62,0),180); bab=Human('baba',(.68,1.12,0),4); san=Human('santa',(-1.02,1.12,0),4); kas=Human('kasa',(-.12,1.72,0),200); ALL=[did,bab,san,kas]; POM=pompon(bab,bh_,mat('pomb',(.12,.26,.50),.95))
def relax(h,o=.12):
    h.legs(6); h.hang(o)
    for q in 'LR': h.curl(q,{2:(5,8,6),3:(7,10,7),4:(9,12,8),5:(10,12,8)}); h.thumb(q,1,.92,.22,.30)
def sit(h,z,sp=5):
    h.legs(6-sp)
    for q,g in(('L',1),('R',-1)): h.rot('upperleg01.'+q,'X',-86); h.rot('lowerleg01.'+q,'X',84)
    hp=(h.P['upperleg01.L'].head+h.P['upperleg01.R'].head)/2; h.r.location.z=z+.105-hp.z; h.r.location.y-=0; bpy.context.view_layer.update()
relax(did); did.keep(); STAND={b.name:b.matrix_basis.copy() for b in did.P}
did.reset(); did.legs(-1); did.hang(.14); sit(did,.47,5); SITP={b.name:b.matrix_basis.copy() for b in did.P}; SITZ=did.r.location.z; did.r.location.z=0
for h in(bab,san): h.hang(.14); sit(h,.47,3 if h is san else 6); h.keep()
relax(kas,.14); kas.keep()
for h in ALL: h.up(); h.auto=True
# ковдра на колінах бабусі
def lap(h,m,yo=0,w=.30):
    c=h.W((h.P['upperleg01.L'].head+h.P['upperleg01.R'].head)/2); k=h.W((h.P['lowerleg01.L'].head+h.P['lowerleg01.R'].head)/2); vs=[];N=26;K=34
    for j in range(K+1):
        s=j/K*1.05; 
        for i in range(N+1):
            u=(i/N-.5)*2; d=c.y-k.y+.10
            if s<d: y,z=c.y-.02-s,k.z+.105-.02*u*u
            else: y,z=k.y-.115-.035*min(1,(s-d)*3),k.z+.095-(s-d)
            e=max(0,abs(u)-.72)/.28; z-=e*e*.16 if s<d else 0; vs.append((c.x+u*w*(1+.10*(s>d)*(s-d))+.006*math.sin(j*.9),y+.012*math.sin(u*14+j*.12)*(1 if s>d else .4)+.03*u*u*(s>d),max(.02,z+.004*math.sin(u*9+j*.7))))
    return obj(mesh('lap',vs,[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i) for j in range(K) for i in range(N)],[m],sm=True))
blan=mat('blan',(.10,.30,.32),.95); t=blan.node_tree; ck=t.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value=11; ck.inputs[1].default_value=(.05,.22,.26,1); ck.inputs[2].default_value=(.70,.62,.42,1); tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],ck.inputs[0]); t.links.new(ck.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])
LAP=lap(bab,blan); LP=bab.W((bab.P['lowerleg01.L'].head+bab.P['lowerleg01.R'].head)/2)
# плетиво: шарф від спиць до підлоги й уздовж проходу
yarn=mat('yarn',(.72,.16,.10),.95); t=yarn.node_tree; wv=t.nodes.new('ShaderNodeTexWave'); wv.bands_direction='Y'; wv.inputs['Scale'].default_value=9; tc=t.nodes.new('ShaderNodeTexCoord'); cr=t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.60,.06,.05,1); cr.color_ramp.elements[1].color=(.86,.72,.40,1); cr.color_ramp.elements[0].position=.48; cr.color_ramp.elements[1].position=.52; t.links.new(tc.outputs['UV'],wv.inputs[0]); t.links.new(wv.outputs[1],cr.inputs[0]); t.links.new(cr.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']); ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=160; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.004; t.links.new(tc.outputs['Object'],ns.inputs[0]); t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
KN=V((LP.x-.02,LP.y+.12,LP.z+.27))
def ribbon(pts,w,n='rib',wd=None):    # стрічка вздовж точок, ширина по X (або задана)
    vs=[];uv=[];L=0; ls=[0]
    for a,b in zip(pts,pts[1:]): L+=(b-a).length; ls.append(L)
    for j,p in enumerate(pts):
        d=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized(); x=V((1,0,0)) if wd is None else wd(j); x=(x-d*x.dot(d)).normalized()
        for i in range(5): vs.append(p+x*(i/4-.5)*w)
    fs=[(j*5+i,j*5+i+1,(j+1)*5+i+1,(j+1)*5+i) for j in range(len(pts)-1) for i in range(4)]; uv=[[(i/4,ls[j]),((i+1)/4,ls[j]),((i+1)/4,ls[j+1]),(i/4,ls[j+1])] for j in range(len(pts)-1) for i in range(4)]
    o=obj(mesh(n,vs,fs,[yarn],uv=uv,sm=True)); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.010; q=o.modifiers.new('d','SUBSURF'); q.levels=1; q.render_levels=2; return o
zt=LP.z+.125; pts=[KN+V((0,-.066,.082)),KN+V((0,-.092,.05)),KN+V((0,-.105,.01)),V((KN.x,KN.y-.12,zt+.045)),V((KN.x,LP.y,zt)),V((KN.x,LP.y-.09,zt-.015)),V((KN.x,LP.y-.150,zt-.08)),V((KN.x-.01,LP.y-.165,.28)),V((KN.x-.02,LP.y-.175,.08)),V((KN.x-.05,LP.y-.24,.022)),V((KN.x-.16,LP.y-.36,.018)),V((KN.x-.36,LP.y-.42,.020)),V((KN.x-.55,LP.y-.30,.018)),V((KN.x-.62,LP.y-.02,.018)),V((KN.x-.60,LP.y+.45,.018)),V((KN.x-.66,LP.y+.95,.018))]
def smooth(p,n=5):
    o=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for k in range(n): u=k/n; o.append(.5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    return o+[p[-1]]
SP=smooth(pts); SCR=ribbon(SP,.17,wd=lambda j:V((1,0,0)) if SP[j].z>.05 else (V((0,0,1)).cross((SP[min(j+1,len(SP)-1)]-SP[j-1]).normalized())*-1))
ND=[obj(lathe('nd',[(0,-.02),(.0065,-.018),(.0065,-.010),(.0028,-.008),(.0028,.27),(0,.285)],[met,redm],lambda j,i:1 if j<3 else 0,K=10)) for _ in(0,1)]
ball=obj(lathe('kl',[(0,-.055)]+[(.055*math.cos(b),.055*math.sin(b)) for b in [math.radians(-75+i*15) for i in range(11)]]+[(0,.055)],[yarn],K=24),(LP.x+.17,LP.y+.02,LP.z+.17))
# таз із водою під ногами сантехніка-сусіда
FT=san.W((san.P['foot.L'].head+san.P['foot.R'].head)/2); wat=mat('wat',(.55,.75,.82),.05); wat.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.45; basin=obj(lathe('taz',[(0,.004),(.19,.004),(.235,.15),(.245,.155),(.240,.145),(.200,.012),(0,.012)],[mat('tazm',(.05,.30,.55),.3)],K=48),(FT.x,FT.y-.09,0)); obj(lathe('wtr',[(0,0),(.222,0)],[wat],K=40),(FT.x,FT.y-.09,.112)); cupm=mat('cupm',(.12,.42,.20),.3); cupi=mat('cupi',(.85,.84,.80),.4)
def cup(m): 
    o=obj(lathe('cup',[(0,0),(.028,0),(.031,.004),(.036,.075),(.0365,.078),(.0345,.077),(.0300,.008),(0,.008)],[m,cupi],lambda j,i:1 if j>4 else 0,K=36)); q=obj(lathe('te',[(0,0),(.0345,0)],[mat('tea',(.30,.09,.015),.12)],K=30)); q.parent=o; q.location=(0,0,.066); return o
c1,c2=cup(cupm),cup(redm)
sm=mat('smk',(1,1,1),1); sp=sm.node_tree.nodes['Principled BSDF'].inputs; t=sm.node_tree; nt=t.nodes.new('ShaderNodeTexCoord'); sg=t.nodes.new('ShaderNodeTexGradient'); sg.gradient_type='SPHERICAL'; mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(30,30,16); mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=.16; t.links.new(nt.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],sg.inputs[0]); t.links.new(sg.outputs[1],mu.inputs[0]); t.links.new(mu.outputs[0],sp['Alpha']); smk=[obj(mesh('sm',[(-.04,0,-.07),(.04,0,-.07),(.04,0,.07),(-.04,0,.07)],[(0,1,2,3)],[sm])) for _ in range(9)]
def steam(p,t,k0,n,g=1.,wd=.0):
    for i in range(n): o=smk[k0+i]; u=(t*.45+i/n)%1; o.location=V(p)+V((wd*math.sin(i*2.4)+.012*math.sin(t*1.3+i*2)*u,-.004*i,.03+.13*u)); q=(.35+.9*u)*g; o.scale=(q,1,q); o.hide_render=g<.1
DE=did.eyept(); BE,SE,KE=bab.eyept(),san.eyept(),kas.eyept(); print('eyes',DE,BE,SE,KE,'LP',LP,'FT',FT,'SITZ',SITZ)
SHOTS=[(0,'in'),(2.2,'val'),(3.5,'f1'),(5.4,'see'),(8.2,'kn'),(9.9,'sign'),(11.2,'f2'),(12.9,'sl'),(14.4,'feet'),(16.0,'end'),(17.3,'door'),(18.8,'end')]
Ri=lambda h,v:h.r.matrix_world.to_3x3().inverted()@V(v)
def cupat(h,sd,o,p,q,F):
    up=grip(h,sd,p,Ri(h,F),Ri(h,(0,0,1))+V((0,.55*q,0)),.034,(.6,.3,-.8),48); o.location=p-up*.031; o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,0,1)).rotation_difference(up)
def lips(h,out,up): return h.W((h.P['oris05'].head+h.P['oris01'].head)/2)+h.r.matrix_world.to_3x3()@V((0,-out,up))
def open_(h,q):
    for b in h.P:
        if b.name.startswith('finger') and b.name.endswith(q): b.matrix_basis.identity()
    h.up()
    for fi,g in((2,6),(4,-7),(5,-15)): h.rot('finger%d-1.%s'%(fi,q),h.frame(q)[2],g*(1 if q=='R' else -1))
SN=[]
def snow_on():
    from mathutils.bvhtree import BVHTree
    did.base=STAND; did.r.location=(-.02,-.62,0); did.r.rotation_euler=(0,0,math.pi); did.reset(); did.up(); dg=bpy.context.evaluated_depsgraph_get(); vs=[];fs=[]
    for o in did.meshes:
        if any(x in o.name for x in('fedora','suit')): e=o.evaluated_get(dg); me=e.to_mesh(); n=len(vs); vs+=[e.matrix_world@v.co for v in me.vertices]; fs+=[tuple(n+i for i in p_.vertices) for p_ in me.polygons]; e.to_mesh_clear()
    bv=BVHTree.FromPolygons(vs,fs); sm_=mat('snf',(.90,.93,1),.8); pv=[];pf=[]; q_=random.Random(3)
    for i in range(1500):
        x,y=did.r.location.x+q_.gauss(0,.16),did.r.location.y+q_.gauss(.02,.07); h=bv.ray_cast(V((x,y,2.2)),V((0,0,-1)),1.0)
        if not h[0] or h[1].z<.45 or h[0].z<1.36: continue
        k_=q_.uniform(.003,.0075); n=len(pv); c=h[0]; pv+=[tuple(c+V((k_*math.cos(TAU*j/6),k_*math.sin(TAU*j/6),0))) for j in range(6)]+[tuple(c+V((0,0,k_*.8)))]; pf+=[(n+j,n+(j+1)%6,n+6) for j in range(6)]
    SN.append(obj(mesh('snw',pv,pf,[sm_],sm=True)))
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0; END=s in('end','door')
    did.base=SITP if END else STAND; did.r.location=(.0,.0,0) if 0 else ((.70,.10,0) if 0 else (-.02,-.62,0)); did.r.rotation_euler=(0,0,math.pi)
    if END: did.r.location=(-1.03+.0,1.12,SITZ); did.r.rotation_euler=(0,0,0); did.r.location=(-.62,1.12,SITZ)
    if s=='see': did.r.location=(-.36,-.62,0)
    if s=='val': did.r.location=(.40,-.08,0); did.r.rotation_euler=(0,0,0)
    if s=='feet': did.r.location=(-.30,.10,0); did.r.rotation_euler=(0,0,math.pi*0)
    bpy.context.view_layer.update()
    for h in ALL: h.reset()
    did.rot('spine03','X',2+.4*math.sin(t*1.8)); bab.rot('spine03','X',7+.3*math.sin(t*1.5)); san.rot('spine03','X',-2+.35*math.sin(t*1.4+2)); kas.rot('spine03','X',1+.3*math.sin(t*1.7+1))
    # бабуся плете
    w=t*7.5; 
    for q,sg_ in(('R',-1),('L',1)):
        p=KN+V((sg_*.112,-.022,.055+.007*math.sin(w+(0 if sg_<0 else math.pi)))); d=V((-sg_*.90,-.36+.05*math.sin(w),.20+.07*math.sin(w+sg_))).normalized(); grip(bab,q,p,Ri(bab,(-sg_*.40,-.90,.0)),d.copy() if 0 else Ri(bab,(-sg_*.62,-.20,.72)),.006,(.75,.25,-.6),40); n_=ND[0 if sg_<0 else 1]; n_.location=p-d*.05; n_.rotation_mode='QUATERNION'; n_.rotation_quaternion=V((0,0,1)).rotation_difference(d)
    # сусід із чаєм, ноги в тазу
    sip=ss(6.6,7.1,t)*(1-ss(7.8,8.2,t)); ps=san.W(san.P['spine01'].head)*0+V((san.r.location.x+.02,FT.y+.10,1.02)); cupat(san,'R',c1,ps.lerp(lips(san,.050,-.036),sip),sip,(.74,-.66,.02)); steam(c1.location+V((0,0,.06)),t,0,3,1-sip); steam((FT.x,FT.y-.09,.10),t+.3,3,3,1.6,.10)
    # тітка розвішує прання: руки до мотузки
    for q,x in(('R',.02),('L',-.24)): kas.arm(q,V((x,RY-.09,1.70+.012*math.sin(t*3+x*9))),(.7 if q=='L' else -.7,.5,-.5)); kas.hand(q,Ri(kas,(0,.35,.94)),Ri(kas,(.9 if q=='L' else -.9,.1,0)) ,45); kas.curl(q,{2:(30,38,20),3:(34,40,22),4:(38,42,24),5:(42,44,24)}); kas.thumb(q,1,.7,.6,.0); Z.miss=max(Z.miss,kas.miss)
    for j,q in enumerate('RL'): f=kas.W(kas.P['foot.'+q].head); yw=kas.r.rotation_euler.z+math.radians(9 if q=='L' else -9); KS[j].location=(f.x+.052*math.sin(yw),f.y-.052*math.cos(yw),.004); KS[j].rotation_euler=(0,0,yw)
    DE_=did.W((did.P['eye.L'].head+did.P['eye.R'].head)/2)
    # --- гра
    D=dict(brow=.1,frown=.1,press=.1); G=dict(down=.05,press=.15,smile=.15); N_=dict(smile=.3,press=.1); K=dict(press=.15); lk=V((0,3,1.5)); bl_=KN; sl_=V((-.5,-1.2,1.3)); kl=V((-.12,RY,1.8)); hh=.55; bh=.35; sh=.45; kh=.4
    bd=max(pulse(t,1.1,.1),pulse(t,4.0,.1),pulse(t,11.5,.1),pulse(t,12.3,.22)*1.2,pulse(t,17.2,.1),pulse(t,19.5,.1),pulse(t,21.6,.25)*1.2); bb=max(pulse(t,8.5,.1),pulse(t,18.4,.1)); bs=max(pulse(t,6.2,.1),pulse(t,18.9,.1)); bk=pulse(t,6.9,.1)
    for o in(card,st_,ch_,c2,SCE,*SL,*smk[6:]): o.hide_render=True
    if s=='in':      # змерз: тре долоні
        sv=math.sin(t*15)*.5+math.sin(t*22)*.4; D.update(brow=.6,browD=.35,squint=.5,stretch=.45,press=.45,frown=.35); lk=V((.2,2.,1.5)); did.rot('spine03','Y',.5*sv)
        for q,g in(('R',1),('L',-1)): rb=.022*math.sin(t*13)*g; c=did.r.location+V((0,.300+rb,1.18)); open_(did,q); did.arm(q,c+V((g*.070,-.085,-.045)),(-.8 if q=='R' else .8,.2,-.55)); did.hand(q,V((g*.10,-.80,.62)),V((0,.62,.80)),50); did.thumb(q,1,.95,.10,.25); Z.miss=max(Z.miss,did.miss); Z.flex=max(Z.flex,did.flex)
    if s=='val':
        a=ss(2.3,2.75,t)*(1-ss(3.25,3.6,t)); p=V((.385,lerp(-.40,-.510,a),1.105)); did.r.location.y-=max(0,.11*a-.045); did.up(); card.hide_render=False
        pn=V((0,.97,-.22)).normalized(); card.location=p; card.rotation_euler=(-.223,0,0); pinch(did,'R',p+V((-.030,0,.0)),pn,F=(.93,-.10,.12),fs=(2,3),pole=(.8,.5,-.5),lim=50,fk=.0,nk=.027,once=True)
        ok=2.78<t<3.4; vl.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=14 if ok else .2; bpy.data.materials['vsm'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.6 if ok and int(t*12)%4<2 else .5; st_.hide_render=ch_.hide_render=False; lk=p
    if s=='f1':
        a=ss(4.35,4.6,t); D.update(brow=.15+1.2*a,browO=.95*a,wide=1.2*a,smile=.75*(1-a),cheek=.45*(1-a),jaw=.03+.10*a,press=0,frown=0); lk=V((.40,-.54,1.24)).lerp(V((.1,2.2,1.45)),ss(4.1,4.35,t)); lk+=V((.5*math.sin((t-4.6)*3)*ss(4.7,4.9,t),0,0))
    if s=='see': did.rot('spine03','X',0); lk=V((.3*math.sin(t*2),2,1.3))
    if s=='kn': r=ss(8.75,9.0,t); bl_=KN.lerp(DE_,r*(1-ss(9.45,9.7,t))).lerp(V((-.5,.6,.3)),ss(9.45,9.7,t)); G.update(brow=.75*r,browO=.55*r,browD=0,press=.35*r,smile=.1,down=.05*(1-r)); bh=.3+.12*r
    if s in('see','kn','end') and s!='kn': bl_=KN.lerp(DE_,ss(7.2,7.5,t) if s=='see' else 0)
    if s=='f2':
        a=ss(11.45,11.7,t); b=ss(12.05,12.3,t); lk=V((-.52,.62,1.42)).lerp(V((0,-.35,.0)),a*(1-b)).lerp(V((.4,1.5,1.4)),b); hh=.5-.24*a*(1-b); D['blink']=.0; D.update(brow=.55,browO=.3*b,shrug=.8*b,frown=.55*b,press=.2)
    if s=='sl':      # дістає капці
        a=ss(12.95,13.4,t); hp=did.r.location+V((.02,.33,1.16)); p=V((.0,-.36,.95)).lerp(hp,a); 
        did.reset()
        for j,(q,o) in enumerate(zip('RL',SL)):
            if q=='L': continue
            c=p+V((-.02,0,0)); u_=grip(did,'R',c,Ri(did,(-.75,.62,.10)),Ri(did,(-.05,-.05,1)),.017,(.55,.3,-.8),50)
            t_=V((-.93,.33,-.02)).normalized(); n_=V((.18,.42,.88)); n_=(n_-t_*n_.dot(t_)).normalized(); x_=(-t_).cross(n_); R2=Matrix((x_,-t_,n_)).transposed()
            for j2,o2 in enumerate(SL): o2.hide_render=False; o2.rotation_euler=R2.to_euler(); o2.location=c-R2@V((.047*(j2*2-1),.080,.012))
        lk=(p+V((0,.25,.18))).lerp(V((.7,1.6,1.62)),ss(13.6,13.85,t)); hh=.5; D.update(brow=.5,smile=.85*ss(13.6,13.9,t),cheek=.45*ss(13.6,13.9,t),press=.2,frown=0)
    if s=='feet':
        for o in did.meshes:
            if 'shoes' in o.name: o.hide_render=True
    sh_vis=not(s in('feet',) or END)
    if s=='feet' or END:
        for j,q in enumerate('RL'):
            f=did.W(did.P['foot.'+q].head); tw=.10*math.sin(t*5+j*1.5)*ss(15.0,15.2,t)*(1-ss(15.7,15.9,t)) if s=='feet' else 0; o=SL[j]; o.hide_render=False; o.rotation_euler=(0,0,did.r.rotation_euler.z+(-.10 if q=='R' else .10)); o.location=(f.x,f.y-.052,.004+max(0,tw)*.15)
    if END:
        sp_=ss(19.5,20.0,t)*(1-ss(20.7,21.1,t)); c2.hide_render=False; cupat(did,'R',c2,V((-.66,FT.y+.13,1.04)).lerp(lips(did,.050,-.036),sp_),sp_,(.74,-.66,.02)); steam(c2.location+V((0,0,.06)),t+.7,6,3,1-sp_); SCE.hide_render=False
        kn_=did.W(did.P['lowerleg01.L'].head); did.arm('L',V((kn_.x+.012,kn_.y+.175,kn_.z+.115)),(.75,.55,-.3)); did.hand('L',(-.10,-1,-.06),(-1,0,.12),50); Z.miss=max(Z.miss,did.miss)
        led_=16.6<=t<21.4; dv=V((-.9,-1.3,1.5)); a=ss(16.7,16.95,t)*(1-ss(19.2,19.45,t)); b=ss(21.55,21.75,t)*(1-ss(22.3,22.6,t)); lk=V((-.2,-1.6,1.45)).lerp(dv,a).lerp(SE,b); sl_=V((-.3,-1.6,1.4)).lerp(dv,a).lerp(DE_,b*(1-sip)); bl_=KN.lerp(dv,ss(16.8,17.05,t)*(1-ss(19.3,19.6,t))); kl=V((-.12,RY,1.8)); hh=sh=.5
        D.update(smile=.55*(1-a)*(1-sp_),cheek=.4*(1-a),brow=.15+.5*a,press=.15,frown=0,shrug=.7*pulse(t,22.0,.5)); N_.update(brow=.5*a)
    else: led_=False
    led.hide_render=not led_; led2.hide_render=not(END and t>=21.4)
    op=ss(17.45,17.95,t)*(1-ss(20.4,20.9,t)) if END else 0; dr[0].location.y=-1.2075-.64*op; dr[1].location.y=-.5125+.64*op; dr[0].location.x=dr[1].location.x=-XW-.06*op; 
    for o in MY: o.hide_render=t<14.4
    SN[0].hide_render=s!='in'
    if s=='in': b_=(t*.55)%1; steam(DE_+V((0,.12,-.10)),t*1.3,6,3,1.3*max(0,math.sin(t*4.2)),.01)
    did.look(lk,hh); D['blink']=max(bd,ss(.25,.6,sp_) if END else 0); did.face(**D); bab.look(bl_,bh); G['blink']=bb; bab.face(**G); san.look(sl_,sh); N_['blink']=max(bs,ss(.25,.6,sip)); san.face(**N_); kas.look(kl,kh); K['blink']=bk; kas.face(**K)
    POM().hide_render=s in('val','sign')
    # --- камери
    if s=='in': shot((.16,lerp(1.02,.95,k),1.76),(-.02,-.7,1.42),32,did.eyept(),2.8)
    elif s=='val': shot((.80,-.06,1.42),(.385,-.56,1.195),38,(.40,-.54,1.2),4)
    elif s=='f1': shot((.20,.30,1.62),DE_+V((.02,.05,-.05)),lerp(46,51,k),did.eyept(),2.4)
    elif s=='see': shot((lerp(.30,.20,k),lerp(-1.42,-1.22,k),1.70),(lerp(-.02,-.08,k),1.3,1.12),24,(0,1.3,1.2),5.6)
    elif s=='kn': shot((.36,lerp(.12,.16,k),1.30),(.70,1.05,lerp(.98,1.02,k)),37,bab.eyept(),3.6)
    elif s=='sign': shot((-.62,-.86,1.36),(-.98,.10,lerp(1.34,.40,ss(.80,1.2,u))),30,(-.95,.05,lerp(1.35,.3,ss(.8,1.2,u))),6)
    elif s=='f2': shot((-.18,.32,1.60),DE_+V((.0,.05,-.05)),lerp(47,51,k),did.eyept(),2.4)
    elif s=='sl': shot((.12,.84,1.80),(-.02,-.6,1.43),32,did.eyept(),3.2)
    elif s=='feet': shot((-.36,-1.05,.62),(-.42,.14,.10),36,(-.4,.1,.1),5)
    elif s=='door': shot((.42,lerp(.72,.68,k),1.52),(-1.26,-.86,1.02),30,(-1.26,-.86,1.0),5.6)
    else: shot((lerp(.20,.12,k),lerp(-1.52,-1.40,k),1.60),(-.20,1.3,1.02),24,(-.5,1.0,1.1),5.6)
    for o in did.meshes:
        o.hide_render=s in('kn','sign','see') or ('shoes' in o.name and not sh_vis)
        if s=='feet' and not any(x in o.name for x in('suit','body')): o.hide_render=True
    Z.C.clip_start=.58 if s=='val' and t>2.46 else .02     # корпус діда між камерою й карткою не малюємо
    sh_.hide_render=s=='door'
    for o in(vpo,vb,vs_,vlo): o.hide_render=s in('see','end','kn')
    for h in(bab,san,kas):
        for o in h.meshes: o.hide_render=s in('val','sign') and h is not san or (h is not kas and 'shoes' in o.name)
# кінець шарфа на дідових плечах у фіналі
SCE=None
def scarf_end():
    global SCE; did.r.location=(-.62,1.12,SITZ); did.r.rotation_euler=(0,0,0); did.base=SITP; did.reset(); did.up(); nb=did.W(did.P['neck02'].head); c=nb+V((0,-.012,-.018)); P=[]
    for i in range(41): a=TAU*i/40*1.0; P.append(c+V((.088*math.sin(a),-.098*math.cos(a)+.012,.016*math.cos(a)*-1)))
    f=[c+V((.03,-.155,-.05)),c+V((.045,-.185,-.14)),c+V((.05,-.20,-.24)),c+V((.05,-.215,-.34))]
    Q=P+smooth(f,4); SCE=ribbon(Q,.115,'sce',wd=lambda j:V((0,0,1)) if j<40 else V((0,0,1)).lerp(V((-1,0,0)),min(1,(j-39)/4)))
snow_on(); scarf_end()
if __name__=='__main__': run(scene,SHOTS,DUR)
