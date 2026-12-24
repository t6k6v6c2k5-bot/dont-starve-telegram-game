import subprocess,sys,re,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
S=sys.argv[1]; pos={}
for l in open(S+'/ma.log').readlines()+open(S+'/mb.log').readlines():
    if l.startswith('M '): a=l.split(); pos[int(a[1])]=(int(a[2]),int(a[3]))
def rd(p): r=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; return np.frombuffer(r,'u1').reshape(-1,1280,720,3).copy()
def wr(x,p): subprocess.run(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','12','-i','-','-c:v','libx264','-preset','slow','-crf','11','-pix_fmt','yuv420p',p],input=x.tobytes(),check=True)
for part in(3,4,6):
    p=f'parts/dovidka_{part}.mp4'; x=rd(p); f0=part*120; er=[]
    if part==3: x[51]=x[52]
    if part==6: x[28]=x[27]; x[29]=x[27]
    for f,(px,py) in pos.items():
        i=(f-f0)//2
        if not(0<=f-f0<120): continue
        m=np.asarray(Image.open(f'{S}/mp/{f:04d}.png').convert('RGB')).astype(float); h,w=m.shape[:2]; best=None
        for dy in range(-3,4):
            for dx in range(-3,4):
                o=x[i,py+dy:py+dy+h,px+dx:px+dx+w].astype(float); e=np.abs(o[:int(h*.35)]-m[:int(h*.35)]).mean()
                if best is None or e<best[0]: best=(e,dx,dy)
        e,dx,dy=best; er.append((f,round(e,2),dx,dy)); k=Image.new('L',(w,h),0); ImageDraw.Draw(k).rectangle((w*.12,h*.36,w*.86,h*.90),fill=255); k=np.asarray(k.filter(ImageFilter.GaussianBlur(7))).astype(float)[...,None]/255
        o=x[i,py+dy:py+dy+h,px+dx:px+dx+w]; x[i,py+dy:py+dy+h,px+dx:px+dx+w]=(o*(1-k)+m*k).clip(0,255).astype('u1')
    print(part,er[:3],'max',max([a[1] for a in er] or [0])); wr(x,p)
