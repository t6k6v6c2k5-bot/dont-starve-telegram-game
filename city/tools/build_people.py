"""The street people: Sculta person models -> one sprite atlas the game tints per person.

  python3 tools/build_people.py              -> every tools/models/person_*.sculta
  python3 tools/build_people.py man_puffer   -> re-render that one (the others come from the cache)
  python3 tools/build_people.py --tex        -> only rebuild the cloth texture tiles
  python3 tools/build_people.py --acts       -> the act sheet (sit, wave, talk, phone, smoke, shovel, feed)

Each model file starts with '# person: <tags>' (adult/old/kid/teen/worker, man/woman); tools/models/person_rig.inc
(legs, arms, the face, the walk) is put in front of it with _f = walk phase and _w = 1 walking / 0 standing.
Per model: 4 directions (down, left, right, up = facing -y, -x, +x, +y) x (1 standing + WALK walking frames),
rendered by render3d.raster in the map's oblique camera at PPM px per model metre. The game draws them DISP times
life-size (the old sprites' people were that big next to the houses).

Cloth textures: assets/gen/people_tex/src/<name>.jpg (generated with Workers AI lucid-origin, 512 px) are made
tileable, scaled to their real size in metres and quantised (TEX below). A material '<region>_<texture>' samples its
texture in model space (render3d.raster tex=); detail maps multiply the colour, colour maps (plaid, shawl) replace it.

Output (served with the app, like assets/resident.webp):
  public/assets/people.webp       colour atlas: one block of 4 rows x (1+WALK) cells per model
  public/assets/people_mask.png   the region of every pixel (id * 16): coat, hat, legs... recoloured per person
  public/assets/people.json       cell size, scale, the models with their tags and the reference brightness per region
"""
import json, os, re, sys, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render3d as R3

ROOT = R3.ROOT
MODELS = R3.MODELS
TEXSRC = os.path.join(ROOT, 'assets', 'gen', 'people_tex', 'src')
TEXOUT = os.path.join(ROOT, 'assets', 'gen', 'people_tex')
CACHE = os.path.join(ROOT, 'assets', 'gen', 'people_cache')
PUB = os.path.join(ROOT, 'public', 'assets')
PPM = 36          # px per model metre (max zoom on a phone draws a person ~3x this: keep it crisp)
DISP = 1.5        # drawn 1.5x life-size, like the old sheet
WALK = 8           # walk frames: passing, (half), contact, (half), passing... one stride of each leg
YK = 0.4          # a flatter camera than the map's for people: faces, not the tops of hats
BOX = (0.62, 2.0, 0.45)  # cell: half-width, above / below the anchor, metres (model)
DIRS = [('down', 0.0), ('left', -np.pi / 2), ('right', np.pi / 2), ('up', np.pi)]
REGIONS = {'fix': 0, 'coat': 1, 'hat': 2, 'legs': 3, 'acc': 4, 'hair': 5, 'skin': 6, 'hue': 7, 'coat2': 8}
# texture: (metres the source picture covers, colour map?, contrast, quantisation levels)
TEX = {
    'puffer': (0.75, False, 1.0, 5), 'knit': (0.32, False, 1.1, 4), 'fur': (0.45, False, 1.3, 4),
    'leather': (0.7, False, 2.2, 4), 'denim': (0.28, False, 1.6, 4), 'plaid': (0.42, True, 1, 7),
    'shawl': (0.55, True, 1, 8), 'tweed': (0.3, False, 1.4, 4), 'jersey': (0.35, False, 2.0, 3),
    'hivis': (0.25, False, 0.9, 3), 'ripstop': (0.3, False, 2.5, 3), 'corduroy': (0.28, False, 1.5, 3),
}


