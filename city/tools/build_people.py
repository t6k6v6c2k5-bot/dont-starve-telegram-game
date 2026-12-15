"""The street people: Sculta person models -> one sprite atlas the game tints per person.

  python3 tools/build_people.py              -> every tools/models/person_*.sculta
  python3 tools/build_people.py man_puffer   -> re-render that one (the others come from the cache)
  python3 tools/build_people.py --tex        -> only rebuild the cloth texture tiles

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
import json, os, sys, subprocess, tempfile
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
PPM = 26          # px per model metre
DISP = 1.5        # drawn 1.5x life-size, like the old sheet
WALK = 6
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


def render_model(name, tex):
    src = os.path.join(MODELS, 'person_' + name + '.sculta')
    text = open(src).read()
    tags = text.splitlines()[0].split(':', 1)[1].split()
    rig = open(os.path.join(MODELS, 'person_rig.inc')).read()
    frames = [(0.0, 0)] + [(k / WALK, 1) for k in range(WALK)]
    cells = {}
    with tempfile.TemporaryDirectory() as td:
        for fi, (f, w) in enumerate(frames):
            ms = sculta(f'_f = {f}\n_w = {w}\n' + rig + '\n' + text, td, f'{name}_{fi}')
            for di, (dn, ang) in enumerate(DIRS):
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
            'rows': [d for d, _ in DIRS], 'regions': REGIONS, 'models': []}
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


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    tex = textures()
    if '--tex' in sys.argv: sys.exit()
    names = args or sorted(f[7:-7] for f in os.listdir(MODELS) if f.startswith('person_') and f.endswith('.sculta'))
    if '--pack' not in sys.argv:
        for n in names: render_model(n, tex)
    pack()
