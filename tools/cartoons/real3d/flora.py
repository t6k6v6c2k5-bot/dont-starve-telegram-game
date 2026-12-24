# Хвойні: гілки з голками, дерева, екземпляри колекцій
import bpy,random,math
import kit; from kit import *
def lerp(a,b,k): return a+(b-a)*k
BK=[None]
def needle(n,c):
    m=mat(n,c,.55); t=m.node_tree; p=t.nodes['Principled BSDF']; g=t.nodes.new('ShaderNodeNewGeometry'); s=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['True Normal'],s.inputs[0]); o=t.nodes.new('ShaderNodeObjectInfo'); r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=tuple(x*.6 for x in c)+(1,); r.color_ramp.elements[1].color=tuple(x*1.35 for x in c)+(1,); t.links.new(o.outputs['Random'],r.inputs[0]); t.links.new(r.outputs[0],p.inputs['Base Color']); p.inputs['Subsurface Weight'].default_value=0; return m
def branch(n,m,twn,nl,nw,seed,L=1.,dens=.011,rad=1.):    # гілка вздовж +Y довжиною 1 із пагонами й голками
    r=random.Random(seed); vs=[];fs=[];mi=[]
    def stem(a,b,ra,rb):
        d=(b-a).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); o=len(vs)
        for p,q in((a,ra),(b,rb)): vs.extend(tuple(p+(u*math.cos(TAU*i/4)+w*math.sin(TAU*i/4))*q) for i in range(4))
        for i in range(4): fs.append((o+i,o+(i+1)%4,o+4+(i+1)%4,o+4+i)); mi.append(1)
        k=int((b-a).length/dens)
        for i in range(k):
            p=a.lerp(b,(i+.5)/k)
            for j in range(4):
                an=TAU*(j/4+r.random()*.25+i*.31); out=(u*math.cos(an)+w*math.sin(an)); q=(d*.62+out).normalized(); s=d.cross(out)*nw; o=len(vs); e=p+q*nl*r.uniform(.8,1.15); vs.extend((tuple(p-s),tuple(p+s),tuple(e))); fs.append((o,o+1,o+2)); mi.append(0)
    P=lambda y:V((0,y,-.10*y*y+.05*y)); 
    for i in range(6): stem(P(i/6*L),P((i+1)/6*L),.010*rad*(1-i/7),.010*rad*(1-(i+1)/7))
    for i in range(twn):
        y=(.16+.80*i/twn)*L; q=1 if i%2 else -1; l=(.40*(1-y/L)+.09)*L*r.uniform(.85,1.1); d=V((q*.78,.62,r.uniform(-.12,.06))).normalized(); a=P(y); b=a+d*l; stem(a,b,.005*rad,.002*rad)
        if l>.2:
            for w_ in(.45,.7): c=a.lerp(b,w_); stem(c,c+V((q*.25,.95,0)).normalized()*l*.35,.003,.0015); stem(c,c+V((q*1.,.05,0)).normalized()*l*.30,.003,.0015)
    return mesh(n,vs,fs,[m,BK[0]],mi)
def tree(nm,H,wid,bs,step,nper,z0,seed):
    r=random.Random(seed); co=bpy.data.collections.new(nm); old=kit.col; kit.col=co; obj(lathe('tr',[(.018*H/1.2,0),(.012*H/1.2,H*.6),(.003,H)],[BK[0]],K=10)); z=z0; k=0
    while z<H*.985:
        f=1-(z-z0)/(H-z0); L=max(.05,wid*(f**.85))
        n=max(4,int(nper*(.55+.45*f)))
        for i in range(n):
            a=TAU*(i/n)+k*1.1+r.uniform(-.2,.2); l=L*r.uniform(.82,1.1); o=obj(r.choice(bs),(0,0,z+r.uniform(-.3,.3)*step)); o.rotation_euler=(math.radians(lerp(38,-6,min(1,f*1.6))+r.uniform(-6,6)),0,a); o.scale=(l*.95,l,l)
        z+=step*(.55+.45*f); k+=1
    o=obj(r.choice(bs),(0,0,H*.94)); o.rotation_euler=(math.radians(88),0,0); o.scale=(.10*H/1.6+.05,)*3; kit.col=old; return co
def inst(co,loc,rot=0,s=1.):
    e=bpy.data.objects.new('i',None); e.instance_type='COLLECTION'; e.instance_collection=co; kit.col.objects.link(e); e.location=loc; e.rotation_euler=(0,0,rot); e.scale=(s,)*3; return e
