"""python <film>.py shot w spp out t... | plan i n | step k"""
import sys,time,os
from film import *
def go(SHOTS,CUT,FULL):
    a=sys.argv;shot=a[1];w=int(a[2]);spp=int(a[3]);out=a[4];ts=a[5:];reset(w,w*16//9,spp);t0=time.time();u,ob=SHOTS[shot]();f0,f1=bake(shot,u,ob);C.scene.render.use_motion_blur=True;print('BUILD',shot,round(time.time()-t0,1),flush=True);os.makedirs(out,exist_ok=True)
    if ts[0]=='step':fr=list(range(f0,f1,int(ts[1])))
    elif ts[0]=='plan':
        i,n=int(ts[1]),int(ts[2]);F=FULL.get(shot,[]);fr=[f for f in range(f0,f1) if f%2==0 or f==f1-1 or f==f0 or F=='all' or any(a<=f/FPS<=b for a,b in F)][i::n]
    else:fr=[int(round(float(x)*FPS)) for x in ts]
    for f in fr:
        p=f'{out}/{f:05d}.png'
        if ts[0]=='plan' and os.path.exists(p):continue
        t0=time.time();C.scene.frame_set(f);C.scene.render.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True);os.replace(p+'.tmp.png',p);print('FR',shot,f,round(time.time()-t0,1),flush=True)
