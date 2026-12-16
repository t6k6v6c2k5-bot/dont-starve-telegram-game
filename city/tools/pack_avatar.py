"""Packs the avatar frames tools/build_avatar_mh.py rendered (build/avatar_mh/) for the game.

  python3 tools/pack_avatar.py              -> public/assets/avatar/<cam>/<key>@<sex>.webp + _d.png, avatar.json, worker/avatar_parts.js
  python3 tools/pack_avatar.py --sheet OUT  -> a contact sheet of random outfits, composed the way the game does it

Every part has its own small sheet per camera, so the game loads only what the people on screen wear.
"""
import json, os, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import avatar_cat as AC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'build', 'avatar_mh')
OUT = os.path.join(ROOT, 'public', 'assets', 'avatar')
SEXES = [s for s, _, _ in AC.CAT['body'][3]]


def turns(cam): return 8 if cam == 'p' else 4


def cell_size(cam):
    C = AC.CAMS[cam]; hw, up, dn = C['box']; ppm = C['ppm']
    return int(round(2 * hw * ppm)) // 1, int(round((up + dn) * ppm)) // 1, int(round(up * ppm))


def gain_of(key):
    """one brightness factor per part: its tinted pixels (front, standing, editor) come to a median just under G0, so every
    cloth takes a picked colour alike"""
    b = os.path.join(CACHE, f'{key}.p0.0.png')
    if not os.path.exists(b): return 1.0
    a = np.asarray(Image.open(b).convert('RGBA')); m = (a[..., 3] == AC.CODES['c']) | (a[..., 3] == AC.CODES['hair'])
    if m.sum() < 20: return 1.0
    return float(np.clip(AC.G0 * 0.9 * 255 / max(8.0, float(np.median(a[m, 0]))), 0.4, 4.0))


def pack_part(cam, key, width=1024):
    nf = AC.nframes(cam); tiles = []; fl = []; gain = gain_of(key)
    for t in range(turns(cam)):
        for fi in range(nf):
            b = os.path.join(CACHE, f'{key}.{cam}{t}.{fi}')
            if not os.path.exists(b + '.png'): fl.append(0); continue
            img = np.asarray(Image.open(b + '.png').convert('RGBA')).copy(); dep = np.asarray(Image.open(b + '_d.png').convert('RGB'))
            tint = (img[..., 3] == AC.CODES['c']) | (img[..., 3] == AC.CODES['hair'])
            if gain != 1.0: img[tint, :3] = np.clip(img[tint, :3].astype(float) * gain, 0, 255).astype(np.uint8)
            ys, xs = np.nonzero(img[..., 3])
            if not len(ys): fl.append(0); continue
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            tiles.append((len(fl), img[y0:y1, x0:x1], dep[y0:y1, x0:x1], int(x0), int(y0))); fl.append(None)
    if not tiles: return None
    order = sorted(range(len(tiles)), key=lambda i: -tiles[i][1].shape[0])
    x = y = rowh = 0; pos = {}
    for i in order:
        h, w = tiles[i][1].shape[:2]
        if x + w > width: x, y, rowh = 0, y + rowh + 1, 0
        pos[i] = (x, y); x += w + 1; rowh = max(rowh, h)
    H = y + rowh; Wd = max(pos[i][0] + tiles[i][1].shape[1] for i in pos)
    col = np.zeros((H, Wd, 4), np.uint8); dep = np.zeros((H, Wd, 3), np.uint8)
    for i, (fi, im, dp, ox, oy) in enumerate(tiles):
        px, py = pos[i]; h, w = im.shape[:2]
        col[py:py + h, px:px + w] = im; dep[py:py + h, px:px + w] = dp
        fl[fi] = [px, py, w, h, ox, oy]
    d = os.path.join(OUT, cam); os.makedirs(d, exist_ok=True)
    Image.fromarray(col, 'RGBA').save(os.path.join(d, key + '.webp'), lossless=True, quality=100, method=6)
    Image.fromarray(dep).save(os.path.join(d, key + '_d.png'), optimize=True)
    back = np.asarray(Image.open(os.path.join(d, key + '.webp')).convert('RGBA'))[..., 3]
    if (back != col[..., 3]).any(): print('WARNING: alpha changed', cam, key)
    return fl


