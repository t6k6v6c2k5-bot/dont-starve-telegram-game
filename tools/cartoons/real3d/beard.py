# Борода з вусами, що росте зі шкіри обличчя, та ельфійські вуха з власних вух моделі.
from studio import *
def full(h):       # координати всіх вершин тіла без масок (індекси збігаються)
    b=h.body; ms=[(m,m.show_viewport) for m in b.modifiers if m.type!='ARMATURE']
    for m,_ in ms: m.show_viewport=False
    bpy.context.view_layer.update(); o=b.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=o.to_mesh(); C=[v.co.copy() for v in me.vertices]; o.to_mesh_clear()
    for m,v in ms: m.show_viewport=v
    bpy.context.view_layer.update(); return C
def head_info(h):      # h стоїть у нулі без повороту; вершини губ і вух (система скелета)
    b=h.body; C=full(h); g=lambda n:[C[i] for i,v in enumerate(b.data.vertices) if any(x.group==b.vertex_groups[n].index and x.weight>.5 for x in v.groups)]; return g('lips'),g('ears')
def beard(h,nm,m,L=.17,n=5200,seed=3,wash=.0):
    rn=random.Random(seed); lp,er=head_info(h); zs=sorted(p.z for p in lp); zt,zb=zs[-3],zs[2]; zm=(zt+zb)/2; mw=max(abs(p.x) for p in lp); ez=h.P['eye.L'].tail.z; bv=bvh([h.body]); yc=h.P['head'].head.y+.0
    eyf=min(p.y for p in er); print('BEARD губи %.3f..%.3f ширина %.3f очі %.3f'%(zb,zt,mw,ez))
    vs=[];fs=[];wt=[]; J=9; cnt=0; tr=0; clumps=[(rn.uniform(-1,1),rn.uniform(-.5,.5)) for _ in range(60)]
    while cnt<n and tr<n*30:
        tr+=1; mus=cnt%9==0; a=math.radians(rn.uniform(-30,30) if mus else rn.triangular(-100,100,0)); d=V((math.sin(a),-math.cos(a),0)); z=rn.uniform(zt+.001,zt+.016) if mus else rn.uniform(zb-.075,ez-.01)
        if not mus and z<zb-.045 : d=(d+V((0,0,-.9*rn.random()))).normalized()
        p,nrm=bv.ray_cast(V((0,yc,z))+d*.3,-d,.3)[:2]
        if not p: continue
        x=abs(p.x); A=abs(math.degrees(a))
        if mus:
            if x>mw*1.05 or p.y>yc-.06: continue
        else:
            u=ss(18,34,A); up=lerp(zb-.009,zm+.006,u); up=lerp(up,ez-.022,max(0,(A-34)/50)**1.25) if A>34 else up
            if p.z>up-rn.random()**3*.012 or p.y>eyf-.004: continue
            lo=lerp(zb-.085,zb-.03,ss(45,85,A))
            if p.z<lo: continue
        s_=1 if p.x>0 else -1; dn=max(0,min(1,(zm-p.z)/.05)); fr=1-ss(35,85,A)
        ln=(.034+.030*rn.random()) if mus else (.022+.030*ss(80,40,A)+L*fr*(.55+.45*dn))*rn.uniform(.78,1.05); 
        cx,cp=clumps[rn.randrange(60)]; r0=rn.uniform(.0009,.0014); ph=rn.uniform(0,6); q=p-nrm*.002; v=(nrm*.9+V((s_*.75,0,-.45)) if mus else nrm*.8+V((0,0,-.6))).normalized(); base=len(vs)
        for j in range(J):
            t=j/(J-1)
            if j:
                g=min(1,t*2.2); w=(V((s_*(.55+cx*.35),-.15+cp*.3,-.80)) if mus else V((-p.x*3.2*t+cx*.10,-.10,-1))).normalized(); v=(v.lerp(w,.42 if not mus else .5)).normalized(); q=q+v*(ln/(J-1)); q=q+V((math.sin(ph+t*7)*.0011,math.cos(ph+t*6)*.0009,0))
            rr=r0*(1-.75*t**2); e1=v.cross(V((0,1,.2))).normalized(); e2=v.cross(e1)
            for i in range(3): b=TAU*i/3; vs.append(q+(e1*math.cos(b)+e2*math.sin(b))*rr); wt.append(0 if mus else t*t*fr)
        for j in range(J-1):
            for i in range(3): i2=(i+1)%3; fs.append((base+j*3+i,base+j*3+i2,base+j*3+3+i2,base+j*3+3+i))
        cnt+=1
    o=obj(mesh(nm,[tuple(v) for v in vs],fs,[m],sm=True)); o.shape_key_add(name='Basis'); k=o.shape_key_add(name='pull',from_mix=False); k.slider_min=-1; k.slider_max=2
    for i,v in enumerate(o.data.vertices): w=wt[i]; k.data[i].co=v.co+V((-v.co.x*.45*w,-.05*w,-.085*w))
    f=o.shape_key_add(name='fwd',from_mix=False)
    for i,v in enumerate(o.data.vertices): f.data[i].co=v.co+V((0,-.075*wt[i]**.7,0))
    RL=h.P['head'].bone.matrix_local.inverted(); print('BEARD пасом',cnt)
    return o,k,(lambda:setattr(o,'matrix_world',h.r.matrix_world@h.P['head'].matrix@RL))
def elf_ears(h,up=.042,out=.020,back=.012):      # витягнути верх власних вух у вістря
    b=h.body; gi=b.vertex_groups['ears'].index; ix=[v.index for v in b.data.vertices if any(g.group==gi for g in v.groups)]
    C=full(h)
    k=b.shape_key_add(name='elfear',from_mix=False)
    for q in(-1,1):
        I=[i for i in ix if C[i].x*q>0]; zs=[C[i].z for i in I]; z0,z1=min(zs),max(zs); xs=sorted(C[i].x*q for i in I); x0=xs[len(xs)//12]; x1=xs[-1]; top=[C[i] for i in I if C[i].z>z1-.012]; yt=sum(p.y for p in top)/len(top); print('EAR',len(I),z0,z1,x0,x1,yt)
        for i in I:
            c=C[i]; u=max(0,(c.z-z0)/(z1-z0)-.42)/.58; w=u*u*min(1,max(0,(c.x*q-x0)/(.35*(x1-x0)))); k.data[i].co=k.data[i].co+V((q*out*w,(yt-c.y)*.65*w+back*w,up*w))
    k.value=1
