#!/usr/bin/env python3
"""Classify roofs from z18 satellite tiles: is the roof coloured (tin, tiles, red slate) and does it
show a ridge (two halves along the long axis lit differently)?  Writes {raw building index: [sat, ridge]}
for buildings over 150 m², to be read by kr_build.py (SAT_DATA/sat_roof.json).

usage: sat_roof.py kr_raw.json SAT_DATA_DIR
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, os.path.dirname(__file__))
import kr_build as K  # projection and polygon helpers

Z = 18
N = 2 ** Z


def gpx(x, y):
    lon, lat = x / K.KX + K.LON0, K.LAT0 - y / K.KY
    return ((lon + 180) / 360 * N * 256, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N * 256)


def main():
    raw = json.load(open(sys.argv[1]))
    sat_dir = sys.argv[2]
    tdir = os.path.join(sat_dir, str(Z))
    cache = {}

    def tile(tx, ty):
        k = (tx, ty)
        if k not in cache:
            if len(cache) > 600:
                cache.clear()
            p = f"{tdir}/{tx}_{ty}.jpg"
            cache[k] = np.asarray(Image.open(p).convert("RGB")) if os.path.exists(p) else None
        return cache[k]

    out = {}
    for ri, b in enumerate(raw["buildings"]):
        g = K.to_poly(b["rings"])
        if g is None or g.area < 150 or g.area > 20000:
            continue
        p = max(K.polys_of(g), key=lambda q: q.area)
        pts = [gpx(x, y) for x, y in p.exterior.coords]
        xs = [q[0] for q in pts]; ys = [q[1] for q in pts]
        if max(xs) - min(xs) > 300 or max(ys) - min(ys) > 300:
            continue
        tx0, ty0, tx1, ty1 = int(min(xs) // 256), int(min(ys) // 256), int(max(xs) // 256), int(max(ys) // 256)
        W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
        im = np.zeros((H, W, 3), np.uint8)
        ok = True
        for tx in range(tx0, tx1 + 1):
            for ty in range(ty0, ty1 + 1):
                a = tile(tx, ty)
                if a is None:
                    ok = False
                    break
                im[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a
            if not ok:
                break
        if not ok:
            continue
        m = Image.new("L", (W, H))
        ImageDraw.Draw(m).polygon([(x - tx0 * 256, y - ty0 * 256) for x, y in pts], fill=1)
        m = ndimage.binary_erosion(np.asarray(m, bool), iterations=2)
        if m.sum() < 30:
            continue
        px = im[m].astype(float)
        c = np.median(px, axis=0)
        sat = int(c.max() - c.min())
        yy, xx = np.nonzero(m)
        X = np.c_[xx, yy].astype(float)
        X -= X.mean(0)
        _, _, vt = np.linalg.svd(X, full_matrices=False)
        side = X @ vt[1]
        L = px.mean(1)
        a1 = L[side > 1].mean() if (side > 1).sum() > 10 else 0
        a2 = L[side < -1].mean() if (side < -1).sum() > 10 else 0
        out[ri] = [sat, round(abs(a1 - a2), 1)]
    json.dump(out, open(os.path.join(sat_dir, "sat_roof.json"), "w"), separators=(",", ":"))
    print("roofs classified", len(out))


if __name__ == "__main__":
    main()
