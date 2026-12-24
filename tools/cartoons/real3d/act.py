from lib import *
from mathutils import Vector,Matrix
import numpy as np
V=Vector
out,smp,W,HH,cam=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
bpy.ops.wm.open_mainfile(filepath=S+'/test/b.blend')
sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=smp; c.use_denoising=True; c.max_bounces=4; c.use_adaptive_sampling=True; c.adaptive_threshold=.04
sc.render.resolution_x,sc.render.resolution_y=W,HH; sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=.25; sc.view_settings.use_white_balance=True; sc.view_settings.white_balance_temperature=5000; sc.view_settings.look='AgX - Medium High Contrast'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree; e=n.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(S+'/dl/env/room.hdr'); bg=n.nodes['Background']; n.links.new(e.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.8
mp=n.nodes.new('ShaderNodeMapping'); tc=n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs[0],mp.inputs[0]); n.links.new(mp.outputs[0],e.inputs[0]); mp.inputs['Rotation'].default_value[2]=math.radians(float(os.environ.get('ROT',150)))
def area(loc,tgt,size,p,col):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=p; l.color=col; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(tgt)-V(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
r=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; b=[o for o in bpy.data.objects if o.type=='MESH' and o.data.shape_keys and 'jawOpen' in o.data.shape_keys.key_blocks][0]
hd=r.data.bones['head'].head_local.copy()
area(hd+V((-1.1,-.9,.7)),hd,.8,26,(.93,.96,1)); area(hd+V((.9,1.0,.8)),hd,.5,30,(.85,.92,1))
# --- materials
M=bpy.data.materials
g=M['Human.body'].node_tree.nodes['Human.body'].inputs
g['Pore strength'].default_value=.45; g['Pore scale'].default_value=1500; g['Roughness'].default_value=.5; g['SSS strength'].default_value=.07; g['colorMixIn'].default_value=(.62,.50,.44,1); g['colorMixInStrength'].default_value=.22; g['Contrast'].default_value=.12; g['Brightness'].default_value=-.04
ey=M['Human.high-poly'].node_tree.nodes['EnhancedEye'].inputs
ey['IrisMajorColor'].default_value=(.16,.22,.24,1); ey['IrisMinorColor'].default_value=(.07,.09,.08,1); ey['IrisSection4Color'].default_value=(.02,.025,.03,1); ey['EyeWhiteColor'].default_value=(.80,.74,.70,1); ey['PupilSize'].default_value=.36
def grey(m,gain,tint=(1,.98,.95)):
    for q in M[m].node_tree.nodes:
        if q.bl_idname=='ShaderNodeTexImage' and q.image:
            im=q.image; a=np.empty(len(im.pixels),'f'); im.pixels.foreach_get(a); a=a.reshape(-1,4); l=a[:,:3]@np.array((.3,.6,.1),'f'); l=np.clip(l*gain+.06,0,.93)
            for i in range(3): a[:,i]=l*tint[i]
            im.pixels.foreach_set(a.ravel()); im.update()
grey('Human.short02',2.6); grey('Human.eyebrow009',4.5); grey('Human.rehmanpolanski_moustache_viking',1.7)
cap=[o for o in bpy.data.objects if 'newsboy' in o.name][0]; m=M.new('tweed'); m.use_nodes=True; t=m.node_tree; p=t.nodes['Principled BSDF']
tx=t.nodes.new('ShaderNodeTexCoord'); ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=900; ck=t.nodes.new('ShaderNodeTexWave'); ck.inputs['Scale'].default_value=60; ck.inputs['Distortion'].default_value=3; ck.inputs['Detail Scale'].default_value=20
t.links.new(tx.outputs['Object'],ns.inputs['Vector']); t.links.new(tx.outputs['Object'],ck.inputs['Vector']); mx=t.nodes.new('ShaderNodeMath'); mx.operation='MULTIPLY'; t.links.new(ns.outputs[0],mx.inputs[0]); t.links.new(ck.outputs[1],mx.inputs[1])
cr=t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.018,.017,.017,1); cr.color_ramp.elements[1].color=(.13,.115,.10,1); cr.color_ramp.elements[1].position=.6; t.links.new(mx.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=.95; p.inputs['Sheen Weight'].default_value=.3
bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.0006; t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],p.inputs['Normal']); cap.data.materials.append(m)
for o in bpy.data.objects:
    for x in o.modifiers:
        if x.type=='SUBSURF': x.render_levels=2
