"""Find tree crowns on satellite tiles (z18): green canopy in summer scenes, dense textured
branches in leafless scenes. Writes [[lon, lat, crown_radius_m], ...].
  python3 tools/sat_trees.py sat/18 trees.json [debug_tile]"""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

Z = 18; N = 2 ** Z; T = 256
SAT, OUT = sys.argv[1], sys.argv[2]
MPP = 156543.03392 * math.cos(math.radians(47.91)) / N

def trees_in(a):
    a = a.astype(np.float32)
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    L = R * 0.3 + G * 0.59 + B * 0.11
    exg = 2 * G - R - B
    mu = ndimage.uniform_filter(L, 7); sd = np.sqrt(np.maximum(ndimage.uniform_filter(L * L, 7) - mu * mu, 0))
    S = R + G + B + 1
    nexg = (2 * G - R - B) / S
    green = (nexg > 0.09) & (L < 120) & (sd > 9)       # leafy canopy: clearly green, darker and rougher than grass
    warm = (R - B) / S
    autumn = (warm > 0.14) & (R >= G) & (G > B) & (L < 110) & (L > 35) & (sd > 4.5)  # autumn canopy: yellow-brown, darker than dry lawns and paving
    autumn = ndimage.binary_closing(ndimage.binary_opening(autumn, iterations=1), iterations=1)
    al, an = ndimage.label(autumn)
    if an: autumn = np.isin(al, 1 + np.nonzero(ndimage.sum(autumn, al, range(1, an + 1)) * MPP * MPP > 30)[0])  # whole crowns, not red cars
    m = green | autumn
    m = ndimage.binary_opening(m, iterations=1)
    m = ndimage.binary_closing(m, iterations=2)
    lab, n = ndimage.label(m)
    if n == 0: return []
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.nonzero(sizes * MPP * MPP > 10)[0])
    dt = ndimage.distance_transform_edt(keep)
    mx = (dt == ndimage.maximum_filter(dt, size=int(5 / MPP))) & (dt * MPP > 1.3)
    ys, xs = np.nonzero(mx)
    return [(x, y, float(dt[y, x] * MPP)) for x, y in zip(xs, ys)]

def lonlat(px, py):
    lon = px / (N * T) * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * py / (N * T)))))
    return lon, lat

if len(sys.argv) > 3:
    f = sys.argv[3]; a = np.asarray(Image.open(os.path.join(SAT, f)).convert('RGB'))
    t = trees_in(a); im = Image.fromarray(a.copy()); from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for x, y, r in t: rr = r / MPP; d.ellipse([x - rr, y - rr, x + rr, y + rr], outline=(255, 0, 0))
    im.save('/tmp/claude-0/s/459813259929/scratchpad/sat/tdbg_' + f.replace('.jpg', '.png')); print(len(t)); sys.exit()

from multiprocessing import Pool
files = sorted(os.listdir(SAT))
def work(fs):
    out = []
    for f in fs:
        tx, ty = map(int, f[:-4].split('_'))
        try: a = np.asarray(Image.open(os.path.join(SAT, f)).convert('RGB'))
        except Exception: continue
        for x, y, r in trees_in(a):
            if 2 <= x < T - 2 and 2 <= y < T - 2:
                lon, lat = lonlat(tx * T + x, ty * T + y); out.append([round(lon, 6), round(lat, 6), round(r, 1)])
    return out
if __name__ == '__main__':
    chunks = [files[i:i + 300] for i in range(0, len(files), 300)]
    allt = []
    with Pool(4) as p:
        for n, r in enumerate(p.imap_unordered(work, chunks)):
            allt += r
            if n % 10 == 0: print(n, len(chunks), len(allt), flush=True)
    json.dump(allt, open(OUT, 'w')); print('DONE', len(allt))
