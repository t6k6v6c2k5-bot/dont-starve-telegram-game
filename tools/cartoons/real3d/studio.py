# Спільна «студія»: відкрити героїв, камера, швидкий рендер (нерухома камера → рахуємо лише рухому частину), наїзд цифровий.
import bpy,os,sys,math,random,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit; from kit import *
from bpy_extras.object_utils import world_to_camera_view as w2c
S=os.environ['S']
def lerp(a,b,k): return a+(b-a)*k
class St: pass
Z=St(); Z.miss=Z.flex=0; Z.movers=[]
def start(cast,keep=None):
    bpy.ops.wm.open_mainfile(filepath=S+'/test/%s.blend'%cast); sc=bpy.context.scene
    for o in list(bpy.data.objects):
        if keep and o.name.split('.')[0] not in keep: bpy.data.objects.remove(o)
    kit.init(sc); Z.sc=sc
    Z.C=bpy.data.cameras.new('c'); Z.cam=obj(Z.C); sc.camera=Z.cam; C=Z.C; C.dof.use_dof=True; C.sensor_fit='VERTICAL'; C.sensor_height=32; C.clip_start=.02
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; Z.BG=w.node_tree.nodes['Background'].inputs; return sc,bpy.data.materials
def shot(loc,tg,lens,fd,fs=2.4,roll=0):
    loc,tg=V(loc),V(tg); c=Z.cam; c.location=loc; c.rotation_euler=(tg-loc).to_track_quat('-Z','Y').to_euler(); c.rotation_euler.rotate_axis('Z',math.radians(roll)); Z.C.lens=lens; Z.C.dof.focus_distance=(V(fd)-loc).length; Z.C.dof.aperture_fstop=fs
def seg(SHOTS,t,DUR):
    i=max(j for j,s in enumerate(SHOTS) if s[0]<=t+1e-6); a=SHOTS[i][0]; b=SHOTS[i+1][0] if i+1<len(SHOTS) else DUR; return SHOTS[i][1],t-a,(t-a)/(b-a),i
def quality(smp,W,H):
    sc=Z.sc; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=smp; c.use_denoising=True; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=4; c.transparent_max_bounces=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.05; c.denoising_prefilter='FAST'; c.caustics_reflective=False; c.caustics_refractive=True; c.sample_clamp_indirect=4
    sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=W,H; v=sc.view_settings; v.view_transform='AgX'; v.look='AgX - Medium High Contrast'; v.exposure=float(os.environ.get('EXP',.2))
def grip(h,sd,c,F,U,r,pole=(0,.4,-.8),lim=50,a1=None,th=(1,.35,.92,0),n=4):   # обхопити циліндр радіуса r з віссю в точці c (світ): фаланги — дотичні до кола
    R=r+.0095; at=lambda x:math.degrees(math.atan(x/R)); a1=a1 or (20 if r>.03 else 30 if r>.015 else 50); q=math.radians(a1); fx,nx=.0225*math.cos(q)-R*math.sin(q),.0225*math.sin(q)+R*math.cos(q); a2,a3=min(80,at(.0225)+at(.0135)),min(50,at(.0135)+at(.011))
    w=V(c); q0={b.name:b.matrix_basis.copy() for b in h.P}
    for i in range(n):
        for b in h.P: b.matrix_basis=q0[b.name]
        h.up(); p0=list(pole); p0[0]*=(1 if sd=='L' else -1); h.arm(sd,w,p0); h.hand(sd,F,U,lim); f,u,N=h.frame(sd); a=(h.P['finger3-1.'+sd].head+h.P['finger4-1.'+sd].head)/2+f*fx+N*nx; e=V(c)-h.W(a)
        if e.length<.0015: break
        if i<n-1: w+=e
    h.curl(sd,{2:(a1,a2,a3),3:(a1,a2,a3),4:(a1,a2,a3),5:(a1+3,a2,a3)}); h.thumb(sd,*th); h.curl(sd,{1:(0,-22,-30)}); Z.miss=max(Z.miss,h.miss,e.length); Z.flex=max(Z.flex,h.flex)
    u=h.frame(sd)[1]; return (h.r.matrix_world.to_3x3()@u).normalized()