# colours a person may get, per region; a model takes the set of its first tag found here (else 'default').
# skin: brightness factors; hue: degrees to turn a printed pattern (headscarf, plaid) by; the rest: target colours
PAL = {
    'default': {
        'coat': ['#23272f', '#2f343e', '#3b4250', '#4a2c33', '#2e3b31', '#57432f', '#1f3450', '#6a2b2b', '#5b5f66', '#7b6248',
                 '#1d4f58', '#8e3a36', '#a8822e', '#3f355c', '#80848a', '#b9b1a3', '#2a5e46', '#9a4a1f'],
        'coat2': ['#d9d1c2', '#8c7b66', '#4b4038', '#c6c6c6', '#6e5a48'],
        'hat': ['#b8463d', '#2c3340', '#e6dfcc', '#3a6ea5', '#d9a441', '#6b4a33', '#4f7a4c', '#c0c4ca', '#1c1c1f', '#8a2c4a', '#5b3f6e'],
        'legs': ['#262a32', '#33476a', '#465878', '#1b1d22', '#4f4b45', '#38332e', '#5d6470'],
        'acc': ['#5a3a28', '#1d1f24', '#7a2f2f', '#2f4f6b', '#8a7a5a', '#3d5a3a', '#6b6f76'],
        'hair': ['#241a14', '#3f2c1f', '#5e4029', '#8a6a44', '#b89c6c', '#17171a', '#6e5b4c'],
        'skin': [1.0, 0.97, 0.93, 1.03, 0.88],
        'hue': [0, 0, 35, 110, 200, 250, 320],
    },
    'woman': {
        'coat': ['#1f2430', '#2c2f38', '#6e2b3e', '#8a4a5c', '#c79aa2', '#e3dbcf', '#3d5f7a', '#5e3a66', '#3a4a3a', '#7d5a45',
                 '#a33a3a', '#2b4a6a', '#b8a58a', '#d17f5e', '#4a4f57', '#1a3b36'],
        'hair': ['#2a1d16', '#4a3122', '#7a5434', '#a6825a', '#d1b886', '#1a1718', '#7a2e22', '#5a4636'],
    },
    'kid': {
        'coat': ['#d6453a', '#2f7fc1', '#e0b13a', '#3b9b5a', '#e07aa5', '#7a4fc1', '#f08a2a', '#2fb0b0', '#c23a6a', '#4a6ad6'],
        'hat': ['#f2f2ee', '#e0453a', '#3a6ad6', '#f2c230', '#e07aa5', '#3b9b5a', '#7a4fc1'],
        'acc': ['#e0453a', '#3a6ad6', '#f2c230', '#2c2c30', '#3b9b5a'],
        'skin': [1.0, 0.97, 1.03, 0.92],
    },
    'old': {
        'coat': ['#3e3a36', '#5a4a3c', '#2e3440', '#4f4a52', '#6b5a48', '#3a4438', '#6e3b3b', '#2a2a2e', '#7a6a58', '#4a3f5a'],
        'hair': ['#bdbab4', '#d8d6d0', '#8f8c88', '#a8a49c'],
        'legs': ['#2a2a2e', '#3a3530', '#4a4540', '#33363d'],
        'hat': ['#3a3a3e', '#5a4636', '#2e3440', '#6e5a4a', '#8a8a8a', '#4a3a3a'],
        'skin': [1.0, 0.96, 0.92],
    },
    'worker': {
        'coat': ['#262c36', '#2f3540', '#3a4250', '#30363a', '#3d3a34'],
        'legs': ['#1f2530', '#2a3140', '#33302c'],
        'hat': ['#f2f2ee', '#f2c230', '#f2f2ee', '#3a6ad6', '#e8772e'],
    },
}


def pal_for(tags):
    out = dict(PAL['default'])
    for t in tags:
        if t in PAL: out.update(PAL[t]); break
    if 'woman' in tags and 'woman' != next((t for t in tags if t in PAL), None):
        out.setdefault('coat', PAL['default']['coat'])
    return out


def hexrgb(h): return np.array([int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)], np.float64)


def tint(rgba, mask, ref, pal, seed, coat=None):
    """the same recolouring the game does (public/kr/life.js tintBlock)"""
    rng = np.random.default_rng(seed)
    out = rgba.astype(np.float64).copy(); L = out[..., :3] @ np.array([0.3, 0.59, 0.11])
    for rk, rv in REGIONS.items():
        sel = (mask == rv) & (out[..., 3] > 0)
        if not rv or not sel.any() or rk not in pal: continue
        choice = pal[rk][rng.integers(len(pal[rk]))]
        if rk == 'coat' and coat: choice = coat
        if rk == 'skin': out[sel, :3] *= choice
        elif rk == 'hue':
            a = np.radians(choice); c, s = np.cos(a), np.sin(a)
            M = np.array([[0.299 + 0.701 * c + 0.168 * s, 0.587 - 0.587 * c + 0.330 * s, 0.114 - 0.114 * c - 0.497 * s],
                          [0.299 - 0.299 * c - 0.328 * s, 0.587 + 0.413 * c + 0.035 * s, 0.114 - 0.114 * c + 0.292 * s],
                          [0.299 - 0.3 * c + 1.25 * s, 0.587 - 0.588 * c - 1.05 * s, 0.114 + 0.886 * c - 0.203 * s]])
            out[sel, :3] = out[sel, :3] @ M.T
        else:
            out[sel, :3] = hexrgb(choice)[None] * (L[sel] / ref.get(rk, 160))[:, None]
    return np.clip(out, 0, 255).astype(np.uint8)