ha=[o for o in bpy.data.objects if 'short02' in o.name][0]
from mathutils.bvhtree import BVHTree
dg=bpy.context.evaluated_depsgraph_get(); ce=cap.evaluated_get(dg); cv=[ce.matrix_world@v.co for v in ce.data.vertices]; bv=BVHTree.FromPolygons(cv,[tuple(q.vertices) for q in ce.data.polygons]); zc=min(v.z for v in cv); cc=sum(cv,V())/len(cv)
o0=V((0,cc.y,zc-.05)); nn=0; iw=ha.matrix_world.inverted()
for i,v in enumerate(ha.data.vertices):
    q=ha.matrix_world@v.co; d=q-o0; L=d.length; d.normalize()
    hit=bv.ray_cast(o0,d)
    if hit[0] and L>hit[3]-.004: v.co=iw@(o0+d*(hit[3]-.004-.25*min(.02,max(0,L-hit[3])))); nn+=1
print('hair tucked',nn)
sb=b.modifiers.new('sub','SUBSURF'); sb.levels=0; sb.render_levels=1
# --- pose
P=r.pose.bones; up=lambda:bpy.context.view_layer.update()
def rq(bn,Q):
    p=P[bn]; Mx=p.matrix.copy(); t=Mx.translation.copy(); p.matrix=Matrix.Translation(t)@Q.to_4x4()@Matrix.Translation(-t)@Mx; up()
def rot(bn,ax,deg): rq(bn,Matrix.Rotation(math.radians(deg),3,ax))
def aim(bn,cur,to): h=P[bn].head; rq(bn,(cur-h).rotation_difference(V(to)-h).to_matrix())
def arm(s,tgt,pole):
    sh,el,wr=P['upperarm01.'+s].head.copy(),P['lowerarm01.'+s].head.copy(),P['wrist.'+s].head.copy(); a,bb=(el-sh).length,(wr-el).length; d=V(tgt)-sh; L=min(d.length,.985*(a+bb)); u=d.normalized(); ca=(a*a+L*L-bb*bb)/(2*a*L); pv=V(pole); pv=(pv-u*pv.dot(u)).normalized(); E=sh+u*a*ca+pv*a*math.sqrt(1-ca*ca)
    aim('upperarm01.'+s,el,E); aim('lowerarm01.'+s,P['wrist.'+s].head.copy(),sh+u*L)
def hand(s,F,U):
    f=(P['finger3-1.'+s].head-P['wrist.'+s].head).normalized(); u=(P['finger2-1.'+s].head-P['finger5-1.'+s].head); u=(u-f*u.dot(f)).normalized(); B0=Matrix((f,u,f.cross(u))).transposed()
    F=V(F).normalized(); U=V(U); U=(U-F*U.dot(F)).normalized(); R=Matrix((F,U,F.cross(U))).transposed()@B0.transposed(); q=R.to_quaternion(); ax=(P['wrist.'+s].head-P['lowerarm01.'+s].head).normalized(); tw=2*math.atan2(V((q.x,q.y,q.z)).dot(ax),q.w); tw=(tw+math.pi)%(2*math.pi)-math.pi; T=lambda k:Matrix.Rotation(k,3,ax)
    print('twist',s,round(math.degrees(tw)),'bend',round(math.degrees(f.angle(F)))); rq('lowerarm01.'+s,T(tw*.35)); rq('lowerarm02.'+s,T(tw*.4)); rq('wrist.'+s,R@T(-tw*.75))
