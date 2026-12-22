import sys,os; from PIL import Image
S,O=sys.argv[1],sys.argv[2]
for f in sorted(os.listdir(S)):
    if not f.endswith('.png'): continue
    im=Image.open(f'{S}/{f}'); n=f[:-4]
    if n.startswith('board'): im=im.convert('RGB').resize((960,960),Image.LANCZOS); q=80
    elif n.startswith('hero'): im=im.convert('RGB'); q=82
    elif n=='icon': im.convert('RGB').resize((512,512),Image.LANCZOS).save(f'{O}/icon.png'); q=86
    else:
        # тень у краёв кадра плавно сходит на нет
        im=im.convert('RGBA'); w,h=im.size; px=im.load()
        for y in range(h):
            for x in range(w):
                r,g,b,a=px[x,y]
                if a<215:
                    e=min(x,w-1-x,y,h-1-y)/(w*.09); px[x,y]=(r,g,b,int(a*min(1,e)))
        im=im.resize((256,256),Image.LANCZOS); q=88
    im.save(f'{O}/{n}.webp',quality=q,method=6)