def sheet(path, variants=6):
    """contact sheet: per model, the 4 directions standing and walking, then more tints of the same person"""
    meta = json.load(open(os.path.join(PUB, 'people.json')))
    A = np.asarray(Image.open(os.path.join(PUB, 'people.webp')).convert('RGBA'))
    Mk = np.asarray(Image.open(os.path.join(PUB, 'people_mask.png'))) // 16
    cw, ch, nf = meta['cw'], meta['ch'], 1 + meta['walk']
    picks = [(d, f) for d in range(4) for f in (0, 1, 3)]
    W = cw * (len(picks) + variants + 1); H = ch * len(meta['models'])
    cs = Image.new('RGBA', (W, H), (226, 233, 240, 255))
    for i, m in enumerate(meta['models']):
        blk = A[m['y']:m['y'] + ch * 4, m['x']:m['x'] + cw * nf]; mb = Mk[m['y']:m['y'] + ch * 4, m['x']:m['x'] + cw * nf]
        pal = pal_for(m['tags'])
        t0 = tint(blk, mb, m['ref'], pal, i * 7 + 1)
        for j, (d, f) in enumerate(picks):
            cs.alpha_composite(Image.fromarray(t0[d * ch:(d + 1) * ch, f * cw:(f + 1) * cw]), (j * cw, i * ch))
        for v in range(variants):
            tv = tint(blk, mb, m['ref'], pal, i * 7 + 2 + v * 31)
            cs.alpha_composite(Image.fromarray(tv[:ch, :cw]), ((len(picks) + 1 + v) * cw, i * ch))
    cs = cs.resize((W * 3, H * 3), Image.NEAREST)
    cs.save(path); print('sheet', path)


