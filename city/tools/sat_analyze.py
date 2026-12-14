"""Measure real buildings and trees on satellite imagery (Esri World Imagery, z18 tiles in SAT_DIR):
  - building height from the length of its shadow (calibrated on buildings with building:levels in OSM)
  - roof colour (median inside the footprint)
  - tree crowns (green, textured blobs) -> tree positions and crown radius
  python3 tools/sat_analyze.py kr_raw.json sat/18 out.json [calib]
Imagery: Esri, Maxar, Earthstar Geographics. Used only to measure; not redistributed."""
import json, math, sys, os
from collections import OrderedDict
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

Z = 18; N = 2 ** Z; T = 256
raw_path, SAT, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
MODE = sys.argv[4] if len(sys.argv) > 4 else 'all'

def gpx(lon, lat):
    return ((lon + 180) / 360 * N * T, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N * T)

cache = OrderedDict()
def tile(tx, ty):
    k = (tx, ty)
    if k in cache:
        cache.move_to_end(k); return cache[k]
    p = os.path.join(SAT, f'{tx}_{ty}.jpg')
    a = np.asarray(Image.open(p).convert('RGB')) if os.path.exists(p) else None
    cache[k] = a
    if len(cache) > 3000: cache.popitem(last=False)
    return a

def crop(x0, y0, x1, y1):
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    out = np.zeros((y1 - y0, x1 - x0, 3), np.uint8); ok = np.zeros((y1 - y0, x1 - x0), bool)
    for ty in range(y0 // T, (y1 - 1) // T + 1):
        for tx in range(x0 // T, (x1 - 1) // T + 1):
            a = tile(tx, ty)
            if a is None: continue
            ax0, ay0 = max(x0, tx * T), max(y0, ty * T); ax1, ay1 = min(x1, (tx + 1) * T), min(y1, (ty + 1) * T)
            out[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0] = a[ay0 - ty * T:ay1 - ty * T, ax0 - tx * T:ax1 - tx * T]
            ok[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0] = True
    return out, ok

raw = json.load(open(raw_path, encoding='utf-8'))
LAT0 = 47.91
MPP = 156543.03392 * math.cos(math.radians(LAT0)) / N  # metres per pixel at z18 (~0.40)

SKIP = ('house', 'garage', 'garages', 'shed', 'detached', 'roof', 'greenhouse', 'carport')
blds = []
for bi, b in enumerate(raw['buildings']):
    t = b['tags']
    if t.get('building') in SKIP: continue
    ring = b['rings'][0]['outer']
    pts = [gpx(*p) for p in ring]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    area = 0.5 * abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) * MPP * MPP
    if area < 180: continue
    lv = t.get('building:levels')
    try: lv = int(float(lv)) if lv else None
    except ValueError: lv = None
    blds.append((bi, pts, (min(xs), min(ys), max(xs), max(ys)), area, lv))
blds.sort(key=lambda b: (int(b[2][1] // 2048), b[2][0]))
print('buildings', len(blds), 'm/px', round(MPP, 3), flush=True)

def lum(a): return a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11

def measure(b, dirs, margin_m=70):
    bi, pts, (x0, y0, x1, y1), area, lv = b
    m = margin_m / MPP
    X0, Y0, X1, Y1 = x0 - m, y0 - m, x1 + m, y1 + m
    img, ok = crop(X0, Y0, X1, Y1)
    if ok.mean() < 0.9: return None
    H, W = ok.shape
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).polygon([(p[0] - X0, p[1] - Y0) for p in pts], fill=1)
    mask = np.asarray(mask, bool)
    if mask.sum() < 50: return None
    Y = lum(img.astype(np.float32))
    ring = ndimage.binary_dilation(mask, iterations=int(40 / MPP)) & ~ndimage.binary_dilation(mask, iterations=3)
    ref = np.median(Y[ring]) if ring.any() else 120
    dark = Y < min(ref * 0.55, 70)
    dark = ndimage.binary_closing(dark, iterations=1)
    inner = ndimage.binary_erosion(mask, iterations=2)
    roof = np.median(img[inner].reshape(-1, 3), axis=0) if inner.sum() > 20 else np.median(img[mask].reshape(-1, 3), axis=0)
    edge = mask & ~ndimage.binary_erosion(mask)
    ey, ex = np.nonzero(edge)
    sel = np.arange(len(ey))
    if len(sel) > 400: sel = sel[:: len(sel) // 400]
    res = {}
    for name, (dx, dy) in dirs.items():
        lens = []
        for k in sel:
            x, y = ex[k] + 0.5, ey[k] + 0.5
            # only boundary points whose next step leaves the building in this direction
            nx, ny = int(x + dx * 2), int(y + dy * 2)
            if not (0 <= nx < W and 0 <= ny < H) or mask[ny, nx]: continue
            L, gap, started = 0, 0, False
            for st in range(2, int(m) - 2):
                px, py = int(x + dx * st), int(y + dy * st)
                if not (0 <= px < W and 0 <= py < H): break
                if mask[py, px]: break
                if dark[py, px]:
                    L = st; gap = 0; started = True
                else:
                    gap += 1
                    if (not started and st > 6) or gap > 3: break
            lens.append(L)
        if len(lens) >= 8:
            lens = np.sort(lens)
            res[name] = float(np.median(lens[len(lens) // 2:])) * MPP
    return res, [int(v) for v in roof]

def calib():
    cal = [b for b in blds if b[4] and b[4] >= 2]
    print('calibration buildings', len(cal))
    dirs = {a: (math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(180, 360, 6)}
    rows = []
    for b in cal[:900]:
        r = measure(b, dirs)
        if r: rows.append((b[4], r[0]))
    for a in dirs:
        xs = np.array([rw[1].get(a, np.nan) for rw in rows]); ys = np.array([rw[0] for rw in rows], float)
        okm = ~np.isnan(xs) & (xs > 0)
        if okm.sum() < 30: continue
        c = np.corrcoef(xs[okm], ys[okm])[0, 1]
        k = np.median(ys[okm] / xs[okm])
        print('angle', a, 'n', okm.sum(), 'corr', round(c, 3), 'levels per shadow metre', round(k, 4))

if MODE == 'calib':
    calib(); sys.exit()

DIRS = {a: (math.cos(math.radians(a)), math.sin(math.radians(a))) for a in (246, 252, 258, 264, 270)}
def shadow_len(r):
    v = [r[a] for a in DIRS if a in r]
    return float(np.max(v)) if v else None

if MODE == 'eval':
    from collections import Counter, defaultdict
    cal = [b for b in blds if b[4] and b[4] in (5, 9, 14, 16, 12, 4, 2, 3, 1, 10)]
    rows = []
    for b in cal:
        r = measure(b, DIRS)
        if r and shadow_len(r[0]) is not None: rows.append((b[4], shadow_len(r[0]), b[3]))
    byl = defaultdict(list)
    for lv, L, a in rows: byl[lv].append(L)
    for lv in sorted(byl): v = np.array(byl[lv]); print(lv, len(v), 'shadow m p25/50/75', np.percentile(v, [25, 50, 75]).round(1))
    sys.exit()

if MODE == 'debug':
    cal = [b for b in blds if b[4] == 9]
    k = 0
    for b in cal[200:]:
        r = measure(b, DIRS)
        if not r or (shadow_len(r[0]) or 0) > 0: continue
        bi, pts, (x0, y0, x1, y1), area, lv = b
        m = 70 / MPP
        img, ok = crop(x0 - m, y0 - m, x1 + m, y1 + m)
        im = Image.fromarray(img); d = ImageDraw.Draw(im)
        d.polygon([(p[0] - x0 + m, p[1] - y0 + m) for p in pts], outline=(255, 0, 0))
        im.save(f'/tmp/claude-0/s/459813259929/scratchpad/sat/dbg{k}.png'); k += 1
        if k >= 3: break
    sys.exit()

# ---------------------------------------------------------------- full measurement
ANGLES = list(range(200, 311, 10))
def measure_end(b, margin_m=110):
    """distance from the footprint to the far end of the shadow, per direction; roof colour"""
    bi, pts, (x0, y0, x1, y1), area, lv = b
    m = margin_m / MPP
    X0, Y0 = x0 - m, y0 - m
    img, ok = crop(X0, Y0, x1 + m, y1 + m)
    if ok.mean() < 0.85: return None
    H, W = ok.shape
    mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon([(p[0] - X0, p[1] - Y0) for p in pts], fill=1)
    mask = np.asarray(mask, bool)
    if mask.sum() < 50: return None
    Y = lum(img.astype(np.float32))
    ring = ndimage.binary_dilation(mask, iterations=int(30 / MPP)) & ~mask
    ref = float(np.percentile(Y[ring], 60)) if ring.any() else 120
    dark = Y < min(ref * 0.5, 75)
    inner = ndimage.binary_erosion(mask, iterations=2)
    sel_px = img[inner] if inner.sum() > 20 else img[mask]
    roof = np.median(sel_px.reshape(-1, 3), axis=0)
    edge = mask & ~ndimage.binary_erosion(mask)
    ey, ex = np.nonzero(edge)
    idx = np.arange(len(ey))
    if len(idx) > 300: idx = idx[:: len(idx) // 300]
    out = {}
    maxst = int(m) - 2; first_lim = int(45 / MPP)
    for a in ANGLES:
        dx, dy = math.cos(math.radians(a)), math.sin(math.radians(a))
        ends = []
        for k in idx:
            x, y = ex[k] + 0.5, ey[k] + 0.5
            nx, ny = int(x + dx * 2), int(y + dy * 2)
            if not (0 <= nx < W and 0 <= ny < H) or mask[ny, nx]: continue
            st, end, gap, seen = 2, 0, 0, False
            while st < maxst:
                px, py = int(x + dx * st), int(y + dy * st)
                if not (0 <= px < W and 0 <= py < H) or mask[py, px]: break
                if dark[py, px]: seen = True; end = st; gap = 0
                elif seen:
                    gap += 1
                    if gap > 6: break
                elif st > first_lim: break
                st += 1
            ends.append(end)
        if len(ends) >= 6:
            e = np.sort(ends); out[a] = round(float(np.median(e[len(e) // 2:])) * MPP, 1)
    return out, [int(v) for v in roof]

def work(chunk):
    res = {}
    for b in chunk:
        try:
            r = measure_end(b)
        except Exception:
            r = None
        if r: res[b[0]] = r
    return res

if MODE == 'measure':
    from multiprocessing import Pool
    chunks = [blds[i:i + 200] for i in range(0, len(blds), 200)]
    allr = {}
    with Pool(4) as pool:
        for n, r in enumerate(pool.imap_unordered(work, chunks)):
            allr.update(r)
            if n % 10 == 0: print(n, len(chunks), len(allr), flush=True)
    json.dump({str(k): v for k, v in allr.items()}, open(out_path, 'w'))
    print('DONE', len(allr))
    sys.exit()

if MODE == 'fit':  # out_path = meas.json (input); writes sat_bld.json next to it
    meas = {int(k): v for k, v in json.load(open(out_path)).items()}
    cell = 2500 / MPP
    from collections import defaultdict
    cells = defaultdict(list)
    info = {}
    for b in blds:
        bi, pts, bb, area, lv = b
        if bi not in meas: continue
        cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
        key = (int(cx // cell), int(cy // cell))
        cells[key].append(bi); info[bi] = (lv, key)
    def stats(ids):
        best = None
        for a in ANGLES:
            xs, ys = [], []
            for bi in ids:
                lv = info[bi][0]; e = meas[bi][0].get(str(a), meas[bi][0].get(a))
                if lv and 2 <= lv <= 16 and e is not None and e > 2: xs.append(e); ys.append(lv)
            if len(xs) < 12: continue
            c = np.corrcoef(xs, ys)[0, 1]
            if best is None or c > best[1]: best = (a, c, float(np.median(np.array(ys) / np.array(xs))), len(xs))
        return best
    glob = stats(list(info))
    print('global', glob)
    out = {}
    for key, ids in cells.items():
        st = stats(ids)
        if st is None or st[1] < 0.5: st = glob
        a, c, k, n = st
        for bi in ids:
            e = meas[bi][0].get(str(a), meas[bi][0].get(a))
            roof = meas[bi][1]
            out[bi] = [round(k * e, 1) if e is not None else None, (roof[0] << 16) | (roof[1] << 8) | roof[2], round(c, 2)]
    # how well does it do on the tagged ones?
    from collections import Counter
    conf = Counter()
    def cls(v): return 0 if v is None else 1 if v < 3.5 else 5 if v < 7 else 9 if v < 11 else 16
    for bi, (lv, key) in info.items():
        if lv and lv >= 3 and bi in out: conf[(cls(lv), cls(out[bi][0]))] += 1
    print(sorted(conf.items()))
    json.dump(out, open(os.path.join(os.path.dirname(out_path), 'sat_bld.json'), 'w'))
    print('written', len(out))
    sys.exit()
