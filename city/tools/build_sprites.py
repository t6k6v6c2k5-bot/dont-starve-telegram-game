"""Cut generated sprite sheets (assets/gen/spr/*.jpg, magenta background) into keyed sprites
and pack them into build/map/spr/atlas.webp + spr.json.
  python3 tools/build_sprites.py --index   -> writes a numbered contact sheet per sheet (for picking)
  python3 tools/build_sprites.py           -> packs the sprites listed in PICK"""
import sys, json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/gen/spr')
OUT = os.path.join(ROOT, 'build/map/spr')

def key(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    H, W, _ = im.shape
    border = np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3), im[:, :6].reshape(-1, 3), im[:, -6:].reshape(-1, 3)])
    B = np.median(border, axis=0)
    k = (im @ B) / (B @ B)
    res = np.linalg.norm(im - k[..., None] * B, axis=2)
    bg = (res < 24) & (k > 0.25) & (k < 1.25)
    # magenta-ish hue that is clearly not white snow also counts (shadows on bg)
    fg = ~bg
    fg = ndimage.binary_opening(fg, iterations=1)
    return im, fg, B

def components(fg, min_area=900):
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
    objs = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if sl is None: continue
        m = (lab[sl] == i + 1) & fg[sl]
        if m.sum() < min_area: continue
        objs.append((sl, m))
    # row-major order: rows by centre y bands
    objs.sort(key=lambda o: (round(((o[0][0].start + o[0][0].stop) / 2) / 120), o[0][1].start))
    return objs

def index():
    for f in sorted(os.listdir(SRC)):
        if not f.endswith('.jpg'): continue
        im, fg, B = key(os.path.join(SRC, f))
        vis = Image.fromarray((im * fg[..., None] + np.array([40, 40, 40]) * (~fg[..., None])).astype(np.uint8))
        d = ImageDraw.Draw(vis)
        for i, (sl, m) in enumerate(components(fg)):
            d.rectangle([sl[1].start, sl[0].start, sl[1].stop, sl[0].stop], outline=(0, 255, 0), width=2)
            d.text((sl[1].start + 4, sl[0].start + 4), str(i), fill=(255, 255, 0))
        vis.resize((768, 384)).save(os.path.join('/tmp/claude-0/s/459813259929/scratchpad/spr', 'idx_' + f))
        print(f, len(components(fg)))

# name: (sheet, component index, height in metres, anchor 'b' = bottom centre)
PICK = json.load(open(os.path.join(ROOT, 'assets/gen/spr/pick.json'))) if os.path.exists(os.path.join(ROOT, 'assets/gen/spr/pick.json')) else {}

def build():
    os.makedirs(OUT, exist_ok=True)
    cache, pieces = {}, []
    for name, (sheet, idx, hm) in PICK.items():
        if sheet not in cache:
            im, fg, B = key(os.path.join(SRC, sheet + '.jpg'))
            cache[sheet] = (im, fg, B, components(fg))
        im, fg, B, comps = cache[sheet]
        if isinstance(idx, list):  # explicit crop box [x0, y0, x1, y1]
            sl = (slice(idx[1], idx[3]), slice(idx[0], idx[2])); m = fg[sl]
        else:
            sl, m = comps[idx]
        rgb = im[sl].copy()
        # despill: pull magenta fringe toward neighbours by limiting R/B over G at the edge
        edge = m & ~ndimage.binary_erosion(m, iterations=2)
        g = rgb[..., 1]; mx = np.maximum(g + 30, 0)
        rgb[..., 0] = np.where(edge, np.minimum(rgb[..., 0], mx + 40), rgb[..., 0])
        rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], mx + 40), rgb[..., 2])
        # magenta contamination inside the sprite (pink 'blossom' on bare trees): turn it into frost
        R, G, Bc = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        lum = (R + G + Bc) / 3
        pink = (R - G > 8) & (Bc - G > 8) & (lum > 140)
        for c, v in enumerate((0.95, 0.97, 1.0)): rgb[..., c] = np.where(pink, np.clip(lum * v + 20, 0, 255), rgb[..., c])
        if sheet in ('trees', 'bushes'):  # magenta-tinted bark -> brown
            dk = (Bc - G > 6) & (R - G > 20) & (lum <= 140) & (R < 200)
            rgb[..., 2] = np.where(dk, G * 0.85, Bc)
        a = ndimage.binary_erosion(m, iterations=1)
        rgba = np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)
        img = Image.fromarray(rgba)
        # art pixels are ~4-5 px wide: shrink by 2.5 with nearest neighbour after a box prefilter
        w, h = img.size; f = 2.5
        nw, nh = max(1, round(w / f)), max(1, round(h / f))
        small = img.resize((nw, nh), Image.BOX)
        al = np.asarray(small)[..., 3]
        arr = np.asarray(small).copy(); arr[..., 3] = np.where(al > 140, 255, 0)
        small = Image.fromarray(arr)
        pieces.append((name, small, hm))
    # 3D renders from Sculta models (tools/render3d.py): already at the right projection and scale
    d3 = os.path.join(ROOT, 'assets/gen/spr3d')
    if os.path.exists(os.path.join(d3, 'widths.json')):
        for name, wm in json.load(open(os.path.join(d3, 'widths.json'))).items():
            f = os.path.join(d3, name + '.png')
            if not os.path.exists(f): continue
            img = Image.open(f).convert('RGBA'); bb = img.getbbox()
            if not bb: continue
            # keep it symmetric about the anchor (bottom centre), drop the empty margin on top only
            pieces.append((name, img.crop((0, bb[1], img.width, img.height)), wm))
    # shelf pack
    pieces.sort(key=lambda p: -p[1].size[1])
    AW, x, y, rowh, placed = 2048, 0, 0, 0, {}
    for name, img, hm in pieces:
        w, h = img.size
        if x + w > AW: x, y, rowh = 0, y + rowh + 2, 0
        placed[name] = (x, y, w, h, hm); x += w + 2; rowh = max(rowh, h)
    atlas = Image.new('RGBA', (AW, y + rowh), (0, 0, 0, 0))
    for name, img, hm in pieces:
        px, py, w, h, _ = placed[name]; atlas.paste(img, (px, py))
    atlas.save(os.path.join(OUT, 'atlas.webp'), lossless=True, quality=100, method=6)
    json.dump({k: [v[0], v[1], v[2], v[3], v[4]] for k, v in placed.items()}, open(os.path.join(OUT, 'spr.json'), 'w'), separators=(',', ':'))
    print('atlas', atlas.size, len(placed), os.path.getsize(os.path.join(OUT, 'atlas.webp')) // 1024, 'KB')

if __name__ == '__main__':
    index() if '--index' in sys.argv else build()