def curl(s,fi,degs):
    f=(P['finger3-1.'+s].head-P['wrist.'+s].head).normalized(); u=(P['finger2-1.'+s].head-P['finger5-1.'+s].head).normalized(); N=u.cross(f) if s=='R' else f.cross(u); ax=f.cross(N)
    for j,dg in enumerate(degs): rot('finger%d-%d.%s'%(fi,j+1,s),ax,dg)
rot('spine02','X',4); rot('neck02','X',9); rot('head','X',9); rot('neck01','Z',-6)
h=P['head'].head.copy()
arm('L',h+V((.27,-.02,-.68)),(.5,.8,0)); 
arm('R',h+V((-.13,-.33,-.27)),(-.6,.3,-1)); hand('R',(.62,-.15,.75),(-.75,.1,.6))
for fi,dg in ((2,(38,28,12)),(3,(41,30,13)),(4,(44,33,14)),(5,(47,36,15))): curl('R',fi,dg)
def spread(fi,dg):
    f=(P['finger3-1.R'].head-P['wrist.R'].head).normalized(); u=(P['finger2-1.R'].head-P['finger5-1.R'].head).normalized(); rot('finger%d-1.R'%fi,u.cross(f),dg)
for fi,dg in((2,-4),(4,7),(5,13)): spread(fi,dg*float(os.environ.get('SG',-1)))
tip=P['finger1-3.R'].tail.copy(); idx=P['finger2-3.R'].tail.copy(); print('thumb-index',(tip-idx).length,tip-h,idx-h)
# eyes aim at bill
pc=(tip+idx)/2+V((.05,0,.07))
for s in 'LR':
    e0=P['eye.'+s]; q=(e0.tail-e0.head).rotation_difference(pc-e0.head); ang=math.degrees(q.angle); print('eye',ang); rq('eye.'+s,q.to_matrix() if ang<30 else Matrix.Rotation(math.radians(28),3,q.axis))
K=b.data.shape_keys.key_blocks
for k,v in dict(browInnerUp=.9,browOuterUpLeft=.55,browOuterUpRight=.3,eyeWideLeft=.25,eyeWideRight=.25,eyeLookDownLeft=.45,eyeLookDownRight=.45,jawOpen=.2,mouthFrownLeft=.35,mouthFrownRight=.35,noseSneerLeft=.15).items(): K[k].value=v
# bill
N=12; w0,h0=.148,.207; vs=[];fs=[];uv=[]
nrm=(h+V((0,-.05,.05))-pc).normalized(); X=V((1,0,0)); X=(X-nrm*X.dot(nrm)).normalized(); Y=nrm.cross(X); Y=Y if Y.z>0 else -Y; org=(tip+idx)/2-X*.018-Y*.03
for j in range(N+1):
    for i in range(N+1):
        u,v=i/N,j/N; vs.append(org+X*u*w0+Y*v*h0+nrm*(.016*math.sin(u*2.8)-.016*v*v-.006*u*v)); uv.append((u,v))
for j in range(N):
    for i in range(N): a=j*(N+1)+i; fs.append((a,a+1,a+N+2,a+N+1))
