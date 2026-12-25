# Легковик (вигаданий, без марки): build() -> предмети; ніс дивиться в -Y, перед на y=0, довжина 4.05
from kit import *
import random
def build(paint=(.10,.20,.34)):
    pm=mat('paint',paint,.28,met=.35,coat=.8); gl=mat('cgl',(.012,.016,.02),.06); blk=mat('cblk',(.015,.015,.017),.6); chrome=mat('chr',(.75,.76,.78),.18,met=1.); rub=mat('rub',(.018,.018,.02),.85); rim=mat('rim',(.55,.56,.58),.35,met=.9); redm=mat('tailr',(.45,.01,.01),.25); O=[]
    A=lambda o:(O.append(o),o)[1]
    # станції по довжині: y, півширина, верх, нижня кромка, рівень поясу, півширина даху
    ST=[(0,.62,.66,.30,.60,.55),(.03,.71,.76,.24,.66,.60),(.12,.77,.82,.21,.72,.64),(.35,.80,.875,.20,.79,.66),(.75,.815,.925,.20,.835,.67),(1.02,.82,.955,.20,.86,.67),(1.16,.82,1.03,.20,.87,.665),(1.50,.825,1.27,.20,.88,.62),(1.78,.825,1.40,.20,.885,.59),(2.10,.825,1.44,.20,.89,.585),(2.75,.825,1.43,.20,.895,.58),(3.25,.82,1.37,.20,.90,.57),(3.60,.81,1.20,.21,.90,.58),(3.86,.79,.96,.22,.86,.60),(4.0,.75,.80,.25,.74,.58),(4.05,.68,.62,.32,.60,.55)]
    vs=[];fs=[];mi=[]; N=17
    for y,w,zt,zb,zs,wr in ST:
        gh=max(0,zt-zs); half=[(w*.90,zb),(w*.985,zb+.09),(w,zb+(zs-zb)*.45),(w*.995,zb+(zs-zb)*.8),(w*.965,zs),(w*.93,zs+min(.03,gh*.3))]
        if gh>.25: half+=[(lerp_(w*.93,wr,.85),zt-.10*min(1,gh*2)),(wr*.86,zt-.022),(0,zt)]
        else: half+=[(w*.80,zs+gh*.75),(w*.5,zs+gh*.95),(0,zt)]
        full=[(-x,z) for x,z in half]+[(x,z) for x,z in half[-2::-1]]; vs+=[(x,y,z) for x,z in full]
    for j in range(len(ST)-1):
        for i in range(N-1):
            a=j*N+i; fs.append((a,a+1,a+N+1,a+N)); y=(ST[j][0]+ST[j+1][0])/2; k=min(i,N-2-i); m=0
            if k==5 and 1.55<y<3.4: m=1                       # бокові вікна
            if k in(6,7) and 1.05<y<1.75: m=1               # лобове
            if k in(6,7) and 3.3<y<3.8: m=1                 # заднє
            if k==0: m=2
            mi.append(m)
    n=len(vs)
    for j in(0,len(ST)-1): fs.append(tuple(range(j*N,j*N+N))[::(1 if j else -1)]); mi.append(0)
    body=A(obj(mesh('carb',vs,fs,[pm,gl,blk],mi,sm=True))); b=body.modifiers.new('s','SUBSURF'); b.levels=b.render_levels=2
    def bx(x0,x1,y0,y1,z0,z1,m,bv=.01):
        o=A(obj(box('cb',x1-x0,y1-y0,z1-z0,m),((x0+x1)/2,(y0+y1)/2,z0)))
        if bv: q=o.modifiers.new('b','BEVEL'); q.width=bv; q.segments=3
        return o
    # стійки, шви дверей, ручки, дзеркала
    for q in(-1,1):
        for y in(2.32,): p=bx(q*.72-.045,q*.72+.045,y-.04,y+.04,.90,1.33,pm); p.rotation_euler=(0,q*-.33,0)
        for y in(1.35,2.32,3.18): bx(q*.822-.006,q*.822+.006,y-.005,y+.005,.32,.86,blk,0)
        for y in(2.12,2.98): bx(q*.835-.014,q*.835+.014,y-.09,y+.05,.76,.785,chrome,.006)
        o=bx(q*.93-.10,q*.93+.10,1.40,1.50,.93,1.07,pm,.03); bx(q*.93-.08,q*.93+.08,1.498,1.505,.945,1.055,chrome,.002); bx(min(q*.78,q*.86),max(q*.78,q*.86),1.42,1.47,.95,.99,blk,.008)
        bx(q*.60-.12,q*.60+.12,3.96,4.045,.62,.80,redm,.02); bx(q*.829-.004,q*.829+.004,.62,3.35,.46,.51,blk,.004)
    # перед: решітка, бампер, номер
    bx(-.36,.36,-.030,.04,.585,.70,blk,.012)
    for i in range(5): bx(-.34,.34,-.036,-.026,.598+i*.021,.605+i*.021,chrome,.002)
    bx(-.74,.74,-.075,.10,.33,.50,blk,.035); bx(-.45,.45,-.080,-.07,.25,.33,blk,.01); pl=A(obj(quad('nom',.52,.11,mat('nomm',im='nomer',r=.4)),(0,-.080,.415),math.pi)); pl.location=(0,-.079,.36)
    # фари
    H={}
    for q in(-1,1):
        x=q*.535; bx(x-.135,x+.135,-.036,.06,.555,.725,chrome,.03)
        off=mat('hl%d'%q,(.55,.60,.66) if q>0 else (1,.93,.78),.12,met=.6 if q>0 else 0,e=0); H[q]=off
        o=A(obj(lathe('hlr',[(0,.0),(.058,0),(.070,.012),(.074,.020)],[off],K=36),(x-q*.02,-.040,.640))); o.rotation_euler=(-math.pi/2,0,0)
        g=mat('hlg%d'%q,(.9,.95,1),.03); g.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.16; bx(x-.125,x+.125,-.050,-.044,.565,.715,g,.004)
        bx(x+q*.145-.02,x+q*.145+.02,-.02,.06,.57,.71,mat('ind%d'%q,(.8,.28,.02),.25),.012)
    # колеса
    for q in(-1,1):
        for y in(.78,3.22):
            o=A(obj(lathe('arch',[(0,0),(.345,0),(.355,.004)],[blk],K=48),(q*.822,y,.33))); o.rotation_euler=(0,q*math.pi/2,0)
            o=A(obj(lathe('whl',[(0,.03),(.05,.035),(.17,.02),(.19,.03),(.20,.045),(.26,.045),(.295,.02),(.30,-.03),(.30,-.16)],[rim,rub],lambda j,i:0 if j<4 else 1,K=48),(q*.80,y,.30))); o.rotation_euler=(0,q*math.pi/2,0); o['w']=1
            for i in range(5): a=i*TAU/5; p=A(obj(box('sp',.035,.012,.15,rim),(q*.835,y+math.cos(a)*.03,.30+math.sin(a)*.03))); p.rotation_euler=(math.pi/2-a+math.pi,0,0) if 0 else (a-math.pi/2,0,0)
    root=bpy.data.objects.new('car',None); bpy.context.scene.collection.objects.link(root)
    for o in O: o.parent=root
    return root,O,H
def lerp_(a,b,k): return a+(b-a)*k