def skin0():
    """the mean colour of the rendered skin (front, standing, editor): the game scales it to the picked tone"""
    vals = []
    for s in SEXES:
        b = os.path.join(CACHE, f'body@{s}.p0.0.png')
        if os.path.exists(b):
            a = np.asarray(Image.open(b).convert('RGBA')); m = a[..., 3] == AC.CODES['skin']; vals.append(np.median(a[m, :3], 0))
    return [round(float(v), 1) for v in np.mean(vals, 0)] if vals else [237, 189, 153]


def pack():
    meta = {'v': 2, 'codes': AC.CODES, 'g0': AC.G0, 'skin0': skin0(), 'pal': AC.PAL, 'upper': list(AC.UPPER),
            'cat': {c: {'key': k, 'col': ck, 'name': n, 'items': [[pid, nm] for pid, nm, _ in items]} for c, (k, ck, n, items) in AC.CAT.items()}}
    total = 0
    for cam in AC.CAMS:
        cw, ch, ay = cell_size(cam)
        frames = {}
        for s in SEXES:
            for key, _, _ in AC.parts():
                fl = pack_part(cam, f'{key}@{s}')
                if fl: frames[f'{key}@{s}'] = fl
        sz = sum(os.path.getsize(os.path.join(OUT, cam, f)) for f in os.listdir(os.path.join(OUT, cam))) if os.path.isdir(os.path.join(OUT, cam)) else 0
        total += sz
        meta[cam] = {'ppm': AC.CAMS[cam]['ppm'], 'cw': cw, 'ch': ch, 'ay': ay, 'nf': AC.nframes(cam), 'turns': turns(cam), 'frames': frames}
        if cam != 'p': meta[cam]['dirs'] = [d for d, _ in AC.DIRS]
        print(cam, len(frames), 'parts', sz // 1024, 'KB')
    meta['m']['disp'] = 1.5
    meta['h']['hx'] = AC.HX  # the home's extra frames, after idle, the walk, sit and lie
    json.dump(meta, open(os.path.join(OUT, 'avatar.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    allow = {k: len(items) for c, (k, ck, n, items) in AC.CAT.items()}
    allow.update({ck: len(AC.PAL[ck]) for c, (k, ck, n, items) in AC.CAT.items() if ck}); allow['sk'] = len(AC.PAL['sk'])
    open(os.path.join(ROOT, 'worker', 'avatar_parts.js'), 'w').write(
        '// generated by tools/pack_avatar.py: how many choices each key of a saved avatar look has\n'
        f'export const AV_ALLOW = {json.dumps(allow)};\n')
    print('avatar.json', os.path.getsize(os.path.join(OUT, 'avatar.json')) // 1024, 'KB; sheets', total // 1024, 'KB')


# ---------------------------------------------------------------- a preview, composed the way the game does it
hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def layers(look, meta):
    sex = meta['cat']['body']['items'][look['bd']][0]
    hat = meta['cat']['hat']['items'][look['ht']][0]
    out = [('body@' + sex, None)]
    for c, cd in meta['cat'].items():
        if c == 'body': continue
        pid = cd['items'][look[cd['key']]][0]
        if pid in ('none', 'bald'): continue
        key = f'{c}_{pid}' + ('~cap' if c == 'hair' and hat != 'none' else '') + '@' + sex
        out.append((key, meta['pal'][cd['col']][look.get(cd['col'], 0)] if cd['col'] else None))
    return out


def shade(t, L):
    t = np.maximum(t, 24.0); L = L[:, None]
    c = t[None] * np.minimum(L, 1)
    c = c + (np.array([34, 41, 76.0]) - c) * np.clip(1 - L, 0, 1) * 0.32
    c = c + (np.array([255, 246, 226.0]) - c) * np.clip(L - 1, 0, 1) * 0.55
    return c


def compose(look, cam, turn, fi, meta, cache={}):
    M = meta[cam]; cw, ch = M['cw'], M['ch']
    out = np.zeros((ch, cw, 3)); zb = np.zeros((ch, cw)); have = np.zeros((ch, cw), bool)
    sk = hexrgb(meta['pal']['sk'][look['sk']]) / np.array(meta['skin0']); hc = hexrgb(meta['pal']['hc'][look['hc']])
    for key, colhex in layers(look, meta):
        fr = M['frames'].get(key)
        if not fr: continue
        f = fr[turn * M['nf'] + fi] or fr[turn * M['nf']]
        if not f: continue
        if (cam, key) not in cache:
            cache[(cam, key)] = (np.asarray(Image.open(os.path.join(OUT, cam, key + '.webp')).convert('RGBA')).astype(float),
                                 (lambda q: q[..., 0] * 256.0 + q[..., 1])(np.asarray(Image.open(os.path.join(OUT, cam, key + '_d.png')).convert('RGB')).astype(float)))
        A, D = cache[(cam, key)]
        x, y, w, h, ox, oy = f
        c = A[y:y + h, x:x + w]; d = D[y:y + h, x:x + w]; sub = zb[oy:oy + h, ox:ox + w]
        m = (c[..., 3] > 0) & (d > sub); code = c[..., 3]; rgb = c[..., :3].copy()
        L = (c[..., :3] @ np.array([0.3, 0.59, 0.11])) / (meta['g0'] * 255)
        for cd, t in ((254, colhex), (252, hc)):
            if t is None: continue
            sel = code == cd; rgb[sel] = shade(hexrgb(t) if isinstance(t, str) else t, L[sel])
        sel = code == 253; rgb[sel] = c[sel, :3] * sk
        out[oy:oy + h, ox:ox + w][m] = rgb[m]; sub[m] = d[m]; have[oy:oy + h, ox:ox + w] |= m
    img = np.zeros((ch, cw, 4), np.uint8); img[..., :3] = np.clip(out, 0, 255); img[..., 3] = have * 255
    return img


def random_look(meta, rng):
    lk = {cd['key']: int(rng.integers(len(cd['items']))) for cd in meta['cat'].values()}
    for k, v in meta['pal'].items(): lk[k] = int(rng.integers(len(v)))
    return lk


def sheet(path, n=6, seed=3):
    meta = json.load(open(os.path.join(OUT, 'avatar.json'))); rng = np.random.default_rng(seed); rows = []
    for i in range(n):
        lk = random_look(meta, rng)
        ims = [compose(lk, 'p', t, 0, meta) for t in range(0, 8, 2)] + [compose(lk, 'p', 0, 2, meta)]
        ims += [np.kron(compose(lk, 'h', d, f, meta), np.ones((1, 1, 1), np.uint8)) for d, f in ((0, 0), (1, 3), (2, 5), (3, 0), (0, 9), (1, 10))]
        hh = max(im.shape[0] for im in ims)
        row = np.concatenate([np.pad(im, ((hh - im.shape[0], 0), (0, 0), (0, 0))) for im in ims], 1); rows.append(row)
    W = max(r.shape[1] for r in rows)
    S = np.concatenate([np.pad(r, ((0, 0), (0, W - r.shape[1]), (0, 0))) for r in rows], 0)
    bg = Image.new('RGBA', (S.shape[1], S.shape[0]), (210, 222, 234, 255)); bg.alpha_composite(Image.fromarray(S)); bg.save(path); print('sheet', path)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--sheet' in sys.argv: sheet(args[0] if args else '/tmp/avatar_sheet.png')
    else: pack()
