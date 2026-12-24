import cv2,numpy as np,os,sys,subprocess,glob,math
from tl import D
FPS=24;W,H=1080,1920;src=sys.argv[1] if len(sys.argv)>1 else 'fr';cv2.setNumThreads(3)
CUT=[(0,3.8),(3.8,9.6),(9.6,15.5),(15.5,16.6),(16.6,22.8),(22.8,30.6),(30.6,35.4),(35.4,41.4),(41.4,46.0)]
S=lambda a,b,t:(lambda u:u*u*(3-2*u))(min(1,max(0,(t-a)/(b-a))))
have=sorted(int(os.path.basename(p)[:5]) for p in glob.glob(src+'/?????.png'));HS=set(have)
def rd(f):return cv2.imread(f'{src}/{f:05d}.png')
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def frame(f):
    if f in HS:return rd(f)
    a,b=[(int(round(x*FPS)),int(round(y*FPS))) for x,y in CUT if int(round(x*FPS))<=f<int(round(y*FPS))][0]
    p=max([h for h in have if a<=h<f],default=None);q=min([h for h in have if f<h<b],default=None)
    if p is None or q is None:return rd(q if p is None else p)
    A,B=rd(p),rd(q);u=(f-p)/(q-p);g=lambda x:cv2.cvtColor(x,cv2.COLOR_BGR2GRAY);F=dis.calc(g(A),g(B),None);G=dis.calc(g(B),g(A),None);h,w=A.shape[:2];X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32))
    wa=cv2.remap(A,X-F[...,0]*u,Y-F[...,1]*u,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);wb=cv2.remap(B,X-G[...,0]*(1-u),Y-G[...,1]*(1-u),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    return cv2.addWeighted(wa,1-u,wb,u,0)
def openness(t):
    o=S(.15,.55,t)*.55-.40*S(.62,.8,t)*(1-S(.85,1.,t))+.45*S(.95,1.4,t) if t<1.45 else 1.
    for c in(3.8,35.4,41.4,30.6):o=min(o,1-S(c-.11,c-.01,t)*(1-S(c+.02,c+.16,t)))
    for c in(13.0,24.05,38.2):o=min(o,1-.96*S(c-.09,c,t)*(1-S(c+.03,c+.15,t)))
    o=min(o,1-.62*S(6.95,7.4,t)*(1-S(8.0,8.35,t)))          # yawn squint
    if t>42:o=min(o,1-.35*S(43.9,44.2,t)+.2*S(44.25,44.45,t)-.85*S(44.5,45.3,t))if t<46.2 else S(46.3,46.9,t)
    return max(0,o)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);nx=(xx-W/2)/(W/2);ny=(yy-H*.47)/(H/2);R2=nx*nx*.55+ny*ny
vig=(1-.15*np.clip(R2-.25,0,1)**1.1)[...,None]
rng=np.random.default_rng(1);GR=[cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),.8)*5.2 for _ in range(7)]
nzx=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),38);nzx/=nzx.std();nzy=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),30);nzy/=nzy.std()
drop=np.zeros((H,W,2),np.float32);dl=[]
for _ in range(46):dl.append((rng.uniform(40,W-40),rng.uniform(40,H*.8),rng.uniform(10,44),rng.uniform(40,420)))
def lids(im,o):
    if o>=.995:return im
    im=cv2.GaussianBlur(im,(0,0),.1+7*(1-o)) if o<.9 else im
    # upper lid covers more; both curved like an almond seen from inside
    a=1.35*o;up=-a*(1-.34*nx*nx)-.02;lo=.62*a*(1-.30*nx*nx)+.02;sf=.05+.05*o
    m=np.clip((ny-up)/sf,0,1)*np.clip((lo+.42*o-ny)/sf,0,1) if o>.001 else 0*ny
    m=(m*m*(3-2*m))[...,None]*min(1,o*8);col=np.array([14,10,26],np.float32)*(1+1.2*o);return im*m+col*(1-m)
def proc(i):
    t=i/FPS;f=i if t<46 else int(round((1.25+(t-46.3))*FPS)) if t>=46.3 else 27
    o=openness(t);im=frame(f);im=cv2.resize(im,(W,H),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    im+=.55*(im-cv2.GaussianBlur(im,(0,0),1.6))
    w=max(1-S(22.8,24.3,t) if t>=22.8 else 0, (1-S(16.6,16.95,t)) if t>=16.6 else 0)
    if w>.01:
        k=11*w;mx=xx+k*nzx*np.sin(t*5+1)+k*.4*nzy;my=yy+k*nzy+ (0 if t<20 else 60*w*(t-22.8)*0);
        if t>20:
            for dx,dy,r,v in dl:
                q=t-22.95;cy=dy+v*max(0,q)**1.6;r2=r*min(1,w*1.6);
                if r2<3 or cy>H-r-2:continue
                x0,x1,y0,y1=int(max(0,dx-r2)),int(min(W,dx+r2)),int(max(0,cy-r2)),int(min(H,cy+r2));X=xx[y0:y1,x0:x1]-dx;Y=yy[y0:y1,x0:x1]-cy;d=np.clip(1-(X*X+Y*Y)/(r2*r2),0,1);mx[y0:y1,x0:x1]-=X*d*3.2;my[y0:y1,x0:x1]-=Y*d*3.2
        im=cv2.remap(im,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    fl=max(math.exp(-((t-16.62)/.06)**2),math.exp(-((t-22.8)/.05)**2));im=im+(np.array([238,240,226],np.float32)-im)*fl*.8
    im=im*vig;x=np.clip(im/255,0,1);x=x+.10*(x*x*(3-2*x)-x)*2;im=x*255
    im=lids(im,o);im+=GR[(i*3)%7][...,None]*(.45+.55*(o>.05))
    return np.clip(im,0,255).astype(np.uint8)
if __name__=='__main__':
    if len(sys.argv)>2 and sys.argv[2]=='t':
        for t in sys.argv[3:]:cv2.imwrite(f'pt_{float(t):05.2f}.png',cv2.resize(proc(int(round(float(t)*FPS))),(360,640),interpolation=cv2.INTER_AREA))
    else:
        i0,i1,out=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
        p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','14','-preset','fast','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
        for i in range(i0,i1):p.stdin.write(proc(i).tobytes())
        p.stdin.close();p.wait()
