# «Не подорожчало», 22 с. S=… FR=a,b STEP=2 python platizh.py <тека> семпли ширина висота
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
sc,M=start('cast4'); rnd=random.Random(8); DUR=23.
wal=mat('wal',(.62,.68,.60),.85); til=mat('til',(.78,.80,.76),.25,coat=.4); wh=mat('wh',(.82,.82,.80),.35); wh2=mat('wh2',(.78,.78,.76),.5); wood=mat('wd',(.34,.19,.09),.45,coat=.2); fl=mat('floor',r=.4,im='floor',uv=.7); blk=mat('blk',(.02,.02,.022),.4); met=mat('met',(.6,.61,.63),.3,met=.85); cur=mat('cur',(.70,.42,.30),.9); snow=mat('snow',(.85,.88,.95),.8); red=mat('red',(.62,.06,.05),.35); grn=mat('grn',(.05,.20,.08),.7)
def B(x0,x1,y0,y1,z0,z1,m): return obj(box('b',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0))
YB=1.15; B(-2.4,2.4,-3.23,-3.2,0,2.65,wal); B(-.9,-.1,-3.2,-3.17,0,2.05,wood); wx0,wx1,wz0,wz1=-1.02,-.12,.98,2.15
B(-2.4,2.4,-3.2,YB+.2,-.03,0,fl); B(-2.4,2.4,-3.2,YB+.2,2.65,2.68,wh2)
B(-2.4,wx0,YB,YB+.18,0,2.65,wal); B(wx1,2.4,YB,YB+.18,0,2.65,wal); B(wx0,wx1,YB,YB+.18,0,wz0,wal); B(wx0,wx1,YB,YB+.18,wz1,2.65,wal); B(-2.43,-2.4,-3.2,YB,0,2.65,wal); B(2.4,2.43,-3.2,YB,0,2.65,wal); B(-2.4,2.4,YB-.015,YB,0,.09,wood)
for a in((wx0,wx0+.06,wz0,wz1),(wx1-.06,wx1,wz0,wz1),(wx0+.06,wx1-.06,wz1-.06,wz1),(wx0+.06,wx1-.06,wz0,wz0+.06),(-.595,-.545,wz0+.06,wz1-.06)): B(a[0],a[1],YB+.02,YB+.07,a[2],a[3],wh)
B(wx0-.08,wx1+.08,YB-.20,YB+.02,wz0-.035,wz0,wh)
night=mat('night',(.010,.016,.045),.9,e=1.); B(-3.5,2.2,3.4,3.42,-.5,3.5,night); B(wx0,wx1,YB+.10,YB+.18,wz0,wz0+.045,snow)
lw=[mat('lw%d'%i,c,.5,e=e) for i,(c,e) in enumerate([((1,.62,.25),5),((1,.78,.45),4),((.5,.7,1),3)])]
for i in range(46): x=rnd.uniform(-2.8,1.2); z=rnd.uniform(.5,3.); B(x-.035,x+.035,3.36,3.39,z-.045,z+.045,rnd.choice(lw))
# штори, гірлянда
for a,b in((wx0-.14,wx0+.17),(wx1-.17,wx1+.14)):
    vs=[];fs=[];N=40
    for j in range(2):
        for i in range(N+1): x=lerp(a,b,i/N); vs.append((x,YB-.09+.022*math.sin(i*1.25),.55 if j==0 else 2.32))
    fs=[(i,i+1,N+2+i,N+1+i) for i in range(N)]; o=obj(mesh('cu',vs,fs,[cur],sm=True)); o.modifiers.new('s','SOLIDIFY').thickness=.004