me=bpy.data.meshes.new('bill'); me.from_pydata(vs,[],fs); ul=me.uv_layers.new(); 
for l in me.loops: ul.data[l.index].uv=uv[l.vertex_index] if X.dot(V((-1,0,0)))>0 else (1-uv[l.vertex_index][0],uv[l.vertex_index][1])
for q in me.polygons: q.use_smooth=True
bo=bpy.data.objects.new('bill',me); sc.collection.objects.link(bo); m=M.new('bill'); m.use_nodes=True; t=m.node_tree; p=t.nodes['Principled BSDF']; ti=t.nodes.new('ShaderNodeTexImage'); ti.image=bpy.data.images.load(S+'/test/bill.png'); ge=t.nodes.new('ShaderNodeNewGeometry'); mx=t.nodes.new('ShaderNodeMixRGB'); t.links.new(ge.outputs['Backfacing'],mx.inputs[0]); t.links.new(ti.outputs[0],mx.inputs[1]); mx.inputs[2].default_value=(.80,.77,.70,1); BL=(t,ge,mx,ti); t.links.new(mx.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=.7; me.materials.append(m)
if me.polygons[0].normal.dot(nrm)<0: me.flip_normals()
print('bill faces him',me.polygons[0].normal.dot(nrm)>0)
C=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',C); sc.collection.objects.link(co); sc.camera=co
loc,tg,lens={'face':((.42,-1.05,.12),(0,-.06,.03),75),'mid':((.5,-1.12,.09),(-.05,-.10,-.095),50),'half':((.62,-1.45,.06),(-.035,-.10,-.075),58)}[cam]
co.location=h+V(loc); tg=h+V(tg); co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler(); C.lens=lens; C.dof.use_dof=True; C.dof.focus_distance=(h+V((.03,-.09,.07))-co.location).length; C.dof.aperture_fstop=2.8 if cam=='face' else 2.2

sc.render.use_persistent_data=True
BN=['spine02','neck02','head','eye.L','eye.R','upperarm01.R']; base={k:P[k].matrix_basis.copy() for k in BN}; W0=P['wrist.R'].matrix.copy(); K0={k.name:k.value for k in K}
def ss(a,b,x): x=max(0,min(1,(x-a)/(b-a))); return x*x*(3-2*x)
def pop(a,b,x): u=max(0,min(1,(x-a)/(b-a))); return 1-math.cos(u*math.pi*1.5)*math.exp(-3.2*u) if u<1 else 1
def pose(t):
    for k in BN: P[k].matrix_basis=base[k]
    up(); br=math.sin(t*2.1); read=1-ss(1.15,1.3,t); sh=pop(1.25,1.95,t); look=ss(2.15,2.5,t)
    rot('spine02','X',.5*br-2.5*sh); rot('neck02','X',-6*sh-5*look); rot('head','X',-6*sh-7*look+1.2*math.sin(t*3)*read); rot('head','Z',-3*read*math.sin(t*2.6)+29*look); rot('neck02','Z',16*look)
    ez=read*4*math.sin(t*6.5)+look*9; ex=read*(3*t-2)+5*sh-look*9
    for e in('eye.L','eye.R'): rot(e,'Z',ez); rot(e,'X',ex)
    bl=max(0,1-abs(t-.62)/.09)+max(0,1-abs(t-2.24)/.09); tr=sh*(1-look*.6)
    v=dict(K0); v.update(browInnerUp=.35+.65*sh,browOuterUpLeft=.1+.9*sh,browOuterUpRight=.05+.8*sh,browDownLeft=.45*(1-sh),browDownRight=.45*(1-sh),eyeWideLeft=.75*sh,eyeWideRight=.75*sh,eyeSquintLeft=.4*(1-sh),eyeSquintRight=.4*(1-sh),eyeLookDownLeft=.45*(1-look)*(1-.5*sh),eyeLookDownRight=.45*(1-look)*(1-.5*sh),jawOpen=.03+.42*tr,mouthFrownLeft=.3,mouthFrownRight=.3,eyeBlinkLeft=min(1,bl),eyeBlinkRight=min(1,bl),mouthFunnel=.15*tr)
    if bl>0: 
        for q in('eyeWideLeft','eyeWideRight'): v[q]*=1-min(1,bl)
    for k,x in v.items(): K[k].value=x
    up(); bo.matrix_world=P['wrist.R'].matrix@W0.inverted(); C.dof.focus_distance=(P['head'].matrix.translation+V((.03,-.09,.07))-co.location).length
a,bb=map(int,os.environ['FR'].split(',')); stp=int(os.environ.get('STEP',1))
for f in range(a,bb,stp):
    fn=out+'%04d.png'%f
    if os.path.exists(fn): continue
    t=time.time(); pose(f/24); sc.render.filepath=fn; bpy.ops.render.render(write_still=True); print('RENDER',f,round(time.time()-t,1),flush=True)
