"""Player avatars: modular Sculta parts -> two layered atlases the game composes per player.

  SCULTA=... python3 tools/build_avatar.py            -> render every part (parallel), pack
  python3 tools/build_avatar.py --pack                -> only pack from the cache (build/avatar_cache)
  python3 tools/build_avatar.py top_puffer hair_long  -> re-render these parts, then pack
  python3 tools/build_avatar.py --sheet OUT.png       -> a contact sheet of random outfits (composed like the game does)

Every part (the body, a hair style, a jacket, boots, a hat, a scarf...) is a separate model on the shared rig
(tools/models/avatar/rig.inc + parts.inc), rendered alone in the same poses. Each pixel stores its colour, in the alpha
what it is (fixed colour / the part's colour / skin / hair) and, in a second picture, its depth towards the viewer, so
the game can stack any combination with a per-pixel depth test and recolour it.

  portrait (the editor): 8 turns x (standing + 3 waving frames for the parts that move when waving), 96 px per metre,
                         a studio camera 10 degrees above
  map:                   4 directions x (standing + 8 walking), the street people's camera and size (people.json)

Output (public/assets/avatar/): p.webp + p_d.png (portrait colour / depth), m.webp + m_d.png (map), avatar.json,
and worker/avatar_parts.js (the allow-list the server checks saved looks against).
"""
import json, os, sys, subprocess, tempfile
import numpy as np
from PIL import Image
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import avatar_raster as AR

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MD = os.path.join(ROOT, 'tools', 'models', 'avatar')
CACHE = os.path.join(ROOT, 'build', 'avatar_cache')
OUT = os.path.join(ROOT, 'public', 'assets', 'avatar')
SCULTA = os.environ.get('SCULTA', 'sculta')
TEXSRC = os.path.join(ROOT, 'assets', 'gen', 'people_tex', 'src')
# cloth detail textures (the street people's, generated with Workers AI): metres one picture covers, contrast
TEX = {'puffer': (0.5, 0.4), 'knit': (0.24, 0.42), 'fur': (0.36, 0.55), 'leather': (0.6, 0.35), 'denim': (0.28, 0.3),
       'jersey': (0.35, 0.25), 'tweed': (0.3, 0.28), 'ripstop': (0.3, 0.3), 'corduroy': (0.28, 0.4), 'strand': (0.1, 1.0)}
G0 = 0.62  # base grey of recolourable cloth: the game multiplies the chosen colour by pixel / G0
CODES = {'fix': 255, 'c': 254, 'skin': 253, 'hair': 252, 'c2': 251, 'stub': 250}
SKIN0 = (0.93, 0.74, 0.6)

P_PPM, P_EL, P_BOX, P_TURNS = 96, 10, (0.64, 2.1, 0.12), 8
M_PPM, M_YK, M_K, M_BOX, M_DISP, WALK = 36, 0.4, 0.8, (0.62, 2.0, 0.45), 1.5, 8
WAVE = [(0.45, -25), (0.8, -42), (0.8, -72)]  # (arm raise, forearm sway) of the 3 waving frames
M_DIRS = [('down', 0.0), ('left', -np.pi / 2), ('right', np.pi / 2), ('up', np.pi)]

# ---------------------------------------------------------------- the catalogue
# category -> [(id, Russian name, Sculta expression)]; the colour key each category's 'c' regions take is in CAT
HAIR = [('short', 'Короткая'), ('side', 'Пробор'), ('curly', 'Кудри'), ('long', 'Длинные'), ('bob', 'Каре'),
        ('pony', 'Хвост'), ('bun', 'Пучок'), ('braid', 'Коса'), ('mohawk', 'Ирокез')]