rd=obj(lathe('rd',[(0,0),(.012,0),(.012,1.4),(0,1.4)],[wood]),(wx0-.25,YB-.09,2.33)); rd.rotation_euler=(0,math.pi/2,0)
bulbs=[mat('bl%d'%i,c,.4,e=7) for i,c in enumerate([(1,.2,.08),(1,.7,.12),(.15,.7,.2),(.2,.4,1)])]
for i in range(13): x=lerp(wx0+.02,wx1-.02,i/12); obj(lathe('bu',[(0,0),(.009,.006),(.007,.022),(0,.028)],[bulbs[i%4]],K=10),(x,YB-.012,2.10-.05*math.sin(i/12*math.pi*3)**2))
# радіатор
for i in range(9): x=wx0+.08+i*.088; o=obj(box('ra',.072,.085,.56,wh),(x,YB-.085,.20)); o.modifiers.new('b','BEVEL').width=.018
for z in(.23,.73): p=obj(lathe('rp',[(0,0),(.014,0),(.014,1.05),(0,1.05)],[wh]),(wx0-.02,YB-.085,z)); p.rotation_euler=(0,math.pi/2,0)
# холодильник із магнітами
fr=B(.42,1.05,YB-.62,YB-.02,.02,1.78,wh); fr.modifiers.new('b','BEVEL').width=.02; B(.43,1.04,YB-.628,YB-.60,1.22,1.232,blk); 
for z0,z1 in((1.30,1.55),(.75,1.12)): B(.455,.475,YB-.665,YB-.64,z0,z1,met); [B(.455,.475,YB-.645,YB-.615,z-.01,z+.01,met) for z in(z0+.02,z1-.02)]
for i,(x,z,c) in enumerate(((.62,1.48,0),(.75,1.38,2),(.87,1.52,1),(.70,1.04,3),(.90,1.00,0))): B(x-.022,x+.022,YB-.632,YB-.62,z-.018,z+.018,mat('mg%d'%i,[(.7,.08,.06),(.8,.55,.08),(.08,.35,.12),(.08,.2,.55)][c],.4))
o=obj(quad('nt',.13,.09,mat('ntm',im='l_not',r=.8)),(.80,YB-.625,1.20-.09),math.pi)
# стіл із чаєм ліворуч
tb=B(-1.25,-.44,-.35,.35,.735,.76,wood)
for x in(-1.2,-.50): 
    for y in(-.30,.30): B(x-.02,x+.02,y-.02,y+.02,0,.735,wood)