def bbox(objs):   # рамка рухомих об'єктів у кадрі (0..1), None — поза кадром
    sc,cam=Z.sc,Z.cam; dg=bpy.context.evaluated_depsgraph_get(); xs=[];ys=[]
    for o in objs:
        if o.hide_render: continue
        e=o.evaluated_get(dg); m=e.matrix_world; vs=e.data.vertices; st=max(1,len(vs)//160)
        for i in range(0,len(vs),st):
            p=w2c(sc,cam,m@vs[i].co)
            if p.z>0: xs.append(p.x); ys.append(p.y)
    if not xs: return None
    a,b,c,d=min(xs)-.035,max(xs)+.035,min(ys)-.02,max(ys)+.02; a,b,c,d=max(0,a),min(1,b),max(0,c),min(1,d); return None if b-a<.01 or d-c<.01 else (a,b,c,d)
def run(scene,SHOTS,DUR,static=(),zoom={}):
    from PIL import Image,ImageDraw,ImageFilter
    import numpy as np
    out,smp,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); quality(smp,W,H); R=Z.sc.render
    ts=[float(x) for x in os.environ['TS'].split(',')] if 'TS' in os.environ else [f/24 for f in range(*map(int,os.environ['FR'].split(',')),int(os.environ.get('STEP',2)))]; fast='TS' not in os.environ and os.environ.get('FAST','1')=='1'
    last=None; prev=None; box0=None; keys={}
    for t in ts:
        n=round(t*24); fn=out+'%04d.png'%n; q=time.time(); s,u,k,i=seg(SHOTS,t,DUR); have=os.path.exists(fn)
        if have and os.path.exists(out+'raw%04d.png'%n):
            last=i; prev=None; continue
        Z.movers=[]; Z.key=None; scene(t); kf=keys.get(Z.key) if Z.key is not None and fast else None
        if kf: Image.open(kf).save(fn); print('RENDER',round(t,2),s,'copy',flush=True); last=None; continue
        bpy.context.view_layer.update(); raw=out+'raw%04d.png'%n; mode='full'; R.use_border=False
        if fast and s in static and last==i and prev is not None:
            b=bbox(Z.movers); 
            if b is None and box0 is None: im=prev.copy(); mode='same'
            else:
                b=b or box0; u_=(min(b[0],box0[0]),max(b[1],box0[1]),min(b[2],box0[2]),max(b[3],box0[3])) if box0 else b
                R.use_border=True; R.use_crop_to_border=True; R.border_min_x,R.border_max_x,R.border_min_y,R.border_max_y=u_; R.filepath=raw; bpy.ops.render.render(write_still=True); p=Image.open(raw).convert('RGB'); x=int(round(u_[0]*W)); y=int(round((1-u_[3])*H)); x=min(max(0,x),W-p.width); y=min(max(0,y),H-p.height)
                m=Image.new('L',p.size,0); g=8; ImageDraw.Draw(m).rectangle((0 if x<=1 else g,0 if y<=1 else g,p.width-(0 if x+p.width>=W-1 else g),p.height-(0 if y+p.height>=H-1 else g)),fill=255); m=m.filter(ImageFilter.GaussianBlur(3)); im=prev.copy(); im.paste(p,(x,y),m); mode='part'
            box0=b or box0
        else:
            R.filepath=raw; bpy.ops.render.render(write_still=True); im=Image.open(raw).convert('RGB'); box0=bbox(Z.movers) if s in static else None
        im.save(raw); prev=im; last=i; z=zoom.get(s)
        if z:
            f=lerp(z[0],z[1],k); cx,cy=(z[2],z[3]) if len(z)>2 else (.5,.45); w,h=W/f,H/f; x=(W-w)*cx; y=(H-h)*cy; im=im.resize((W,H),Image.LANCZOS,box=(x,y,x+w,y+h))
        post=getattr(Z,'post',None); im=post(im,t,s) if post else im; im.save(fn); keys[Z.key]=fn; print('RENDER',round(t,2),s,mode,round(time.time()-q,1),'miss',round(Z.miss,3),'flex',round(Z.flex),flush=True)