def seamless(a):
    """blend with a half-shifted copy so the tile wraps without a seam"""
    n = a.shape[0]
    t = np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n / 2)
    w = np.clip(np.minimum.outer(t, t) * 1.6, 0, 1)[..., None]
    b = np.roll(np.roll(a, n // 2, 0), n // 2, 1)
    return a * w + b * (1 - w)


def textures():
    out = {}
    os.makedirs(TEXOUT, exist_ok=True)
    tp = PPM * R3.SS
    for name, (metres, iscol, amp, lv) in TEX.items():
        f = os.path.join(TEXSRC, name + '.jpg')
        if not os.path.exists(f): continue
        n = max(4, int(round(metres * tp)))
        im = np.asarray(Image.open(f).convert('RGB').resize((n, n), Image.LANCZOS)).astype(np.float64) / 255
        im = seamless(im)
        if iscol:  # a few flat colours, pixel-art style
            q = Image.fromarray((im * 255).astype(np.uint8)).quantize(lv, method=Image.Quantize.MEDIANCUT).convert('RGB')
            arr = np.asarray(q).astype(np.float64) / 255
            Image.fromarray((arr * 255).astype(np.uint8)).save(os.path.join(TEXOUT, name + '.png'))
        else:  # a brightness multiplier around 1, in a few steps
            L = im @ np.array([0.3, 0.59, 0.11]); L = L / L.mean()
            L = np.clip(1 + (L - 1) * amp, 0.6, 1.35)
            L = np.round((L - 0.6) / 0.75 * (lv - 1)) / (lv - 1) * 0.75 + 0.6
            L = L / L.mean() * 1.0
            arr = np.repeat(L[..., None], 3, 2)
            Image.fromarray((np.clip(L / 1.6, 0, 1) * 255).astype(np.uint8)).save(os.path.join(TEXOUT, name + '.png'))
        out[name] = (arr, tp, iscol)
    print('textures', ', '.join(f'{k} {v[0].shape[0]}px' for k, v in out.items()))
    return out


def sculta(text, td, tag):
    sf = os.path.join(td, tag + '.sculta'); open(sf, 'w').write(text)
    glb = os.path.join(td, tag + '.glb')
    r = subprocess.run([R3.SCULTA, 'eval', '--strict', '--scene', '--out', glb, sf], capture_output=True, text=True)
    if r.returncode: raise SystemExit(f'sculta failed on {tag}:\n{r.stdout[-1500:]}\n{r.stderr[-800:]}')
    return R3.glb_meshes(glb)


def pixelate(im, rid):
    """hard alpha, and a dark contour on the outer pixels like the rest of the sprites"""
    a = np.asarray(im).astype(np.float64) / 255
    rgb, al = a[..., :3], a[..., 3]
    m = al > 0.45
    m = ndimage.binary_opening(m, structure=np.ones((1, 1)))
    rim = m & ~ndimage.binary_erosion(m, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
    rgb = rgb.copy()
    rgb[rim] = rgb[rim] * 0.42 + np.array([0.05, 0.05, 0.1]) * 0.58
    out = np.dstack([rgb, m]).clip(0, 1)
    rid = np.where(m, rid, 0)
    rid = np.where(rim & (rid != 6) & (rid != 5), rid, rid)  # keep the region on the contour too (it is tinted darker)
    return Image.fromarray((out * 255).astype(np.uint8), 'RGBA'), rid.astype(np.uint8)


LOWER = {'legs', 'stick'}  # parts that keep their own place while the upper body sways (the rest goes through _up)


def upper_body(text):
    """after the model: every top-level part but the legs turns / leans / shifts with the hips (rig _up)"""
    names = []
    for ln in text.splitlines():
        m = re.match(r'([a-z][a-z0-9_]*)\s*=', ln)
        if m and m.group(1) not in LOWER and m.group(1) not in names: names.append(m.group(1))
    return '\n' + ''.join(f'{n} = _up({n}, _hz)\n' for n in names)


def grounded(ms):
    """a walk frame stands on its lowest point (the planted foot): the body drops as the legs spread, rises in between"""
    z0 = min(float(t[..., 2].min()) for t, _ in ms)
    return [(t - np.array([0, 0, z0]), c) for t, c in ms]


def render_model(name, tex):
    src = os.path.join(MODELS, 'person_' + name + '.sculta')
    text = open(src).read()
    tags = text.splitlines()[0].split(':', 1)[1].split()
    rig = open(os.path.join(MODELS, 'person_rig.inc')).read()
    frames = [(0.0, 0)] + [(k / WALK, 1) for k in range(WALK)]
    post = upper_body(text)
    cells = {}
    with tempfile.TemporaryDirectory() as td:
        for fi, (f, w) in enumerate(frames):
            # two takes of each walk frame: for the side views, and the front / back ones (_fv, see person_rig.inc)
            mv = [sculta(f'_f = {f}\n_w = {w}\n_fv = {fv}\n' + pose_head() + rig + '\n' + text + post, td, f'{name}_{fi}_{fv}')
                  for fv in ((0, 1) if w else (0,))]
            if w: mv = [grounded(m) for m in mv]
            for di, (dn, ang) in enumerate(DIRS):
                ms = mv[-1] if dn in ('down', 'up') else mv[0]
                im, _, _, rid = R3.raster(ms, heading=ang if ang else None, snow=False, ppm=PPM, box=BOX, tex=tex,
                                          regions=REGIONS, edge_dz=0.1, yk=YK)
                cells[(di, fi)] = pixelate(im, rid)
    cw, ch = cells[(0, 0)][0].size
    col = Image.new('RGBA', (cw * len(frames), ch * 4)); msk = np.zeros((ch * 4, cw * len(frames)), np.uint8)
    for (di, fi), (im, rid) in cells.items():
        col.paste(im, (fi * cw, di * ch)); msk[di * ch:(di + 1) * ch, fi * cw:(fi + 1) * cw] = rid
    os.makedirs(CACHE, exist_ok=True)
    col.save(os.path.join(CACHE, name + '.png')); Image.fromarray(msk).save(os.path.join(CACHE, name + '_m.png'))
    # how tall it stands (the standing, facing-down frame), for the label / hit box
    a = np.asarray(cells[(0, 0)][0])[..., 3] > 0
    top = np.argmax(a.any(1))
    json.dump({'tags': tags, 'top': int(top)}, open(os.path.join(CACHE, name + '.json'), 'w'))
    print('ok', name, tags, (cw, ch))


def pack():
    names = sorted(f[:-5] for f in os.listdir(CACHE) if f.endswith('.json'))
    names = [n for n in names if os.path.exists(os.path.join(MODELS, 'person_' + n + '.sculta'))]
    blocks = [(n, Image.open(os.path.join(CACHE, n + '.png')), np.asarray(Image.open(os.path.join(CACHE, n + '_m.png'))),
               json.load(open(os.path.join(CACHE, n + '.json')))) for n in names]
    bw, bh = blocks[0][1].size
    per = max(1, int(np.ceil(np.sqrt(len(blocks) * bh / bw))))
    rows = (len(blocks) + per - 1) // per
    atlas = Image.new('RGBA', (bw * per, bh * rows)); mask = np.zeros((bh * rows, bw * per), np.uint8)
    meta = {'cw': bw // (1 + WALK), 'ch': bh // 4, 'ppm': PPM, 'disp': DISP, 'walk': WALK, 'ay': round(BOX[1] * PPM),
            'rows': [d for d, _ in DIRS], 'regions': REGIONS, 'pal': PAL, 'models': []}
    for i, (n, im, m, info) in enumerate(blocks):
        x, y = (i % per) * bw, (i // per) * bh
        atlas.paste(im, (x, y)); mask[y:y + bh, x:x + bw] = m
        # reference brightness of each tintable region (the median of its pixels): the tint maps it to the target colour
        a = np.asarray(im).astype(np.float64)
        L = a[..., :3] @ np.array([0.3, 0.59, 0.11])
        ref = {}
        for rk, rv in REGIONS.items():
            sel = (m == rv) & (a[..., 3] > 0)
            if rv and sel.sum() > 20: ref[rk] = round(float(np.median(L[sel])), 1)
        meta['models'].append({'name': n, 'x': x, 'y': y, 'tags': info['tags'], 'top': info['top'], 'ref': ref})
    atlas.save(os.path.join(PUB, 'people.webp'), lossless=True, quality=100, method=6)
    Image.fromarray(mask * 16).save(os.path.join(PUB, 'people_mask.png'), optimize=True)
    json.dump(meta, open(os.path.join(PUB, 'people.json'), 'w'), separators=(',', ':'))
    print('atlas', atlas.size, len(blocks), 'models', os.path.getsize(os.path.join(PUB, 'people.webp')) // 1024, 'KB +',
          os.path.getsize(os.path.join(PUB, 'people_mask.png')) // 1024, 'KB mask')


# ---------------------------------------------------------------- the act sheet: people doing something other than walking
# Per model 2 rows (facing down, facing right; the game mirrors right for left) x the frames of every act below, standing
# still (_w = 0). A frame: sit, then per arm (swing a: - = forward, outward spread o, elbow bend e) or None (the model's
# own hanging arm), and what the right hand holds. Output next to the walk sheet: people_act.webp / _mask.png / .json.
ACT_DIRS = [('down', 0.0), ('right', np.pi / 2)]
def F(sit=0, r=None, l=None, ph=0, sh=0, cg=0): return dict(sit=sit, r=r, l=l, ph=ph, sh=sh, cg=cg)
ACTS = [
    ('sit', [F(1, (-38, 4, 50), (-38, 4, 50)), F(1, (-48, 6, 85), (-38, 4, 50))]),
    ('wave', [F(0, (-18, 158, 12)), F(0, (-18, 168, 48)), F(0, (-18, 152, 12)), F(0, (-18, 168, 48))]),
    ('talk', [F(0, (-22, 8, 80), (-12, 6, 40)), F(0, (-28, 14, 100), (-14, 6, 50)), F(0, (-14, 8, 60), (-24, 10, 90)), F(0, (-20, 6, 70), (-18, 6, 60))]),
    ('phone', [F(0, (-18, 10, 100), (-14, 8, 75), ph=1), F(0, (-20, 12, 106), (-14, 8, 78), ph=1)]),
    ('smoke', [F(0, (-10, 10, 40), cg=1), F(0, (-22, 18, 110), cg=1), F(0, (-26, 22, 150), cg=1), F(0, (-16, 14, 90), cg=1)]),
    ('shovel', [F(0, (-30, 6, 8), (-42, 2, 34), sh=1), F(0, (-48, 6, 18), (-56, 2, 46), sh=1), F(0, (-70, 22, 26), (-74, 10, 60), sh=1), F(0, (-44, 10, 16), (-52, 4, 40), sh=1)]),
    ('feed', [F(0, (-24, 6, 64), (-22, 6, 70)), F(0, (-44, 8, 40), (-22, 6, 70)), F(0, (-64, 10, 14), (-22, 6, 70)), F(0, (-34, 6, 52), (-22, 6, 70))]),
]


def pose_head(fr=None):
    fr = fr or F()
    r, l = fr['r'], fr['l']
    v = dict(_sit=fr['sit'], _rk=1 if r else 0, _ra=r[0] if r else 0, _ro=r[1] if r else 0, _re=r[2] if r else 0,
             _lk=1 if l else 0, _la=l[0] if l else 0, _lo=l[1] if l else 0, _le=l[2] if l else 0,
             _kph=fr['ph'], _ksh=fr['sh'], _kcg=fr['cg'])
    return ''.join(f'{k} = {val}\n' for k, val in v.items())


def render_acts(name, tex):
    text = open(os.path.join(MODELS, 'person_' + name + '.sculta')).read()
    rig = open(os.path.join(MODELS, 'person_rig.inc')).read()
    frames = [fr for _, fl in ACTS for fr in fl]
    cells = {}
    with tempfile.TemporaryDirectory() as td:
        for fi, fr in enumerate(frames):
            ms = sculta('_f = 0\n_w = 0\n_fv = 0\n' + pose_head(fr) + rig + '\n' + text, td, f'{name}_a{fi}')
            for di, (dn, ang) in enumerate(ACT_DIRS):
                im, _, _, rid = R3.raster(ms, heading=ang if ang else None, snow=False, ppm=PPM, box=BOX, tex=tex,
                                          regions=REGIONS, edge_dz=0.1, yk=YK)
                cells[(di, fi)] = pixelate(im, rid)
    cw, ch = cells[(0, 0)][0].size
    col = Image.new('RGBA', (cw * len(frames), ch * len(ACT_DIRS))); msk = np.zeros((ch * len(ACT_DIRS), cw * len(frames)), np.uint8)
    for (di, fi), (im, rid) in cells.items():
        col.paste(im, (fi * cw, di * ch)); msk[di * ch:(di + 1) * ch, fi * cw:(fi + 1) * cw] = rid
    os.makedirs(CACHE, exist_ok=True)
    col.save(os.path.join(CACHE, name + '_act.png')); Image.fromarray(msk).save(os.path.join(CACHE, name + '_act_m.png'))
    print('acts', name, len(frames), 'frames')


def pack_acts():
    meta = json.load(open(os.path.join(PUB, 'people.json')))
    names = [m['name'] for m in meta['models'] if os.path.exists(os.path.join(CACHE, m['name'] + '_act.png'))]
    blocks = [(n, Image.open(os.path.join(CACHE, n + '_act.png')), np.asarray(Image.open(os.path.join(CACHE, n + '_act_m.png')))) for n in names]
    bw, bh = blocks[0][1].size
    per = max(1, int(np.ceil(np.sqrt(len(blocks) * bh / bw))))
    rows = (len(blocks) + per - 1) // per
    atlas = Image.new('RGBA', (bw * per, bh * rows)); mask = np.zeros((bh * rows, bw * per), np.uint8)
    nf = sum(len(fl) for _, fl in ACTS)
    out = {'cw': bw // nf, 'ch': bh // len(ACT_DIRS), 'rows': [d for d, _ in ACT_DIRS], 'acts': {}, 'models': {}}
    k = 0
    for a, fl in ACTS: out['acts'][a] = [k, len(fl)]; k += len(fl)
    for i, (n, im, m) in enumerate(blocks):
        x, y = (i % per) * bw, (i // per) * bh
        atlas.paste(im, (x, y)); mask[y:y + bh, x:x + bw] = m
        out['models'][n] = [x, y]
    atlas.save(os.path.join(PUB, 'people_act.webp'), lossless=True, quality=100, method=6)
    Image.fromarray(mask * 16).save(os.path.join(PUB, 'people_act_mask.png'), optimize=True)
    json.dump(out, open(os.path.join(PUB, 'people_act.json'), 'w'), separators=(',', ':'))
    print('act atlas', atlas.size, len(blocks), 'models', os.path.getsize(os.path.join(PUB, 'people_act.webp')) // 1024, 'KB')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    tex = textures()
    if '--tex' in sys.argv: sys.exit()
    if '--sheet' in sys.argv: sheet(args[0]); sys.exit()
    if '--acts' in sys.argv:  # python3 tools/build_people.py --acts [model...]: the act sheet only
        for n in args or [m['name'] for m in json.load(open(os.path.join(PUB, 'people.json')))['models']]: render_acts(n, tex)
        pack_acts(); sys.exit()
    names = args or sorted(f[7:-7] for f in os.listdir(MODELS) if f.startswith('person_') and f.endswith('.sculta'))
    if '--pack' not in sys.argv:
        for n in names: render_model(n, tex)
    pack()