cupo=obj(lathe('cup',[(0,0),(.028,0),(.031,.004),(.037,.078),(.0375,.081),(.0355,.080),(.031,.008),(0,.008)],[red,wh],lambda j,i:1 if j>4 else 0,K=36),(-.60,-.12,.762)); teo=obj(lathe('tea',[(0,0),(.0346,0)],[mat('tea',(.25,.07,.01),.1)],K=36)); teo.parent=cupo; teo.location=(0,0,.069)
obj(lathe('pl',[(0,0),(.05,0),(.085,.012),(.083,.014),(.048,.004),(0,.004)],[wh],K=40),(-.80,.02,.762))
for i in range(5): o=obj(lathe('cook',[(0,0),(.022,0),(.025,.006),(.018,.011),(0,.012)],[mat('ck%d'%i,(.50+.03*i,.27,.09),.8)],K=20),(-.80+.032*math.cos(i*1.4),.02+.032*math.sin(i*1.4),.768+.004*i))
# ялиночка на столі
for j in range(5): obj(lathe('yl%d'%j,[(.085-.014*j,0),(.004,.085)],[grn],K=14),(-1.02,.10,.80+.052*j))
obj(lathe('ylp',[(0,0),(.035,0),(.045,.05),(0,.05)],[red]),(-1.02,.10,.761))
for i in range(12): a=i*2.4; z=.815+.018*i; r=.082*(1-(z-.80)/.36); obj(lathe('yb',[(0,-.006),(.006,0),(0,.006)],[bulbs[i%4]],K=8),(-1.02+r*math.cos(a),.10+r*math.sin(a),z))
# світло
LM=area((.1,-.6,2.5),(0,0,1.),.9,.6,42,(1,.86,.68)); area((-1.5,-1.9,2.1),(0,0,1.25),.9,.7,26,(1,.93,.84)); area((-.57,YB+.25,1.7),(-.4,-.4,1.1),.8,1.,9,(.45,.60,1)); area((1.5,-1.2,1.9),(0,0,1.3),.5,.8,10,(1,.80,.62)); Z.BG[0].default_value=(.5,.6,.9,1); Z.BG[1].default_value=.05
LP=area((0,0,3),(0,0,0),.35,.35,0,(1,.95,.88))
# квитанція: довга стрічка, крива в площині YZ
PW=.24; PL=1.50; NS=150; FOLD=PL/9
pm=mat('bill',im='bill',r=.75); tn=pm.node_tree; pb=tn.nodes['Principled BSDF']; gm=tn.nodes.new('ShaderNodeNewGeometry'); bk=tn.nodes.new('ShaderNodeBsdfPrincipled'); bk.inputs['Base Color'].default_value=(.80,.79,.74,1); bk.inputs['Roughness'].default_value=.8; bt=tn.nodes.new('ShaderNodeTexImage'); bt.image=img('bill_b'); tn.links.new(bt.outputs[0],bk.inputs['Base Color']); ms=tn.nodes.new('ShaderNodeMixShader'); outn=[n for n in tn.nodes if n.bl_idname=='ShaderNodeOutputMaterial'][0]; tn.links.new(gm.outputs['Backfacing'],ms.inputs[0]); tn.links.new(pb.outputs[0],ms.inputs[1]); tn.links.new(bk.outputs[0],ms.inputs[2]); tn.links.new(ms.outputs[0],outn.inputs[0])
NX=6; bill=obj(mesh('billm',[(0,0,0)]*((NS+1)*(NX+1)),[(j*(NX+1)+i,j*(NX+1)+i+1,(j+1)*(NX+1)+i+1,(j+1)*(NX+1)+i) for j in range(NS) for i in range(NX)],[pm],uv=[[(1-i/NX,1-j/NS),(1-(i+1)/NX,1-j/NS),(1-(i+1)/NX,1-(j+1)/NS),(1-i/NX,1-(j+1)/NS)] for j in range(NS) for i in range(NX)],sm=True)); bill.data.materials[0].use_backface_culling=False
def put_bill(P):   # P(s) -> (центр, вісь ширини, нормаль) у світі
    co=[]
    for j in range(NS+1):
        c,w,nr=P(j/NS*PL)
        for i in range(NX+1): x=(i/NX-.5); co+=list(c+w*(x*PW)+nr*(.010*(1-4*x*x)*0))
    bill.data.vertices.foreach_set('co',co); bill.data.update()
XW=V((1,0,0))
def hang_curve(top,til_,L,t,curlout):   # розкрито L метрів, решта — пачкою-гармошкою знизу
    pts=[V(top)]; ds=PL/NS; y,z=top.y,top.z; out=[]
    fl_=.004
    for j in range(NS+1):
        s=j*ds; out.append((y,z)); a=math.radians(til_)*max(0,1-s/.26)
        if s<L: 
            if z>fl_+.02 or not curlout: dy,dz=math.sin(a),-math.cos(a)
            else: dy,dz=1,(fl_-z)/ds*.15
            q=.35*math.sin((s/FOLD)*math.pi)*math.sin(0); y+=dy*ds; z+=dz*ds
        else: ph=((s-L)/(FOLD*.5))%2; y+=(ds if ph<1 else -ds)*.92*(.5 if 1 else 1); z-=.0007*1
        z=max(z,fl_)
    return out
def P_of(cur,x0,sway):
    def P(s): j=min(NS,int(round(s/PL*NS))); y,z=cur[j]; return V((x0+sway*(s/PL)**1.5,y,z)),XW,V((0,0,0))
    return P
