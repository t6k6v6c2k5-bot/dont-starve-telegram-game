# Керування людиною: поза, рука з цільовою точкою, пальці, погляд, міміка. Усе — чиста функція часу.
import bpy,math
from mathutils import Vector as V,Matrix
R3=lambda ax,d:Matrix.Rotation(math.radians(d),3,ax)
def ss(a,b,x): x=max(0,min(1,(x-a)/(b-a))); return x*x*(3-2*x)
def pop(a,b,x): u=max(0,min(1,(x-a)/(b-a))); return 1-math.cos(u*math.pi*1.5)*math.exp(-3.2*u) if 0<u<1 else u
def pulse(t,c,w=.09): return max(0,1-abs(t-c)/w)
ALIAS=dict(brow=('browInnerUp',),browO=('browOuterUpLeft','browOuterUpRight'),browD=('browDownLeft','browDownRight'),wide=('eyeWideLeft','eyeWideRight'),squint=('eyeSquintLeft','eyeSquintRight'),down=('eyeLookDownLeft','eyeLookDownRight'),blink=('eyeBlinkLeft','eyeBlinkRight'),jaw=('jawOpen',),frown=('mouthFrownLeft','mouthFrownRight'),smile=('mouthSmileLeft','mouthSmileRight'),press=('mouthPressLeft','mouthPressRight'),stretch=('mouthStretchLeft','mouthStretchRight'),sneer=('noseSneerLeft','noseSneerRight'),cheek=('cheekSquintLeft','cheekSquintRight'),puff=('cheekPuff',),funnel=('mouthFunnel',),pucker=('mouthPucker',),shrug=('mouthShrugLower','mouthShrugUpper'))
class Human:
    auto=False; dn=0      # auto: очі не далі 17°, повіки йдуть за поглядом униз (без «білих очей»)
    def __init__(s,nm,loc=(0,0,0),yaw=0):
        s.r=bpy.data.objects[nm]; s.nm=nm; s.r.location=loc; s.r.rotation_mode='XYZ'; s.r.rotation_euler=(0,0,math.radians(yaw)); s.P=s.r.pose.bones
        s.body=bpy.data.objects[nm+'.body']; s.meshes=[o for o in bpy.data.objects if o.name.startswith(nm+'.') and o.type=='MESH']
        s.K=[o.data.shape_keys.key_blocks for o in s.meshes if o.data.shape_keys]; bpy.context.view_layer.update(); s.base={}; s.up()
        s.rest={b.name:(s.r.matrix_world@b.head) for b in s.P}
    def up(s): bpy.context.view_layer.update()
    def L(s,w): return s.r.matrix_world.inverted()@V(w)      # світ -> скелет
    def W(s,l): return s.r.matrix_world@V(l)
    def reset(s):
        for b in s.P: b.matrix_basis=s.base.get(b.name,Matrix())
        s.up()
    def keep(s): s.base={b.name:b.matrix_basis.copy() for b in s.P}
    def rq(s,bn,Q):
        p=s.P[bn]; M=p.matrix.copy(); t=M.translation.copy(); p.matrix=Matrix.Translation(t)@Q.to_4x4()@Matrix.Translation(-t)@M; s.up()
    def rot(s,bn,ax,d):
        if abs(d)>1e-4: s.rq(bn,R3(ax,d))
    def aim(s,bn,cur,to): h=s.P[bn].head; s.rq(bn,(cur-h).rotation_difference(to-h).to_matrix())
    def arm(s,sd,tgt,pole):    # tgt — зап'ясток у світі; повертає недотяг
        P=s.P; tgt=s.L(tgt); sh,el,wr=[P[k+sd].head.copy() for k in('upperarm01.','lowerarm01.','wrist.')]; a,b=(el-sh).length,(wr-el).length; d=tgt-sh; L=min(d.length,.985*(a+b)); u=d.normalized(); ca=max(-1,min(1,(a*a+L*L-b*b)/(2*a*L))); pv=V(pole); pv=(pv-u*pv.dot(u)).normalized(); E=sh+u*a*ca+pv*a*math.sqrt(1-ca*ca)
        s.aim('upperarm01.'+sd,el,E); s.aim('lowerarm01.'+sd,P['wrist.'+sd].head.copy(),sh+u*L); s.miss=max(0,d.length-L); return s.miss
    def frame(s,sd):
        P=s.P; f=(P['finger3-1.'+sd].head-P['wrist.'+sd].head).normalized(); u=P['finger2-1.'+sd].head-P['finger5-1.'+sd].head; u=(u-f*u.dot(f)).normalized(); return f,u,(u.cross(f) if sd=='R' else f.cross(u))   # пальці, до великого, долоня
    def hand(s,sd,F,U,lim=180):    # F — куди пальці, U — куди бік великого (у системі тіла)
        f,u,_=s.frame(sd); F=V(F).normalized(); x0=(s.P['wrist.'+sd].head-s.P['lowerarm01.'+sd].head).normalized(); g=math.degrees(x0.angle(F)); F=(Matrix.Rotation(math.radians(lim),3,x0.cross(F).normalized())@x0) if g>lim else F; U=V(U); U=(U-F*U.dot(F)).normalized(); R=Matrix((F,U,F.cross(U))).transposed()@Matrix((f,u,f.cross(u)))
        q=R.to_quaternion(); q=q.slerp(q,1); P=s.P; ax=(P['wrist.'+sd].head-P['lowerarm01.'+sd].head).normalized(); tw=2*math.atan2(V((q.x,q.y,q.z)).dot(ax),q.w); tw=((tw+math.pi)%(2*math.pi)-math.pi); T=lambda x:Matrix.Rotation(x,3,ax)
        s.flex=math.degrees(ax.angle(F)); s.tw=math.degrees(tw); s.rq('lowerarm01.'+sd,T(tw*.35)); s.rq('lowerarm02.'+sd,T(tw*.4)); s.rq('wrist.'+sd,R@T(-tw*.75))
    def curl(s,sd,d):          # d={палець:(а,б,в)}; великий — 1
        for fi,dg in d.items():
            f,u,N=s.frame(sd); ax=f.cross(N)
            for j,g in enumerate(dg): s.rot('finger%d-%d.%s'%(fi,j+1,sd),ax,g)
    def thumb(s,sd,k,a=.75,b=.55,c=.12):   # великий палець притиснути до долоні
        f,u,N=s.frame(sd); p=s.P['finger1-1.'+sd]; d=(s.P['finger1-3.'+sd].tail-p.head).normalized(); t=(f*a+N*b+u*c).normalized(); q=d.rotation_difference(t); s.rq('finger1-1.'+sd,Matrix.Rotation(q.angle*k,3,q.axis))
    def eyept(s): return s.W((s.P['eye.L'].tail+s.P['eye.R'].tail)/2)
    def hang(s,out=.17):               # руки вздовж тіла
        for sd,q in(('L',1),('R',-1)):
            sh=s.P['upperarm01.'+sd].head.copy(); w=s.W(sh+V((out*q,-.05,-.49))); s.arm(sd,w,(q*.6,.8,0)); s.hand(sd,(-.08*q,-.12,-1),(-.25*q,-1,0)); s.curl(sd,{2:(10,12,8),3:(14,14,8),4:(17,16,9),5:(20,17,9)})
            for fi,g in((2,5),(4,-6),(5,-13)): s.rot('finger%d-1.%s'%(fi,sd),s.frame(sd)[2],g*(1 if sd=='R' else -1))
    def legs(s,d):   # звести ноги з широкої стійки: d градусів на кожну, стопи рівно
        for sd,q in(('L',1),('R',-1)): s.rot('upperleg01.'+sd,'Y',d*q); s.rot('foot.'+sd,'Y',-d*q)
    def look(s,pt,head=.55,lim=30):   # повернути голову частково, решту — очима
        c=(s.P['eye.L'].head+s.P['eye.R'].head)/2; d=(s.L(pt)-c); yaw=math.degrees(math.atan2(d.x,-d.y)); pit=math.degrees(math.atan2(-d.z,math.hypot(d.x,d.y)))
        # d.x>0 => поворот довкола Z додатний (обличчя дивиться в -Y)
        s.rot('neck02','Z',yaw*head*.4); s.rot('head','Z',yaw*head*.6); s.rot('neck02','X',pit*head*.4); s.rot('head','X',pit*head*.6)
        s.eyes(pt,lim)
    def eyes(s,pt,lim=30):
        c=(s.P['eye.L'].head+s.P['eye.R'].head)/2; p=c+(s.L(pt)-c)*2.6; s.eye=[]   # без косоокості
        if s.auto: lim=min(lim,17)
        d_=(p-c).normalized(); f_=((s.P['eye.L'].tail-s.P['eye.L'].head)+(s.P['eye.R'].tail-s.P['eye.R'].head)).normalized(); s.dn=max(0,min(lim,math.degrees(math.asin(max(-1,min(1,f_.z)))-math.asin(max(-1,min(1,d_.z))))))
        for e in('eye.L','eye.R'):
            b=s.P[e]; q=(b.tail-b.head).rotation_difference(p-b.head); a=math.degrees(q.angle); s.eye.append(a); s.rq(e,Matrix.Rotation(math.radians(min(a,lim)),3,q.axis) if a>.01 else Matrix.Identity(3))
    def face(s,**k):
        v={}
        for a,x in k.items():
            for n in ALIAS.get(a,(a,)): v[n]=max(0,min(1.8,v.get(n,0)+x))
        if s.auto:
            for n in('eyeBlinkLeft','eyeBlinkRight'): v[n]=max(v.get(n,0),s.dn*.027)
        b=max(v.get('eyeBlinkLeft',0),0)
        if b>0:
            for n in('eyeWideLeft','eyeWideRight','eyeLookDownLeft','eyeLookDownRight'): v[n]=v.get(n,0)*(1-min(1,b))
        for kb in s.K:
            for n in kb.keys():
                if n in KEYS: kb[n].slider_max=2; kb[n].value=v.get(n,0)
KEYS=set(sum(map(list,ALIAS.values()),[]))|{'jawForward','jawLeft','jawRight','mouthLeft','mouthRight','mouthClose'}
