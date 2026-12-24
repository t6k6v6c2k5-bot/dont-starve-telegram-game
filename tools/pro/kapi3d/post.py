import cv2,numpy as np,os,sys,subprocess,glob,math
FPS=24;W,H=1080,1920;d0=sys.argv[1];src=d0+'/fr';sys.path.insert(0,d0);cv2.setNumThreads(1)
from tl import D,CUT,BL,SQ
S=lambda a,b,t:(lambda u:u*u*(3-2*u))(min(1,max(0,(t-a)/(b-a))))
have=sorted(int(os.path.basename(p)[:5]) for p in glob.glob(src+'/?????.png'));HS=set(have)
def rd(f):return cv2.imread(f'{src}/{f:05d}.png')
GRADE=dict(n=1.2,k=1.8,y=1.6)[d0[0]]
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def frame(f):
    if f in HS:return rd(f)
    a,b=[(int(round(x*FPS)),int(round(y*FPS))) for x,y in CUT if int(round(x*FPS))<=f<int(round(y*FPS))][0]
    p=max([h for h in have if a<=h<f],default=None);q=min([h for h in have if f<h<b],default=None)
    if p is None or q is None:return rd(q if p is None else p)
    A,B=rd(p),rd(q);u=(f-p)/(q-p);g=lambda x:cv2.cvtColor(x,cv2.COLOR_BGR2GRAY);F=dis.calc(g(A),g(B),None);G=dis.calc(g(B),g(A),None);h,w=A.shape[:2];X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32))
    wa=cv2.remap(A,X-F[...,0]*u,Y-F[...,1]*u,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);wb=cv2.remap(B,X-G[...,0]*(1-u),Y-G[...,1]*(1-u),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    o=cv2.addWeighted(wa,1-u,wb,u,0);pp=f'{src}p/{f:05d}.png'
    if os.path.exists(pp):                                         # a really rendered talking head over the interpolated frame
        import json
        P=cv2.imread(pp);x0,y0,x1,y1=json.load(open(pp[:-4]+'.json'));k=w/P.shape[1];x0,y0,x1,y1=x0*k,y0*k,x1*k,y1*k;r=22.
        e=lambda c,l,h_,n:np.minimum(np.where(l<=1,9e9,c-l-7),np.where(h_>=n-1,9e9,h_-7-c))
        m=np.clip(np.minimum(e(X,x0,x1,w),e(Y,y0,y1,h))/r,0,1);m=(m*m*(3-2*m))[...,None];o=(o*(1-m)+P*m).round().astype(np.uint8)
    return o
def openness(t):
    if not getattr(__import__('tl'),'POV',True):return 1.
    o=S(0,.32,t)*.96+.04                                          # opens from the closing blink of the previous loop
    o=min(o,1-.97*S(D-.26,D-.04,t))
    for a,b in CUT[1:]:
        if d0=='y' and abs(a-46.4)<.01:continue
        o=min(o,1-S(a-.11,a-.01,t)*(1-S(a+.02,a+.16,t)))
    for c in BL:o=min(o,1-.96*S(c-.09,c,t)*(1-S(c+.03,c+.15,t)))
    for a,b,k in SQ:o=min(o,1-k*S(a,a+.55,t)*(1-S(b-.10,b+.08,t)))
    if d0=='y' and 44.3<t<48.2:o=min(o,1-.45*S(44.7,45.2,t)-.55*S(45.2,45.75,t)) if t<46.4 else .45*S(47.0,47.35,t)*(1-.8*S(47.4,47.5,t)*(1-S(47.55,47.7,t)))+.55*S(47.65,48.1,t)
    return max(0,o)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);nx=(xx-W/2)/(W/2);ny=(yy-H*.47)/(H/2);R2=nx*nx*.55+ny*ny
vig=(1-.15*np.clip(R2-.25,0,1)**1.1)[...,None]
rng=np.random.default_rng(1);GR=[cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),.8)*5.2 for _ in range(7)]
nzx=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),38);nzx/=nzx.std();nzy=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),30);nzy/=nzy.std()
def lids(im,o):
    if o>=.995:return im
    im=cv2.GaussianBlur(im,(0,0),.1+7*(1-o)) if o<.9 else im
    # upper lid covers more; both curved like an almond seen from inside
    a=1.35*o;up=-a*(1-.34*nx*nx)-.02;lo=.62*a*(1-.30*nx*nx)+.02;sf=.05+.05*o
    m=np.clip((ny-up)/sf,0,1)*np.clip((lo+.42*o-ny)/sf,0,1) if o>.001 else 0*ny
    m=(m*m*(3-2*m))[...,None]*min(1,o*8);col=np.array([14,10,26],np.float32)*(1+1.2*o);return im*m+col*(1-m)
def proc(i):
    t=i/FPS;f=min(i,int(round(D*FPS))-1)
    o=openness(t);im=frame(f);im=cv2.resize(im,(W,H),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    im+=.55*(im-cv2.GaussianBlur(im,(0,0),1.6))
    im=im*vig;x=np.clip(im/255,0,1)**dict(n=.84,k=.95,y=.90)[d0[0]];x=x+.10*(x*x*(3-2*x)-x)*GRADE;im=x*255
    im=lids(im,o);im+=GR[(i*3)%7][...,None]*(.45+.55*(o>.05))
    return np.clip(im,0,255).astype(np.uint8)
if __name__=='__main__':
    if len(sys.argv)>2 and sys.argv[2]=='t':
        for t in sys.argv[3:]:cv2.imwrite(f'{d0}/pt_{float(t):05.2f}.png',cv2.resize(proc(int(round(float(t)*FPS))),(360,640),interpolation=cv2.INTER_AREA))
    else:
        i0,i1,out=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
        p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','14','-preset','fast','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
        for i in range(i0,i1):p.stdin.write(proc(i).tobytes())
        p.stdin.close();p.wait()