for m in bpy.data.objects['didh.spamrakuen_sagerfrogs_glasses_01'].data.materials:   # скельця прозоріші
    for n in list(m.node_tree.nodes):
        if n.bl_idname=='ShaderNodeBsdfPrincipled' and n.inputs['Alpha'].links:
            k_=n.inputs['Alpha'].links[0].from_socket; mr=m.node_tree.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.55; mr.inputs[3].default_value=.06; m.node_tree.links.new(k_,mr.inputs[0]); m.node_tree.links.new(mr.outputs[0],n.inputs['Alpha'])
did=Human('didh',(0,0,0)); ALL=[did]; did.legs(6); did.hang(.12)
for q in 'LR': did.curl(q,{2:(5,8,6),3:(7,10,7),4:(9,12,8),5:(10,12,8)}); did.thumb(q,1,.92,.22,.30)
did.keep(); DE=did.eyept(); print('eyes',DE)
def pinch(sd,c,pn):    # край паперу: чотири пальці ззовні, великий — з боку діда; кожен кінчик доведено до площини паперу
    q=-1 if sd=='R' else 1; w=V(c); pn=V(pn).normalized()
    for b in did.P:
        if b.name.startswith('finger') and b.name.endswith(sd): b.matrix_basis.identity()
    did.up()
    for fi,g in((2,7),(4,-8),(5,-17)): did.rot('finger%d-1.%s'%(fi,sd),did.frame(sd)[2],g*(1 if sd=='R' else -1))
    q0={b.name:b.matrix_basis.copy() for b in did.P}
    for i in range(4):
        for b in did.P: b.matrix_basis=q0[b.name]
        did.up(); did.arm(sd,w,(q*.55,.25,-.8)); F=V((-q*.74,-.50,.30)); F=F-pn*F.dot(pn); did.hand(sd,F,F.cross(pn)*(1 if sd=='R' else -1),45); f,u,N=did.frame(sd); a=(did.P['finger2-1.'+sd].head+did.P['finger3-1.'+sd].head)/2+f*-.004+N*.029; e=V(c)-did.W(a)
        if e.length<.0015: break
        if i<3: w+=e
    dist=lambda fi:(did.W(did.P['finger%d-3.%s'%(fi,sd)].tail)-V(c)).dot(pn)
    def solve(fi,fn,want,lo,hi):
        names=['finger%d-%d.%s'%(fi,j,sd) for j in(1,2,3)]; s0={n:did.P[n].matrix_basis.copy() for n in names}
        for _ in range(7):
            g=(lo+hi)/2
            for n in names: did.P[n].matrix_basis=s0[n]
            did.up(); fn(g)
            if dist(fi)<want: lo=g
            else: hi=g
    for fi in(2,3,4,5): solve(fi,lambda g:did.curl(sd,{fi:(g,g*.8,g*.5)}),-.0085,-25,40)
    solve(1,lambda g:did.thumb(sd,1,.95,g,-.42),.0095,-.6,1.4)
    Z.miss=max(Z.miss,did.miss,e.length); Z.flex=max(Z.flex,did.flex); Z.pd=[round(dist(i)*1000,1) for i in(1,2,3,4,5)]
