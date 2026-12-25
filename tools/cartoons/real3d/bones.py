# Навчальний скелет: череп через воксельне злиття, решта — лати й трубки. build(x,y,yaw) -> (батьківський об'єкт, череп, щелепа)
import bpy,math,bmesh; import kit; from kit import *
from mathutils import Matrix
def _join(parts,vox,m,n,smooth=6):
    me=bpy.data.meshes.new(n); bm=bmesh.new()
    for (kind,c,s,r) in parts:
        t=Matrix.Translation(V(c))@Matrix.Rotation(r[2],4,'Z')@Matrix.Rotation(r[1],4,'Y')@Matrix.Rotation(r[0],4,'X')@Matrix.Diagonal((*s,1))
        if kind=='e': bmesh.ops.create_uvsphere(bm,u_segments=28,v_segments=18,radius=1,matrix=t)
        else: bmesh.ops.create_cube(bm,size=2,matrix=t)
    bm.to_mesh(me); bm.free(); me.materials.append(m); o=obj(me); q=o.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=vox; q.use_smooth_shade=True; q=o.modifiers.new('s','SMOOTH'); q.factor=.5; q.iterations=smooth; return o
def _bake(o):
    dg=bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; return o
def tube(P,r,m,n='tb',K=8):
    vs=[];fs=[]
    for j,p in enumerate(P):
        d=(P[min(j+1,len(P)-1)]-P[max(j-1,0)]).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((0,1,0))).normalized(); w=d.cross(u); rr=r(j/(len(P)-1)) if callable(r) else r; vs+=[tuple(p+(u*math.cos(TAU*i/K)+w*math.sin(TAU*i/K))*rr) for i in range(K)]
    fs=[(j*K+i,j*K+(i+1)%K,(j+1)*K+(i+1)%K,(j+1)*K+i) for j in range(len(P)-1) for i in range(K)]+[tuple(range(K))[::-1],tuple(range((len(P)-1)*K,len(P)*K))]; return obj(mesh(n,vs,fs,[m],sm=True))