CAT = {  # key in the saved look, colour key, Russian
    'face': ('fc', None, 'Лицо'), 'hair': ('hr', 'hc', 'Волосы'), 'top': ('tp', 'tc', 'Верх'), 'bottom': ('bt', 'bc', 'Низ'),
    'shoes': ('sh', 'sc', 'Обувь'), 'hat': ('ht', 'htc', 'Шапка'), 'glasses': ('gl', None, 'Очки'), 'scarf': ('sf', 'sfc', 'Шарф'),
    'bag': ('bg', 'bgc', 'Сумка'),
}
PARTS = {
    'body': [('head', 'Голова', 'body_head()'), ('hands', 'Руки', 'body_hands()')],
    'face': [('none', 'Без бороды', None), ('stubble', 'Щетина', 'face_stubble()'), ('moust', 'Усы', 'face_moust()'),
             ('beard', 'Борода', 'face_beard()')],
    'hair': [(h, n, f'hair_{h}()') for h, n in HAIR] + [('bald', 'Лысый', None)],
    'top': [('jacket', 'Куртка', 'top_jacket()'), ('puffer', 'Пуховик', 'top_puffer()'), ('hoodie', 'Худи', 'top_hoodie()'),
            ('coat', 'Пальто', 'top_coat()'), ('work', 'Спецовка', 'top_work()'), ('sweater', 'Свитер', 'top_sweater()'),
            ('wind', 'Ветровка', 'top_wind()'), ('fur', 'Шуба', 'top_fur()')],
    'bottom': [('jeans', 'Джинсы', 'bot_jeans()'), ('slacks', 'Брюки', 'bot_slacks()'), ('track', 'Спортивки', 'bot_track()'),
               ('cargo', 'Карго', 'bot_cargo()'), ('skirt', 'Юбка', 'bot_skirt()')],
    'shoes': [('boots', 'Ботинки', 'shoe_boots()'), ('sneak', 'Кроссовки', 'shoe_sneak()'), ('valenki', 'Валенки', 'shoe_valenki()'),
              ('high', 'Сапоги', 'shoe_high()')],
    'hat': [('none', 'Без шапки', None), ('beanie', 'Шапка', 'hat_beanie()'), ('cap', 'Кепка', 'hat_cap()'),
            ('hood', 'Капюшон', 'hat_hood()'), ('ushanka', 'Ушанка', 'hat_ushanka()')],
    'glasses': [('none', 'Без очков', None), ('round', 'Круглые', 'acc_glasses(0)'), ('square', 'Квадратные', 'acc_glasses(1)')],
    'scarf': [('none', 'Без шарфа', None), ('scarf', 'Шарф', 'acc_scarf()')],
    'bag': [('none', 'Без сумки', None), ('pack', 'Рюкзак', 'acc_backpack()'), ('bag', 'Сумка', 'acc_bag()')],
}
# hair under a hat: 'cap' keeps what shows below a hat, 'hood' only the front strands
HAIR_CUT = {'cap': 'capzone()', 'hood': 'hoodzone()'}
WAVERS = {'body_hands', 'top_jacket', 'top_puffer', 'top_hoodie', 'top_coat', 'top_work', 'top_sweater', 'top_wind', 'top_fur'}
HEADGRP = ('body_head', 'hair_', 'face_', 'hat_', 'acc_glasses')  # parts that rise with the breath in the editor