# шарф із квитанції у фіналі
SC=None; RP=V((.088,-.25,1.02))
def scarf():
    global SC
    from mathutils.bvhtree import BVHTree
    dg=bpy.context.evaluated_depsgraph_get(); vs=[];fs=[]
    for o in did.meshes:
        if not any(x in o.name for x in('body','suit')): continue
        e=o.evaluated_get(dg); me=e.to_mesh(); n=len(vs); vs+=[e.matrix_world@v.co for v in me.vertices]; fs+=[tuple(n+i for i in p.vertices) for p in me.polygons]; e.to_mesh_clear()
    bv=BVHTree.FromPolygons(vs,fs); W=.150; nb=did.W(did.P['neck02'].head); zc=nb.z+.030
    def rad(th,z): d=V((math.sin(th),-math.cos(th),0)); h=bv.ray_cast(V((nb.x,nb.y,z))+d*.5,-d,.5); return .5-(h[3] if h[0] else .42)
    def fy(x,z): h=bv.ray_cast(V((x,-1,z)),V((0,1,0)),1.2); return h[0].y if h[0] else -.1
    rows=[]; Zt=zc-.060      # смуга: лівий кінець знизу вгору, навколо шиї, правий униз
    NP=5
    def front(q,zb,n):
        o=[]
        for j in range(n+1):
            z=lerp(zb,Zt,j/n); y0=min(fy(q*.088+d,z) for d in(-.075,-.05,-.025,0,.025,.05,.075)); o.append([V((q*.088+(i/(NP-1)-.5)*W,0,z)) for i in range(NP)]); 
            for p in o[-1]: p.y=y0-.016-.003*math.sin(z*40+p.x*30)
        ys=[[p.y for p in r_] for r_ in o]
        for j in range(n+1):
            for i in range(NP): o[j][i].y=min(sum(ys[max(0,min(n,j+d))][i] for d in(-2,-1,0,1,2))/5,ys[j][i])
        return o
    A=front(1,.86,26); C_=front(-1,.98,22); rows=A+C_[::-1]; n1=len(A); ring=[]
    for j in range(49):
        th=TAU*j/48; r_=max(rad(th+d,zc+dz) for d in(-.15,0,.15) for dz in(-.06,-.03,.0))+.012; w_=.006*math.sin(th*7)+.004*math.sin(th*13); dz=.018*math.cos(th)
        ring.append([V((nb.x+math.sin(th)*(r_+.030*(i/(NP-1))**1.5+w_),nb.y-math.cos(th)*(r_+.030*(i/(NP-1))**1.5+w_),zc-.030-1.35*dz+.034-(i/(NP-1))*.088)) for i in range(NP)])
    ring[-1]=ring[0]; F2=[(j*NP+i,j*NP+i+1,(j+1)*NP+i+1,(j+1)*NP+i) for j in range(48) for i in range(NP-1)]
    uv2=[[(i/(NP-1),.45+j/96),((i+1)/(NP-1),.45+j/96),((i+1)/(NP-1),.45+(j+1)/96),(i/(NP-1),.45+(j+1)/96)] for j in range(48) for i in range(NP-1)]
    SM=mat('scm',im='bill',r=.75); RG=obj(mesh('ring',[p for r_ in ring for p in r_],F2,[SM],uv=uv2,sm=True)); m=RG.modifiers.new('s','SUBSURF'); m.levels=1; m.render_levels=2
    ls=[0]
    for j in range(1,len(rows)): ls.append(ls[-1]+(.25 if j==n1 else (rows[j-1][2]-rows[j][2]).length))
    vv=[x/ls[-1] for x in ls]; flip=rows[0][0].x>rows[0][-1].x; U=lambda i:(1-i/(NP-1)) if flip else i/(NP-1); n=len(rows)
    F=[(j*NP+i,j*NP+i+1,(j+1)*NP+i+1,(j+1)*NP+i) for j in range(n-1) if j!=n1-1 for i in range(NP-1)]
    U_=lambda i,j:U(i) if j<n1 else 1-U(i); uv=[[(U_(i,j),vv[j]),(U_(i+1,j),vv[j]),(U_(i+1,j),vv[j+1]),(U_(i,j),vv[j+1])] for j in range(n-1) if j!=n1-1 for i in range(NP-1)]
    SC=obj(mesh('scarf',[p for r_ in rows for p in r_],F,[SM],uv=uv,sm=True)); m=SC.modifiers.new('s','SUBSURF'); m.levels=1; m.render_levels=2; RG.parent=SC; SC['e']=1; return SC
