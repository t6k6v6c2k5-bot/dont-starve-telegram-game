# Вырезает спрайты с розового/маджента фона: альфа по расстоянию до цвета фона, затем компоненты связности.
import sys, numpy as np
from PIL import Image
from scipy import ndimage
def cut(src, prefix, min_area=20000):
    im=np.array(Image.open(src).convert('RGB')).astype(np.int32)
    h,w,_=im.shape
    # цвет фона — медиана по краям
    edge=np.concatenate([im[0],im[-1],im[:,0],im[:,-1]])
    bg=np.median(edge,axis=0)
    d=np.sqrt(((im-bg)**2).sum(-1))
    # мягкая альфа: <40 прозрачно, >90 непрозрачно
    a=np.clip((d-40)/50,0,1)
    fg=a>0.5
    fg=ndimage.binary_closing(fg,iterations=3); fg=ndimage.binary_fill_holes(fg)
    lab,n=ndimage.label(fg)
    out=[]
    for i,sl in enumerate(ndimage.find_objects(lab)):
        area=(lab[sl]==i+1).sum()
        if area<min_area: continue
        y0,y1=max(0,sl[0].start-6),min(h,sl[0].stop+6); x0,x1=max(0,sl[1].start-6),min(w,sl[1].stop+6)
        m=(ndimage.binary_dilation(lab==i+1,iterations=4))[y0:y1,x0:x1]
        alpha=(a[y0:y1,x0:x1]*m*255).astype(np.uint8)
        rgb=im[y0:y1,x0:x1].copy()
        # убрать розовый ореол: в полупрозрачных пикселях тянем цвет к тёмному контуру
        semi=(alpha>0)&(alpha<250)
        rgb[semi]=np.minimum(rgb[semi],60)
        rgba=np.dstack([rgb.astype(np.uint8),alpha])
        out.append((x0,y0,x1,y1)); Image.fromarray(rgba,'RGBA').save(f'sprites/{prefix}_{len(out)}.png')
    print(src,bg.astype(int),[(o) for o in out])
for s,p in [('art/vitok_poses.jpg','vp'),('art/mom.jpg','mom'),('art/props.jpg','pr')]: cut(s,p)