def build(x,y,yaw,z0=.06):     # обличчям у -Y
    bn=mat('bone',(.80,.72,.55),.5); t=bn.node_tree; ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=16; ns.inputs['Detail'].default_value=6; cr=t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.58,.46,.28,1); cr.color_ramp.elements[1].color=(.84,.77,.62,1); cr.color_ramp.elements[0].position=.32; cr.color_ramp.elements[1].position=.62; tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],ns.inputs[0]); t.links.new(ns.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']); dk=mat('bdark',(.035,.022,.014),.9); tm=mat('teethm',(.86,.82,.70),.3,coat=.3); mt=mat('stand',(.10,.10,.11),.4,met=.6)
    root=bpy.data.objects.new('skel',None); kit.col.objects.link(root); O=[]
    P=lambda o,par=root:(setattr(o,'parent',par),O.append(o),o)[2]
    # череп: початок координат — потилична точка на вершині шиї
    head=bpy.data.objects.new('skhead',None); kit.col.objects.link(head); head.parent=root; head.location=(0,0,1.50)
    sk=[('e',(0,.018,.135),(.073,.092,.074),(0,0,0)),('e',(0,-.030,.125),(.060,.052,.058),(0,0,0)),('e',(0,.030,.075),(.052,.058,.040),(0,0,0)),
        ('e',(0,-.050,.058),(.036,.032,.038),(0,0,0)),('e',(0,-.066,.034),(.027,.020,.018),(0,0,0)),('b',(0,-.072,.100),(.0065,.012,.016),(.35,0,0)),('e',(0,-.074,.106),(.044,.012,.008),(0,0,0))]
    for q in(-1,1): sk+=[('e',(q*.034,-.066,.106),(.024,.014,.008),(0,q*.18,0)),('e',(q*.047,-.052,.066),(.018,.018,.012),(0,0,0)),('e',(q*.060,-.022,.068),(.0055,.040,.0065),(0,0,q*.12)),('e',(q*.052,-.056,.086),(.006,.008,.020),(0,0,0)),('e',(q*.050,.030,.050),(.012,.016,.022),(0,0,0))]
    S0=_join(sk,.0032,bn,'skull',5)
    cut=[]
    for q in(-1,1): cut.append(('e',(q*.030,-.080,.086),(.0185,.030,.0165),(0,q*.10,0)))
    cut+=[('e',(-.006,-.088,.058),(.0075,.020,.013),(0,-.18,0)),('e',(.006,-.088,.058),(.0075,.020,.013),(0,.18,0)),('e',(0,-.090,.066),(.006,.02,.010),(0,0,0))]
    for q in(-1,1): cut.append(('e',(q*.068,-.020,.092),(.010,.026,.020),(0,0,0)))
    C0=_join(cut,.003,dk,'cut',2); _bake(S0); _bake(C0); b=S0.modifiers.new('b','BOOLEAN'); b.object=C0; b.operation='DIFFERENCE'; b.solver='EXACT'; b.material_mode='TRANSFER'; _bake(S0); bpy.data.objects.remove(C0); P(S0,head)
    jaw=bpy.data.objects.new('skjaw',None); kit.col.objects.link(jaw); jaw.parent=head; jaw.location=(0,-.004,.052)
    jp=[('e',(0,-.066,-.050),(.017,.011,.013),(0,0,0))]
    for q in(-1,1):
        for i in range(7): u=i/6; jp.append(('e',(q*lerp_(.010,.045,u**.8),lerp_(-.066,-.012,u),-.048+.010*u),(.009,.012,.0115),(0,0,0)))
        for i in range(5): u=i/4; jp.append(('e',(q*lerp_(.045,.049,u),lerp_(-.012,.004,u),lerp_(-.036,.006,u)),(.0055,.014-.004*u,.012),(0,0,0)))
    J=_join(jp,.0026,bn,'jaw',5); _bake(J); P(J,jaw)
    for up in(1,0):
        for i in range(12):
            a=(i-5.5)*.215; tx,ty=.031*math.sin(a),-.030-.052*math.cos(a); o=obj(box('tt',.0066,.0045,.0105,tm),(tx,ty+(0 if up else .002)-(0 if up else -.004),(.0115 if up else -.040)),a); o.modifiers.new('b','BEVEL').width=.0015; P(o,head if up else jaw)
    # хребет
    sp=[V((0,.018+.020*math.sin((z-.92)/.60*math.pi*1.9),z)) for z in [.92+.60*i/40 for i in range(41)]]
    for i in range(0,39,1)[::1][::1]:
        if i%1==0 and i%2==0: p=sp[i]; r=lerp_(.021,.0115,i/40); P(obj(lathe('vt',[(0,0),(r,0),(r*.84,.010),(r,.021),(0,.021)],[bn],K=14),p)); o=obj(box('os',.007,.030,.009,bn),p+V((0,.026,.006))); o.modifiers.new('b','BEVEL').width=.002; P(o); o=obj(box('os',r*3.2,.008,.008,bn),p+V((0,.012,.008))); o.modifiers.new('b','BEVEL').width=.002; P(o)
    P(tube(sp,.0085,mat('disc',(.45,.40,.34),.7),'sp'))
    # ребра, грудина, ключиці, лопатки
    for i in range(10):
        z=1.40-.034*i; w=.075+.060*math.sin(min(1,(i+1.2)/7)*math.pi/2); d_=.070+.042*math.sin(min(1,(i+1)/6)*math.pi/2); e=2.78 if i<7 else 2.78-.38*(i-6)
        for q in(-1,1): P(tube([V((q*w*math.sin(a_),.030-d_*(1-math.cos(a_))*.98,z-.052*(a_/2.8)+.018*math.sin(a_))) for a_ in [.12+e*k/22 for k in range(23)]],.0046,bn,'rb',7))
    st=_join([('e',(0,-.128,1.345),(.022,.007,.032),(0,0,0)),('e',(0,-.146,1.245),(.014,.006,.080),(-.12,0,0)),('e',(0,-.152,1.150),(.007,.005,.022),(0,0,0))],.004,bn,'strn',4); _bake(st); P(st)
    for q in(-1,1):
        P(tube([V((q*lerp_(.014,.165,u),lerp_(-.120,-.030,u)-.022*math.sin(u*math.pi),1.385+.030*u)) for u in [k/10 for k in range(11)]],lambda u:.0062+.002*abs(u-.5),bn,'kl')); sc=_join([('e',(q*.105,.078,1.320),(.040,.007,.062),(0,q*.35,-q*.3)),('e',(q*.135,.062,1.372),(.040,.009,.010),(0,-q*.25,-q*.5)),('e',(q*.165,.018,1.385),(.014,.016,.012),(0,0,0))],.004,bn,'scp',4); _bake(sc); P(sc)
    # таз
    pv=[('e',(0,.040,.925),(.030,.016,.048),(0,0,0))]
    for q in(-1,1): pv+=[('e',(q*.078,.018,.945),(.052,.012,.058),(.25,-q*.55,q*.65)),('e',(q*.082,-.010,.862),(.024,.024,.024),(0,0,0)),('e',(q*.040,-.048,.842),(.040,.010,.010),(0,q*.15,0)),('e',(q*.050,-.012,.800),(.012,.022,.026),(0,0,0))]
    for q in(-1,1): pv.append(('e',(q*.045,.036,.945),(.040,.011,.036),(0,-q*.3,q*.25))); pv.append(('e',(q*.084,.004,.900),(.017,.016,.045),(0,0,0)))
    pe=_join(pv,.0045,bn,'pelv',6); _bake(pe); P(pe)
    # кінцівки
    def bone(a,b,r,h=1.9,par=root): a,b=V(a),V(b); L=(b-a).length; o=obj(lathe('bn',[(0,-.008),(r*h*.8,0),(r*h,.014),(r*1.25,.045),(r,L*.3),(r*.92,L*.6),(r*1.2,L-.045),(r*h*.95,L-.012),(r*h*.7,L+.004),(0,L+.008)],[bn],K=14),a); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((0,0,1)).rotation_difference(b-a); return P(o,par)
    def hand_foot(p,q,ft):
        for i in range(5):
            if ft: a=V((p.x+q*(-.022+.012*i),p.y-.030,p.z-.052)); c=[a,a+V((q*.004*(i-1),-.060,-.014)),a+V((q*.006*(i-1),-.092,-.022)),a+V((q*.007*(i-1),-.112+.006*i,-.024))]
            else: a=V((p.x+(i-2)*.0105,p.y+(-.012 if i==0 else 0),p.z-.030)); c=[a,a+V(((i-2)*.004,-.004,-.060)),a+V(((i-2)*.006,-.012,-.096)),a+V(((i-2)*.007,-.022,-.122+.004*abs(i-2)))]
            for u,v in zip(c,c[1:]): bone(u,v,.0032,1.55)
        for i in range(5): P(obj(lathe('crp',[(0,-.009),(.008,-.004),(.008,.004),(0,.009)],[bn],K=8),p+(V(((i-2)*.009,.0,-.016)) if not ft else V((q*(i-2)*.007,.006-.012*(i%2),-.030)))))
        if ft: P(obj(lathe('hl',[(0,-.018),(.017,-.010),(.019,.006),(0,.020)],[bn],K=12),p+V((0,.030,-.045))))
    def lerp3(a,b,k): return a+(b-a)*k
    for q in(-1,1):
        s_=V((q*.178,.012,1.378)); el=V((q*.205,.022,1.085)); wr=V((q*.215,-.010,.845)); bone(s_,el,.0095); bone(el+V((q*.008,0,-.01)),wr+V((q*.012,0,0)),.0058,1.7); bone(el+V((-q*.010,.004,-.006)),wr+V((-q*.010,.0,0)),.0055,1.7); hand_foot(wr,q,False)
        h_=V((q*.112,-.006,.862)); k_=V((q*.088,-.012,.462)); an=V((q*.086,.012,.075)); P(obj(lathe('hd',[(0,-.022),(.016,-.015),(.022,0),(.016,.015),(0,.022)],[bn],K=14),V((q*.094,-.008,.868)))); bone(h_,k_,.0125,2.0); P(obj(lathe('kc',[(0,-.018),(.014,-.010),(.017,0),(.012,.012),(0,.018)],[bn],K=12),k_+V((0,-.030,.004)))); bone(k_+V((0,0,-.012)),an,.0105,2.0); bone(k_+V((q*.026,.006,-.030)),an+V((q*.020,.004,-.004)),.0050,1.7); hand_foot(an,q,True)
    # підставка
    P(tube([V((0,.075,-.05)),V((0,.075,1.45)),V((0,.060,1.50)),V((0,.030,1.53))],.009,mt,'stp')); P(tube([V((0,.075,.93)),V((0,.03,.93))],.007,mt))
    for i in range(5): a=TAU*i/5+.3; P(tube([V((0,.075,-.03)),V((.24*math.cos(a),.075+.24*math.sin(a),-.045))],.010,mt)); P(obj(lathe('whl',[(0,-.02),(.018,-.018),(.018,.0),(0,.004)],[mt],K=12),(.24*math.cos(a),.075+.24*math.sin(a),-.040)))
    root.location=(x,y,z0); root.rotation_euler=(0,0,math.radians(yaw)); return root,head,jaw,O
def lerp_(a,b,k): return a+(b-a)*k