SHOTS=[(0,'w1'),(1.8,'p1'),(3.6,'f1'),(6.4,'w2'),(8.8,'f2'),(10.0,'pan'),(15.6,'f3'),(18.2,'w3'),(20.5,'ins'),(21.3,'w3')]
def L_of(t):
    L=FOLD*1.2
    for i,a in enumerate((6.75,7.05,7.30,7.52,7.72,7.90,8.05,8.18)): u=max(0,t-a); L+=FOLD*min(1,(u/.16)**2)
    return min(L,PL)
def scene(t):
    s,u,k,i=seg(SHOTS,t,DUR); Z.miss=Z.flex=0
    for h in ALL: h.reset()
    did.rot('spine03','X',2+.4*math.sin(t*1.7)); bill.hide_render=False
    bl=max(pulse(t,1.0,.1),pulse(t,4.2,.1),pulse(t,5.75,.10),pulse(t,9.3,.1),pulse(t,16.4,.1),pulse(t,16.7,.1),pulse(t,17.6,.25)*1.3,pulse(t,19.9,.12),pulse(t,22.2,.1))
    TOP=V((0,-.47,1.375)); g=ss(5.2,5.6,t)*(1-ss(8.6,8.8,t)); TOP.z+=.03*g-(.045 if s=='pan' else 0); til_=34
    D=dict(brow=.2,frown=.1,press=.1); lk=TOP+V((0,0,-.05)); hh=.36
    if s=='w1': D.update(brow=.7,browD=.35,frown=.55,stretch=.2,press=.2)
    if s=='f1':
        a=ss(4.1,4.45,t); b=ss(4.65,5.1,t); D.update(brow=.7*(1-a)+1.2*a,browO=.9*a,browD=.4*(1-a),frown=.5*(1-a),wide=1.1*a*(1-.55*b),smile=1.55*b,cheek=.75*b,press=.2*(1-a),jaw=.12*a+.10*b); lk=TOP.lerp(V((.15,-1.3,1.68)),ss(4.5,4.9,t)); hh=.36+.3*b
    if s=='w2': a=ss(7.0,7.35,t); D.update(smile=1.0*(1-a),cheek=.6*(1-a),brow=.9*a+.3,browO=.5*a,wide=.9*a,jaw=.12*a,frown=.1*a); lk=V((.15,-1.3,1.66)).lerp(V((0,-.45,.75)),ss(6.85,7.1,t)).lerp(V((0,-.45,.05)),ss(7.7,8.2,t)); hh=.6
    if s=='f2': hh=.36; D.update(brow=.9,browO=.4,wide=.2,jaw=.12,frown=.3,smile=.0,press=0); lk=V((0,-.50,1.2)).lerp(V((0,-.6,.98)),ss(8.8,9.9,t)); hh=.36
    if s=='f3':
        a=ss(15.9,16.2,t); b=ss(17.2,17.7,t); lk=V((0,-.5,.3)).lerp(V((.55,-1.6,1.60)),a); tw=.8*(math.sin(t*34)>.2)*ss(16.75,16.8,t)*(1-ss(17.2,17.3,t)); D.update(brow=.15+.8*b,browO=.5*b,wide=.35*(1-b),press=.7*(1-b),frown=.35+.4*b,shrug=.7*b); D['eyeSquintRight']=tw; D['cheekSquintRight']=tw
    L=L_of(t); cur=hang_curve(TOP,til_,L,t,True); sw=.02*math.sin(t*2.1)*(0 if t<6.7 else 1); put_bill(P_of(cur,0,sw))
    if SC: SC.hide_render=SC.children[0].hide_render=s not in('w3','ins')
    cupo.location=(-.60,-.12,.762); cupo.rotation_mode='QUATERNION'; cupo.rotation_quaternion=(1,0,0,0)
    if s in('w3','ins'):
        bill.hide_render=True; q=ss(18.6,19.3,t)*(1-ss(19.8,20.45,t)); sh=pulse(t,22.0,.4); did.rot('clavicle.L','Y',-6*sh); did.rot('clavicle.R','Y',6*sh)
        m_=did.W((did.P['oris05'].head+did.P['oris01'].head)/2)+V((0,-.056,-.052)); p_=V((-.15,-.33,1.12)).lerp(m_,q); up=grip(did,'R',p_,(.74,-.66,.02),(0,-.02+.60*q,1),.034,(.6,.3,-.8),45); cupo.location=p_-up*.031; cupo.rotation_quaternion=V((0,0,1)).rotation_difference(up)
        dn=ss(20.6,20.9,t)*(1-ss(21.55,21.8,t)); lk=V((.75,-1.5,1.62)).lerp(V((.10,-.62,1.30)),dn); hh=.55-.4*q-.33*dn; e_=ss(21.7,22.0,t); D.update(brow=.3+.8*e_,browO=.3*e_,smile=.35*(1-q)*(1-e_),frown=.5*e_,press=.1,shrug=.8*e_)
    else:
        ta_=math.radians(til_-3); y=TOP.y+math.sin(ta_)*.044; z=TOP.z-.044*math.cos(ta_); pn=(0,math.cos(ta_),math.sin(ta_))
        pinch('R',V((-PW/2+.002,y,z)),pn); pinch('L',V((PW/2-.002,y,z)),pn)
    did.auto=s in('f2','w3')
    did.look(lk,hh); D['blink']=bl; did.face(**D)
    vis=True; Z.C.clip_start=.02; LP.data.energy=0
    if s=='w1': shot((lerp(.36,.30,k),lerp(-2.05,-1.95,k),1.42),(-.03,0,1.27),36,(0,-.1,1.5),3.2)
    elif s=='p1': shot((0,-.215,1.565),(0,TOP.y+.028,TOP.z-.062),lerp(24.5,26,k),(0,TOP.y+.04,TOP.z-.08),9); 0
    elif s in('f1','f3'): shot((.26,-.93,1.56 if s=='f1' else 1.54),(0,-.08,DE.z-.05),lerp(50,55,k),did.eyept(),2.6)
    elif s=='f2': shot((.20,-.98,1.50),(0,-.08,DE.z-.06),lerp(50,54,k),did.eyept(),2.6)
    elif s=='ins': g_=RP; shot(g_+V((.02,-.42,.10)),g_,lerp(44,50,k),g_,5)
    elif s=='w3': shot((lerp(.26,.22,k),lerp(-1.75,-1.68,k),1.42),(-.02,0,1.30),38,(0,-.15,1.5),3.2)
    elif s=='w2': shot((.42,-2.9,1.12),(-.02,-.1,.93),35,(0,-.25,1.2),4)
    elif s=='pan':
        a=ss(0,.80,k); a=lerp(a,min(1,k/.80),.55); Z.key='end' if k>=.80 else None; m=lambda f:V((0,)+tuple(sum(cur[max(0,min(NS,int(f*NS)+q))][x] for q in range(-3,4))/7 for x in(0,1))); f_=lerp(.11,.955,a); c=m(f_); d1=(m(f_+.05)-m(f_-.05)).normalized(); nr=V((0,-d1.z,d1.y)); cp=c+nr*.40+V((0,.03,.015)); shot(cp,c,25,c,7); LP.data.energy=2.0; LP.location=cp+V((.16,.03,.12)); LP.rotation_euler=(c-LP.location).to_track_quat('-Z','Y').to_euler(); vis=f_<.36; Z.C.clip_start=.27 if vis else .02
    for o in did.meshes: o.visible_camera=bool(vis); o.hide_render=s=='pan' and not vis; o.visible_shadow=o.visible_diffuse=s!='pan'   # без стрибка світла на папері
did.reset(); did.up(); scarf()
if __name__=='__main__': run(scene,SHOTS,DUR)
