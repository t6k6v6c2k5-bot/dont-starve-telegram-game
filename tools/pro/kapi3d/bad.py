import cv2,os,numpy as np,glob,sys
d=sys.argv[1];th=float(sys.argv[2]);c=cv2.VideoCapture(d+'/out.mp4');FR={int(os.path.basename(p)[:5]) for p in glob.glob(d+'/fr/?????.png')};G=[]
while True:
    ok,f=c.read()
    if not ok:break
    G.append(cv2.GaussianBlur(cv2.resize(f,(360,640),interpolation=cv2.INTER_AREA),(0,0),1).astype(np.float32))
E=[]
for f in range(1,len(G)-1):
    if f in FR:continue
    a,b,m=G[f-1],G[f+1],G[f];r=np.abs(m-.5*(a+b)).mean(2)-.6*np.abs(a-b).mean(2);r=cv2.blur(np.clip(r,0,None),(25,25));r[470:530]=0;r[110:150]=0;E.append((float(r.max()),f))
v=np.array([e[0] for e in E]);print('counts',{t:int((v>t).sum()) for t in(6,8,10,12,15,20,30)},file=sys.stderr)
print(*[f for r,f in E if r>th])