PAL = {
    'sk': ['#f6d7bd', '#efc3a0', '#e0a87e', '#c68a5e', '#a86e46', '#8d5a3b', '#6b4330'],
    'hc': ['#1c1a1d', '#3a2a20', '#5e3f28', '#8a5f38', '#b98c55', '#e0c48a', '#f0e2b8', '#a8432e', '#c9c6c0', '#7a7a80', '#d86fa0', '#4a6fb5'],
    'tc': ['#23272f', '#3b4250', '#1f3450', '#2f5d8a', '#1d4f58', '#2e5b3c', '#556b2f', '#6a2b2b', '#a33a3a', '#c75b2a',
           '#d9a441', '#e8d9b8', '#f2f0ea', '#80848a', '#5b3f6e', '#c79aa2', '#7b5a3f', '#3a2a22'],
    'bc': ['#1f2228', '#2f3f63', '#466089', '#3b3a36', '#57493a', '#5d6470', '#2e3b2e', '#6a2b2b', '#b8b2a6', '#141418'],
    'sc': ['#2a1f19', '#5a3a26', '#1c1c20', '#8a6a4a', '#e9e6df', '#a33a3a', '#2f5d8a', '#6f6a70'],
    'htc': ['#b8463d', '#2c3340', '#e9e2cf', '#3a6ea5', '#d9a441', '#4f7a4c', '#6b4a33', '#d86fa0', '#1c1c1f', '#80848a', '#e8772e', '#5b3f6e'],
    'sfc': ['#b8463d', '#d9a441', '#3a6ea5', '#e9e2cf', '#4f7a4c', '#d86fa0', '#2c3340', '#7a2f4a', '#e8772e', '#80848a'],
    'bgc': ['#2a2a2e', '#5a3a28', '#2f4f6b', '#7a2f2f', '#3d5a3a', '#8a7a5a', '#d9a441', '#c75b2a'],
}


def part_list():
    """-> [(part key, sculta expression)] for everything rendered"""
    out = []
    for cat, items in PARTS.items():
        for pid, _, expr in items:
            if not expr: continue
            key = 'body_' + pid if cat == 'body' else f'{cat}_{pid}'
            out.append((key, expr))
            if cat == 'hair':
                for v, z in HAIR_CUT.items(): out.append((f'{key}~{v}', f'head({expr[:-2]}_raw() | intersect({z}))'))
    return out


# ---------------------------------------------------------------- rendering
_TEX = None


def texinfo():
    global _TEX
    if _TEX is None:
        arr, ks, idx = AR.make_tex({n: (os.path.join(TEXSRC, n + '.jpg') if n != 'strand' else None, m, a) for n, (m, a) in TEX.items()})
        _TEX = (arr, ks, idx)
    return _TEX


LOWER = ('bottom_', 'shoes_')  # parts on the legs: the rest is the upper body, which sways over the standing foot (rig _up)


def eval_part(expr, pose, td, tag, key='', fv=0):
    f, w, wr, wy = pose
    if not key.startswith(LOWER): expr = f'_up({expr})'
    text = f'_f = {f}\n_w = {w}\n_wr = {wr}\n_wy = {wy}\n_fv = {fv}\n' + open(os.path.join(MD, 'rig.inc')).read() + '\n' + \
        open(os.path.join(MD, 'parts.inc')).read() + f'\npart = {expr}\n'
    sf = os.path.join(td, tag + '.sculta'); open(sf, 'w').write(text)
    glb = os.path.join(td, tag + '.glb')
    r = subprocess.run([SCULTA, 'eval', '--no-strict', '--out', glb, sf], capture_output=True, text=True)
    if r.returncode: raise RuntimeError(f'sculta failed on {tag}:\n{r.stdout[-1500:]}\n{r.stderr[-800:]}')
    return AR.glb_load(glb)


def to_parts(meshes):
    arr, ks, idx = texinfo()
    out = []
    for tri, nrm, name, col in meshes:
        bits = (name or 'fix').split('_')
        region = bits[0] if bits[0] in CODES else 'fix'
        ti = idx.get(bits[1], -1) if len(bits) > 1 else -1
        sp = int(bits[2]) / 10 if len(bits) > 2 and bits[2].isdigit() else 0.08
        rgb = col if region == 'fix' or (region == 'skin' and ti < 0 and len(bits) > 1 and bits[1]) else (SKIN0 if region == 'skin' else (G0, G0, G0))
        out.append((tri, nrm, CODES[region], rgb, ti, sp))
    return out


