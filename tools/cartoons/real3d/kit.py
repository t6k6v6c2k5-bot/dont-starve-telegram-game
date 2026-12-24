# Спільні цеглинки сцен: матеріали, меші, світло
import bpy,os,math
from human import *
S=os.environ["S"]; LB=S+"/test/lab/"; TAU=math.tau; M=None; col=None
def init(sc):
    global M,col; M=bpy.data.materials; col=sc.collection
img=lambda n:bpy.data.images.load(LB+n+'.png',check_existing=True)
def mat(n,c=(.8,.8,.8),r=.5,im=None,e=0,met=0,coat=0,uv=None):
    m=M.new(n); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=tuple(c)+(1,); p.inputs['Roughness'].default_value=r; p.inputs['Metallic'].default_value=met; p.inputs['Coat Weight'].default_value=coat
    if im:
        q=m.node_tree.nodes.new('ShaderNodeTexImage'); q.image=img(im); m.node_tree.links.new(q.outputs[0],p.inputs['Base Color'])
        if e: m.node_tree.links.new(q.outputs[0],p.inputs['Emission Color'])
        if uv: 
            a=m.node_tree.nodes.new('ShaderNodeTexCoord'); b=m.node_tree.nodes.new('ShaderNodeMapping'); b.inputs['Scale'].default_value=(uv,uv,uv); m.node_tree.links.new(a.outputs['Object'],b.inputs[0]); m.node_tree.links.new(b.outputs[0],q.inputs[0])
    elif e: p.inputs['Emission Color'].default_value=tuple(c)+(1,)
    p.inputs['Emission Strength'].default_value=e; return m
def obj(me,loc=(0,0,0),rot=0,sc_=None):
    o=bpy.data.objects.new(me.name,me); col.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rot)
    if sc_: o.scale=sc_
    return o
def mesh(n,vs,fs,ms,mi=None,uv=None,sm=False):
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs)
    for m in ms: me.materials.append(m)
    for i,p in enumerate(me.polygons):
        if mi: p.material_index=mi[i]
        p.use_smooth=sm
    if uv:
        l=me.uv_layers.new()
        for p in me.polygons:
            for li,c in zip(p.loop_indices,uv[p.index]): l.data[li].uv=c
    return me
Q=[(0,0),(1,0),(1,1),(0,1)]
def box(n,sx,sy,sz,m,front=None):  # лицьова грань дивиться в +Y (до покупця)
    x,y,z=sx/2,sy/2,sz; vs=[(-x,-y,0),(x,-y,0),(x,y,0),(-x,y,0),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    fs=[(2,3,7,6),(0,1,5,4),(1,2,6,5),(3,0,4,7),(4,5,6,7),(3,2,1,0)]; return mesh(n,vs,fs,[m,front or m],[1,0,0,0,0,0],[Q]*6)
def bag(n,w,d,h,fm,bm):   # м'яка пачка: подушка з запаяним верхом
    N,K=12,16; vs=[];fs=[];uv=[];mi=[]
    for side in(1,-1):
        o=len(vs)
        for j in range(K+1):
            for i in range(N+1):
                u,v=i/N,j/K; e=(1-abs(2*u-1)**3.2)*min(1,v*9)**.5*min(1,(1-v)*3.2)**.8; k=1-.05*math.sin(v*9+u*4)*(.4); vs.append(((u-.5)*w*(1-.05*math.sin(v*math.pi)),side*(d/2*e*k+.0002),v*h))
        for j in range(K):
            for i in range(N):
                a=o+j*(N+1)+i; q=(a,a+1,a+N+2,a+N+1); c=[(i/N,j/K),((i+1)/N,j/K),((i+1)/N,(j+1)/K),(i/N,(j+1)/K)]
                if side==1: q=q[::-1]; c=[(1-x,y) for x,y in c[::-1]]
                fs.append(q); uv.append(c); mi.append(0 if side==1 else 1)
    return mesh(n,vs,fs,[fm,bm],mi,uv,True)
def lathe(n,prof,ms,fm=None,K=24):
    vs=[];fs=[];uv=[];mi=[]
    for r,z in prof:
        for i in range(K): vs.append((r*math.cos(TAU*i/K),r*math.sin(TAU*i/K),z))
    for j in range(len(prof)-1):
        for i in range(K): fs.append((j*K+i,j*K+(i+1)%K,(j+1)*K+(i+1)%K,(j+1)*K+i)); u=lambda x:((.75-x/K)%1.0001)*3-1; uv.append([(u(i),0),(u(i+1),0),(u(i+1),1),(u(i),1)]); mi.append(fm(j,i) if fm else 0)
    return mesh(n,vs,fs,ms,mi,uv,True)
def quad(n,w,h,m,both=False):   # площина XZ, лицем у +Y; текстура читається з боку +Y
    return mesh(n,[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(1,0,3,2)],[m],uv=[[(0,0),(1,0),(1,1),(0,1)]])
def sheet(n,w,h,m):      # аркуш на столі, лицем угору; низ аркуша — в -Y
    return mesh(n,[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],[m],uv=[[(0,0),(1,0),(1,1),(0,1)]])
def area(loc,tgt,sx,sy,p,c,cam=False):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=p; l.color=c; o=obj(l,loc); o.rotation_euler=(V(tgt)-V(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam; return o