def cell(parts, heading, cam):
    arr, ks, _ = texinfo()
    if cam == 'p':
        e = np.radians(P_EL)
        rgb, al, reg, yv = AR.render(parts, heading, P_PPM, np.sin(e), np.cos(e), P_BOX, (arr, ks))
    else:
        rgb, al, reg, yv = AR.render(parts, heading, M_PPM, M_YK, M_K, M_BOX, (arr, ks))
    h, w = al.shape
    img = np.zeros((h, w, 4), np.uint8)
    lum = rgb @ np.array([0.3, 0.59, 0.11])
    tinted = (reg == CODES['c']) | (reg == CODES['c2']) | (reg == CODES['hair']) | (reg == CODES['stub'])
    col = np.where(tinted[..., None], lum[..., None], rgb)
    img[..., :3] = np.clip(col * 255, 0, 255).astype(np.uint8)
    img[..., 3] = np.where(al, reg, 0).astype(np.uint8)
    # hair and stubble lie a few mm off the scalp/skin: lift them two depth steps so the 5 mm quantisation never lets skin win
    lift = np.where(reg == CODES['hair'], 2, 0) + np.where(reg == CODES['stub'], 1, 0)
    dep = np.where(al, np.clip(np.round(128 + yv * 200) + lift, 1, 255), 0).astype(np.uint8)
    return img, dep


def poses(key):
    ps = [('idle', (0.0, 0, 0, 0))] + [(f'w{k}', (k / WALK, 1, 0, 0)) for k in range(WALK)]
    if key.split('~')[0] in WAVERS: ps += [(f'v{k}', (0.0, 0, wr, wy)) for k, (wr, wy) in enumerate(WAVE)]
    return ps


def job(args):
    key, expr, pname, pose = args
    with tempfile.TemporaryDirectory() as td:
        tag = key.replace('~', '_') + '_' + pname
        parts = to_parts(eval_part(expr, pose, td, tag, key))
        # a walk frame has a second take for the views from the front / the back (_fv, see rig.inc)
        front = to_parts(eval_part(expr, pose, td, tag + 'f', key, 1)) if pname.startswith('w') else parts
    res = {}
    if pname == 'idle' or pname.startswith('w'):
        fi = 0 if pname == 'idle' else 1 + int(pname[1:])
        for di, (dn, ang) in enumerate(M_DIRS): res[('m', di, fi)] = cell(front if dn in ('down', 'up') else parts, ang, 'm')
    if pname == 'idle' or pname.startswith('v'):
        fi = 0 if pname == 'idle' else 1 + int(pname[1:])
        for t in range(P_TURNS): res[('p', t, fi)] = cell(parts, t * 2 * np.pi / P_TURNS, 'p')
    os.makedirs(CACHE, exist_ok=True)
    for (cam, d, fi), (img, dep) in res.items():
        b = os.path.join(CACHE, f'{key}.{cam}{d}.{fi}')
        Image.fromarray(img).save(b + '.png'); Image.fromarray(dep).save(b + '_d.png')
    return key, pname


def render_all(keys=None):
    todo = []
    for key, expr in part_list():
        if keys and key.split('~')[0] not in keys and key not in keys: continue
        for pname, pose in poses(key): todo.append((key, expr, pname, pose))
    print(len(todo), 'renders')
    with Pool(int(os.environ.get('JOBS', os.cpu_count() or 4))) as pool:
        for i, (k, p) in enumerate(pool.imap_unordered(job, todo)):
            if i % 25 == 0: print(i, k, p, flush=True)


# ---------------------------------------------------------------- packing
def pack_cam(cam, nturn, nfr, width, lossy):
    keys = [k for k, _ in part_list()]
    frames, tiles = {}, []
    for key in keys:
        fl = []
        for d in range(nturn):
            for fi in range(nfr):
                b = os.path.join(CACHE, f'{key}.{cam}{d}.{fi}')
                if not os.path.exists(b + '.png'): fl.append(None); continue
                img = np.asarray(Image.open(b + '.png')); dep = np.asarray(Image.open(b + '_d.png'))
                ys, xs = np.nonzero(img[..., 3])
                if not len(ys): fl.append(0); continue
                y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
                tiles.append((key, len(fl), img[y0:y1, x0:x1], dep[y0:y1, x0:x1], int(x0), int(y0)))
                fl.append(None)
        frames[key] = fl
    # shelf packing, tallest first
    order = sorted(range(len(tiles)), key=lambda i: -tiles[i][2].shape[0])
    x = y = rowh = 0; pos = {}
    for i in order:
        h, w = tiles[i][2].shape[:2]
        if x + w > width: x, y, rowh = 0, y + rowh + 1, 0
        pos[i] = (x, y); x += w + 1; rowh = max(rowh, h)
    H = y + rowh
    col = np.zeros((H, width, 4), np.uint8); dep = np.zeros((H, width), np.uint8)
    for i, (key, fi, im, dp, ox, oy) in enumerate(tiles):
        px, py = pos[i]; h, w = im.shape[:2]
        col[py:py + h, px:px + w] = im; dep[py:py + h, px:px + w] = dp
        frames[key][fi] = [px, py, w, h, ox, oy]
    frames = {k: [f if f else 0 for f in v] for k, v in frames.items()}
    os.makedirs(OUT, exist_ok=True)
    im = Image.fromarray(col, 'RGBA')
    if lossy: im.save(os.path.join(OUT, cam + '.webp'), quality=90, alpha_quality=100, method=6, exact=False)
    else: im.save(os.path.join(OUT, cam + '.webp'), lossless=True, quality=100, method=6)
    Image.fromarray(dep).save(os.path.join(OUT, cam + '_d.png'), optimize=True)
    # the alpha codes must survive the encoder
    back = np.asarray(Image.open(os.path.join(OUT, cam + '.webp')).convert('RGBA'))[..., 3]
    bad = (back != col[..., 3]).sum()
    if bad: print('WARNING: alpha changed in', bad, 'pixels')
    print(cam, 'atlas', (width, H), os.path.getsize(os.path.join(OUT, cam + '.webp')) // 1024, 'KB +',
          os.path.getsize(os.path.join(OUT, cam + '_d.png')) // 1024, 'KB depth')
    return frames


def pack():
    pf = pack_cam('p', P_TURNS, 1 + len(WAVE), 2048, True)
    mf = pack_cam('m', 4, 1 + WALK, 1024, False)
    pw, ph = int(np.ceil(P_BOX[0] * P_PPM)) * 2, int(np.ceil(P_BOX[1] * P_PPM)) + int(np.ceil(P_BOX[2] * P_PPM))
    meta = {
        'v': 1, 'codes': CODES, 'g0': G0,
        'p': {'ppm': P_PPM, 'turns': P_TURNS, 'nf': 1 + len(WAVE), 'ay': int(np.ceil(P_BOX[1] * P_PPM)), 'frames': pf},
        'm': {'ppm': M_PPM, 'disp': M_DISP, 'dirs': [d for d, _ in M_DIRS], 'nf': 1 + WALK, 'ay': int(np.ceil(M_BOX[1] * M_PPM)),
              'cw': int(np.ceil(M_BOX[0] * M_PPM)) * 2, 'ch': int(np.ceil(M_BOX[1] * M_PPM)) + int(np.ceil(M_BOX[2] * M_PPM)), 'frames': mf},
        'cat': {c: {'key': k, 'col': ck, 'name': n, 'items': [[pid, nm] for pid, nm, _ in PARTS[c]]} for c, (k, ck, n) in CAT.items()},
        'pal': PAL, 'head': list(HEADGRP), 'hairCut': list(HAIR_CUT),
    }
    meta['p']['cw'], meta['p']['ch'] = pw, ph
    json.dump(meta, open(os.path.join(OUT, 'avatar.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    # the server's allow-list: per look key, how many choices
    allow = {k: len(PARTS[c]) for c, (k, ck, n) in CAT.items()}
    allow.update({ck: len(PAL[ck]) for c, (k, ck, n) in CAT.items() if ck}); allow['sk'] = len(PAL['sk'])
    open(os.path.join(ROOT, 'worker', 'avatar_parts.js'), 'w').write(
        '// generated by tools/build_avatar.py: how many choices each key of a saved avatar look has\n'
        f'export const AV_ALLOW = {json.dumps(allow)};\n')
    print('avatar.json', os.path.getsize(os.path.join(OUT, 'avatar.json')) // 1024, 'KB')


# ---------------------------------------------------------------- a preview, composed the way the game does it
def compose(look, cam, turn, fi, meta=None, imgs={}):
    meta = meta or json.load(open(os.path.join(OUT, 'avatar.json')))
    if cam not in imgs:
        imgs[cam] = (np.asarray(Image.open(os.path.join(OUT, cam + '.webp')).convert('RGBA')).astype(np.float64),
                     np.asarray(Image.open(os.path.join(OUT, cam + '_d.png'))))
    A, Dp = imgs[cam]; M = meta[cam]
    cw, ch = M['cw'], M['ch']
    out = np.zeros((ch, cw, 3)); zb = np.zeros((ch, cw)); have = np.zeros((ch, cw), bool)
    hex_ = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
    for key, colk in layers(look, meta):
        fr = M['frames'].get(key)
        if not fr: continue
        idx = turn * M['nf'] + fi
        f = fr[idx] if fr[idx] else fr[turn * M['nf']]
        if not f: continue
        x, y, w, h, ox, oy = f
        c = A[y:y + h, x:x + w]; d = Dp[y:y + h, x:x + w].astype(float)
        sub = zb[oy:oy + h, ox:ox + w]
        m = (c[..., 3] > 0) & (d > sub)
        code = c[..., 3]
        rgb = c[..., :3].copy()
        L = (c[..., :3] @ np.array([0.3, 0.59, 0.11])) / (meta['g0'] * 255)
        stub = (hex_(look['hc_hex']) * 0.3 + hex_(look['sk_hex']) * 0.56) if look.get('hc_hex') else None
        for cd, target in ((254, colk), (251, colk), (252, look.get('hc_hex')), (253, look.get('sk_hex')), (250, stub)):
            if target is None: continue
            sel = code == cd
            t = (hex_(target) if isinstance(target, str) else target) * (0.62 if cd == 251 else 1)
            if cd == 253: rgb[sel] = c[sel, :3] * (t / (np.array([0.93, 0.74, 0.6]) * 255))
            else: rgb[sel] = shade(t, L[sel])
        out[oy:oy + h, ox:ox + w][m] = rgb[m]; sub[m] = d[m]; have[oy:oy + h, ox:ox + w] |= m
    out = finish(out, zb, have, cam)
    img = np.zeros((ch, cw, 4), np.uint8); img[..., :3] = np.clip(out, 0, 255); img[..., 3] = (have | (out.sum(-1) < -1)) * 255
    if cam == 'p':
        ol = outline_mask(have)
        img[ol, :3] = OUTLINE; img[ol, 3] = 255
    else:
        rim = have & outline_mask(~have)
        img[rim, :3] = (img[rim, :3] * 0.42 + np.array([13, 13, 26]) * 0.58).astype(np.uint8)
    return img


OUTLINE = (34, 30, 46)


def outline_mask(have):
    n = np.zeros_like(have)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): n |= np.roll(np.roll(have, dy, 0), dx, 1)
    return n & ~have


def finish(out, zb, have, cam):
    """the same finishing the game does (public/kr/avatar3d.js): ambient occlusion from the depth of the stack, an ink
    line where the depth jumps, and the map frames' darker rim"""
    out = out.copy(); z = np.where(have, zb, -999.0)
    sh = lambda a, dy, dx, fill: np.roll(np.roll(a, dy, 0), dx, 1)
    if cam == 'p':
        occ = np.zeros(zb.shape); tot = 0
        for r in (2, 4, 7):
            for k in range(8):
                a = k * np.pi / 4 + r * 0.3
                dy, dx = int(round(np.sin(a) * r)), int(round(np.cos(a) * r))
                n = sh(z, dy, dx, -999)
                occ += np.clip((n - zb - 3) / 14, 0, 1) * (n > 0); tot += 1
        out *= (1 - 0.62 * np.clip(occ / tot * 2.4, 0, 1))[..., None]
    jump = np.zeros(zb.shape, bool)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        jump |= have & (sh(z, dy, dx, -999) > zb + (12 if cam == 'p' else 10))
    out[jump] *= 0.62
    return out


def shade(t, L):
    """a colour lit by L (1 = as picked): cool, bluish shadows and warm highlights, like a pixel artist would"""
    t = np.maximum(t, 24.0); L = L[:, None]
    c = t[None] * np.minimum(L, 1)
    c = c + (np.array([38, 46, 84.0]) * 0.9 - c) * np.clip(1 - L, 0, 1) * 0.32
    c = c + (np.array([255, 246, 226.0]) - c) * np.clip(L - 1, 0, 1) * 0.55
    return c


def layers(look, meta):
    """-> [(part key, colour hex)] of a look"""
    P = meta['pal']; out = [('body_head', None), ('body_hands', None)]
    hat = meta['cat']['hat']['items'][look['ht']][0]
    for c, cd in meta['cat'].items():
        pid = cd['items'][look[cd['key']]][0]
        if pid in ('none', 'bald'): continue
        key = f'{c}_{pid}'
        if c == 'hair' and hat != 'none': key += '~' + ('hood' if hat == 'hood' else 'cap')
        out.append((key, P[cd['col']][look.get(cd['col'], 0)] if cd['col'] else None))
    return out


def random_look(meta, rng):
    lk = {cd['key']: int(rng.integers(len(cd['items']))) for cd in meta['cat'].values()}
    for k, v in meta['pal'].items(): lk[k] = int(rng.integers(len(v)))
    lk['hc_hex'] = meta['pal']['hc'][lk['hc']]; lk['sk_hex'] = meta['pal']['sk'][lk['sk']]
    return lk


def sheet(path, n=8, seed=1):
    meta = json.load(open(os.path.join(OUT, 'avatar.json')))
    rng = np.random.default_rng(seed)
    P, M = meta['p'], meta['m']
    rows = []
    for i in range(n):
        lk = random_look(meta, rng)
        ims = [compose(lk, 'p', t, 0, meta) for t in range(0, 8, 1)] + [compose(lk, 'p', 0, 2, meta)]
        row = np.concatenate(ims, 1)
        mp = [np.kron(compose(lk, 'm', d, f, meta), np.ones((2, 2, 1), np.uint8)) for d in range(4) for f in (0, 2)]
        mrow = np.concatenate(mp, 1)
        canvas = np.full((max(row.shape[0], mrow.shape[0]), row.shape[1] + mrow.shape[1], 4), 0, np.uint8)
        canvas[:row.shape[0], :row.shape[1]] = row; canvas[:mrow.shape[0], row.shape[1]:] = mrow
        rows.append(canvas)
    S = np.concatenate(rows, 0)
    bg = Image.new('RGBA', (S.shape[1], S.shape[0]), (210, 222, 234, 255)); bg.alpha_composite(Image.fromarray(S))
    bg.save(path); print('sheet', path)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--sheet' in sys.argv: sheet(args[0] if args else '/tmp/avatar_sheet.png'); sys.exit()
    if '--pack' not in sys.argv: render_all(set(args) if args else None)
    pack()
