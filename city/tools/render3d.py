"""Render Sculta models into sprites for the city: the exact oblique camera of the map (screen y = -y_north - z*K),
the low winter sun from the south-west, soft (supersampled) pixels, a snow cap on upward faces.

  python3 tools/render3d.py            -> builds every tools/models/*.sculta into assets/gen/spr3d/<name>.png
  python3 tools/render3d.py bench      -> only that model

Model conventions (Sculta, Z-up, metres): +X east, +Y north (away from the viewer). Put the object's front (south)
edge on y=0 and its middle on x=0: that point becomes the sprite's bottom-centre anchor on the map.
Vehicles: a file whose first line is '# dirs: 16' is rendered turned to 16 headings (<name>_0 .. <name>_15, heading
0 = east, counter-clockwise), anchored at its centre.
The sculta binary: $SCULTA or `sculta` on PATH (https://github.com/wrong-nebula/sculta, cargo build --release).
"""
import json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, 'tools', 'models')
OUT = os.path.join(ROOT, 'assets', 'gen', 'spr3d')
SCULTA = os.environ.get('SCULTA', 'sculta')
K = 0.8
PPM = 24          # output pixels per metre (vehicles: VPPM)
VPPM = 16
CAR_PPM = 24
SS = 3            # supersampling
SUN = np.array([-0.5, -0.55, 0.67])  # towards the sun in (east, north, up): low, from the south-west
SUN /= np.linalg.norm(SUN)
VIEW = np.array([0.0, -K, 1.0]); VIEW /= np.linalg.norm(VIEW)  # toward the camera (screen y = -y - z K)
# material -> (sun highlight, its sharpness, sky reflection): glossy paint, glass, chrome
GLOSS = {'paint': (0.45, 18, 0.1), 'white': (0.35, 18, 0.06), 'blue': (0.35, 18, 0.08), 'glass': (0.7, 30, 0.42), 'chrome': (0.6, 10, 0.3), 'rim': (0.4, 8, 0.15)}


def glb_meshes(path):
    """-> list of (triangles[N,3,3] in Sculta Z-up coords, rgba)"""
    b = open(path, 'rb').read()
    n0 = struct.unpack_from('<I', b, 12)[0]
    js = json.loads(b[20:20 + n0])
    bin_off = 20 + n0 + 8
    data = b[bin_off:]

    def acc(i):
        a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        ct = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        arr = np.frombuffer(data, ct, a['count'] * nc, off)
        return arr.reshape(a['count'], nc) if nc > 1 else arr

    def mat_of(node):
        m = np.eye(4)
        if 'matrix' in node: return np.array(node['matrix']).reshape(4, 4).T
        if 'scale' in node: m = m @ np.diag(list(node['scale']) + [1])
        if 'rotation' in node:
            x, y, z, w = node['rotation']
            r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                          [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            R = np.eye(4); R[:3, :3] = r; m = R @ m
        if 'translation' in node: T = np.eye(4); T[:3, 3] = node['translation']; m = T @ m
        return m

    out = []
    def walk(ni, parent):
        node = js['nodes'][ni]; M = parent @ mat_of(node)
        if 'mesh' in node:
            for pr in js['meshes'][node['mesh']]['primitives']:
                P = acc(pr['attributes']['POSITION']).astype(np.float64)
                P = (np.c_[P, np.ones(len(P))] @ M.T)[:, :3]
                idx = acc(pr['indices']).astype(np.int64) if 'indices' in pr else np.arange(len(P))
                tri = P[idx.reshape(-1, 3)]
                tri = np.stack([tri[..., 0], -tri[..., 2], tri[..., 1]], -1)  # glTF Y-up -> Z-up
                col = [0.7, 0.7, 0.7, 1.0]
                if 'material' in pr:
                    mt = js['materials'][pr['material']]
                    col = mt.get('pbrMetallicRoughness', {}).get('baseColorFactor', col)
                    col = list(col)
                    col = [c ** (1 / 2.2) for c in col[:3]] + [col[3] if len(col) > 3 else 1.0]  # back to display sRGB
                    if mt.get('emissiveFactor') and max(mt['emissiveFactor']) > 0.3: col.append('emi')
                    if mt.get('name', '').startswith('paint'): col.append('paint')
                    col.append('n=' + mt.get('name', ''))
                out.append((tri, col))
        for c in node.get('children', []): walk(c, M)
    for r in js['scenes'][js.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return out


def raster(meshes, heading=None, snow=True, ppm=None, box=None, tex=None, regions=None, edge_dz=0.35, yk=1.0):
    """box=(half_width, top, bottom) in metres: a fixed frame about the anchor (people cells) instead of the tight one.
    tex={name: (array HxWx3, ppm, colour?)}: a material called '<region>_<tex>...' samples that tileable texture in model
    space (triplanar, before the heading turn, so the pattern stays on the cloth); detail maps multiply the base colour,
    colour maps replace it. regions={region: id}: also return a per-pixel region-id map (for tinting at run time).
    yk < 1: a flatter camera (screen y = -y*yk - z*K): people are drawn more from the front than the map, so faces read."""
    ppm = ppm or PPM
    tris, cols = [], []
    for tri, col in meshes:
        tris.append(tri); cols += [col] * len(tri)
    T = np.concatenate(tris); T0 = T
    if heading is not None:  # turn about the centre for vehicles
        c = np.zeros(3)  # vehicles are modelled about their centre, front toward +x
        a = heading; R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
        T = (T - c) @ R.T
    s = ppm * SS
    X = T[..., 0] * s; Y = (-T[..., 1] * yk - T[..., 2] * K) * s; D = -T[..., 1] * K + T[..., 2] * yk
    up = lambda v: np.ceil(v / SS) * SS
    m = up(max(-X.min(), X.max()) + 2)
    x0, x1 = -m, m  # symmetric about the anchor
    if box is not None:
        x0, x1 = -up(box[0] * s), up(box[0] * s); y0, y1 = -up(box[1] * s), up(box[2] * s)
    elif heading is None:  # anchor at the bottom centre: the front (south) edge on the ground, y=0
        y0, y1 = -up(-Y.min() + 2), up(max(0, Y.max()))
    else:  # vehicles: anchor in the middle of the picture
        m = up(max(-Y.min(), Y.max()) + 2)
        y0, y1 = -m, m
    W, H = int(x1 - x0), int(y1 - y0)
    img = np.zeros((H, W, 4)); zb = np.full((H, W), -1e9); pm = np.zeros((H, W))
    rid = np.zeros((H, W), np.int16) if regions else None
    e1 = T[:, 1] - T[:, 0]; e2 = T[:, 2] - T[:, 0]; N = np.cross(e1, e2)
    nl = np.linalg.norm(N, axis=1); N = N / np.maximum(nl[:, None], 1e-12)
    N0 = np.cross(T0[:, 1] - T0[:, 0], T0[:, 2] - T0[:, 0]); N0 = N0 / np.maximum(np.linalg.norm(N0, axis=1)[:, None], 1e-12)
    names = [next((f[2:] for f in c[4:] if isinstance(f, str) and f.startswith('n=')), '') for c in cols]
    for i in range(len(T)):
        if nl[i] < 1e-12: continue
        n = N[i]
        px = X[i] - x0; py = Y[i] - y0; d = D[i]
        bx0, bx1 = int(max(0, np.floor(px.min()))), int(min(W - 1, np.ceil(px.max())))
        by0, by1 = int(max(0, np.floor(py.min()))), int(min(H - 1, np.ceil(py.max())))
        if bx1 < bx0 or by1 < by0: continue
        gx, gy = np.meshgrid(np.arange(bx0, bx1 + 1) + 0.5, np.arange(by0, by1 + 1) + 0.5)
        den = (py[1] - py[2]) * (px[0] - px[2]) + (px[2] - px[1]) * (py[0] - py[2])
        if abs(den) < 1e-9: continue
        l0 = ((py[1] - py[2]) * (gx - px[2]) + (px[2] - px[1]) * (gy - py[2])) / den
        l1 = ((py[2] - py[0]) * (gx - px[2]) + (px[0] - px[2]) * (gy - py[2])) / den
        l2 = 1 - l0 - l1
        m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        if not m.any(): continue
        dd = l0 * d[0] + l1 * d[1] + l2 * d[2]
        sub = zb[by0:by1 + 1, bx0:bx1 + 1]
        w = m & (dd > sub)
        if not w.any(): continue
        col = cols[i]
        c = np.array(col[:3], float)
        nm = names[i]; parts = nm.split('_')
        tx = tex.get(parts[1]) if tex and len(parts) > 1 else None
        if tx is not None:  # sample the cloth texture at the model-space point under each pixel
            P = l0[w, None] * T0[i, 0] + l1[w, None] * T0[i, 1] + l2[w, None] * T0[i, 2]
            ax = int(np.argmax(np.abs(N0[i])))
            ua, va = {2: (0, 1), 0: (1, 2), 1: (0, 2)}[ax]  # project on the plane the face looks along
            ta, tp, iscol = tx
            u = np.floor(P[:, ua] * tp).astype(int) % ta.shape[1]; v = np.floor(-P[:, va] * tp).astype(int) % ta.shape[0]
            c = ta[v, u] if iscol else c[None, :] * ta[v, u]
        if 'emi' in col[4:]:  # emissive: unlit
            sh = c
        else:
            ndl = max(0.0, float(n @ SUN)); up = max(0.0, n[2])
            sky = 0.5 + 0.5 * n[2]
            sh = c * (0.52 + 0.58 * ndl + 0.12 * sky) * np.array([1.02, 1.0, 0.98]) + np.array([-0.02, 0.0, 0.03]) * (1 - ndl)
            gl = GLOSS.get(nm.split('_')[0])
            if gl and heading is not None:  # vehicles: lacquer and glass catch the sun and mirror the sky toward the camera
                rv = 2 * float(n @ VIEW) * n - VIEW  # the view ray reflected off the face
                sh = sh + gl[0] * max(0.0, float(rv @ SUN)) ** gl[1] + gl[2] * max(0.0, rv[2]) ** 2 * np.array([0.55, 0.66, 0.8])
            if snow and up > 0.9 and col[3] > 0.9: sh = sh * 0.5 + np.array([0.93, 0.95, 0.98]) * 0.5  # snow lies on the flat tops
        sub[w] = dd[w]
        reg = img[by0:by1 + 1, bx0:bx1 + 1]
        reg[w, :3] = np.clip(sh, 0, 1); reg[w, 3] = col[3]
        if rid is not None: rid[by0:by1 + 1, bx0:bx1 + 1][w] = regions.get(parts[0], 0)
        pm[by0:by1 + 1, bx0:bx1 + 1][w] = 1.0 if 'paint' in col[4:] else 0.0
    # a dark outline where depth jumps (the pixel-art contour), then downsample
    a = img[..., 3] > 0
    edge = np.zeros_like(a)
    zz = np.where(a, zb, -1e9)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        sh_z = np.roll(np.roll(zz, dy, 0), dx, 1)
        edge |= a & (sh_z < zz - edge_dz)
    img[edge, :3] *= 0.55
    hh, ww = H // SS * SS, W // SS * SS
    im = img[:hh, :ww].reshape(hh // SS, SS, ww // SS, SS, 4)
    alpha = im[..., 3].mean((1, 3))
    rgb = (im[..., :3] * im[..., 3:4]).sum((1, 3)) / np.maximum(im[..., 3].sum((1, 3))[..., None], 1e-6)
    out = np.dstack([rgb, alpha])
    msk = pm[:hh, :ww].reshape(hh // SS, SS, ww // SS, SS).mean((1, 3))
    im_ = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), 'RGBA')
    mk = Image.fromarray((np.clip(msk, 0, 1) * 255).astype(np.uint8), 'L') if pm.any() else None
    if rid is not None:  # the region most of each output pixel's opaque samples belong to
        rr = rid[:hh, :ww].reshape(hh // SS, SS, ww // SS, SS); aa = a[:hh, :ww].reshape(hh // SS, SS, ww // SS, SS)
        ids = sorted(set(regions.values()) | {0})
        cnt = np.stack([((rr == k) & aa).sum((1, 3)) for k in ids])
        return im_, ww / s, mk, np.array(ids, np.uint8)[cnt.argmax(0)]
    return im_, ww / s, mk


def sculta_meshes(src_text, td, tag):
    sf = os.path.join(td, tag + '.sculta'); open(sf, 'w').write(src_text)
    glb = os.path.join(td, tag + '.glb')
    r = subprocess.run([SCULTA, 'eval', '--strict', '--scene', '--out', glb, sf], capture_output=True, text=True)
    if r.returncode: print('FAIL', tag, r.stdout[-600:], r.stderr[-600:]); return None
    return glb_meshes(glb)


def build(name):
    """'# dirs: N' -> vehicle headings; '# frames: N' -> an animated prop, the script sees _f = 0..1 (phase of frame k)"""
    src = os.path.join(MODELS, name + '.sculta')
    text = open(src).read()
    head = [l for l in text.splitlines()[:3] if l.startswith('# frames:')]
    if head:
        n = int(head[0].split(':')[1]); made = []
        with tempfile.TemporaryDirectory() as td:
            for k in range(n):
                ms = sculta_meshes(f'_f = {k / n}\n' + text, td, f'{name}_{k}')
                if ms is None: return []
                im, wm, _ = raster(ms, snow='nosnow' not in text[:200])
                im.save(os.path.join(OUT, f'{name}_{k}.png')); made.append((f'{name}_{k}', wm))
        print('ok', name, n, 'frames'); return made
    with tempfile.TemporaryDirectory() as td:
        meshes = sculta_meshes(text, td, name)
        if meshes is None: return []
    first = open(src).readline()
    os.makedirs(OUT, exist_ok=True)
    made = []
    if first.startswith('# dirs:'):  # vehicles: frames go to their own atlas (build/map/veh)
        n = int(first.split(':')[1])
        frames = []
        for k in range(n):
            im, wm, mk = raster(meshes, heading=k * 2 * np.pi / n, snow=False, ppm=vppm(name))
            frames.append((im, mk))
        VEH[name] = frames
        print('ok', name, n, 'dirs', frames[0][0].size)
        return []
    im, wm, _ = raster(meshes, snow='nosnow' not in text[:200])
    im.save(os.path.join(OUT, name + '.png')); made.append((name, wm))
    print('ok', name, wm)
    return made


VEH = {}
def vppm(name): return CAR_PPM if name.startswith('car_') else VPPM  # passenger cars are the ones seen up close
def pack_vehicles():
    """build/map/veh/atlas.webp + veh.json: {name: {"ppm":20, "f":[[x,y,w,h,mx,my]...]}} (mx<0: no paint mask); frame k = heading k*360/n
    counter-clockwise from east in map terms (north up), anchored at the picture centre"""
    outd = os.path.join(ROOT, 'build', 'map', 'veh'); os.makedirs(outd, exist_ok=True)
    tiles = []
    for name, frames in VEH.items():
        for k, (im, mk) in enumerate(frames):
            bb = im.getbbox() or (0, 0, 1, 1)
            # crop symmetric about the centre so the anchor stays in the middle
            cx, cy = im.width / 2, im.height / 2
            hx = max(cx - bb[0], bb[2] - cx); hy = max(cy - bb[1], bb[3] - cy)
            box = (int(cx - hx), int(cy - hy), int(np.ceil(cx + hx)), int(np.ceil(cy + hy)))
            tiles.append((name, k, im.crop(box), mk.crop(box) if mk else None))
    tiles.sort(key=lambda t: -t[2].height)
    AW, AH = 2048, 4000
    pages, pos = [], []
    x = y = rowh = 0; page = 0
    for name, k, im, mk in tiles:
        for part in ([im, mk] if mk else [im]):
            if x + part.width > AW: x, y, rowh = 0, y + rowh + 2, 0
            if y + part.height > AH: page += 1; x = y = rowh = 0
            pos.append((page, x, y)); x += part.width + 2; rowh = max(rowh, part.height)
    hs = {}
    for pg, px, py in pos: hs[pg] = max(hs.get(pg, 0), py)
    atl = {}
    meta, i = {}, 0
    def at(pg, h):
        if pg not in atl: atl[pg] = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
        return atl[pg]
    for name, k, im, mk in tiles:
        pg, px, py = pos[i]; i += 1; at(pg, 0).paste(im, (px, py))
        mx = my = -1
        if mk:
            _, mx, my = pos[i]; i += 1
            a = Image.new('RGBA', mk.size, (255, 255, 255, 0)); a.putalpha(mk); at(pg, 0).paste(a, (mx, my))
        meta.setdefault(name, {'ppm': vppm(name), 'f': [None] * len(VEH[name])})['f'][k] = [px, py, im.width, im.height, mx, my, pg]
    for f in os.listdir(outd):
        if f.startswith('atlas'): os.remove(os.path.join(outd, f))
    for pg, img in atl.items():
        img = img.crop((0, 0, AW, img.getbbox()[3] + 1))
        img.save(os.path.join(outd, f'atlas{pg if pg else ""}.webp'), quality=88, method=6)
    meta['_pages'] = len(atl)
    json.dump(meta, open(os.path.join(outd, 'veh.json'), 'w'), separators=(',', ':'))
    atlas = img
    print('veh atlases', len(atl), sum(os.path.getsize(os.path.join(outd, f)) for f in os.listdir(outd) if f.startswith('atlas')) // 1024, 'KB')


if __name__ == '__main__':
    names = sys.argv[1:] or sorted(f[:-7] for f in os.listdir(MODELS) if f.endswith('.sculta') and not f.startswith('person_'))  # people: tools/build_people.py
    widths = {}
    wf = os.path.join(OUT, 'widths.json')
    if os.path.exists(wf): widths = json.load(open(wf))
    for n in names:
        for nm, wm in build(n): widths[nm] = round(wm, 3)
    json.dump(widths, open(wf, 'w'), indent=0, sort_keys=True)
    if VEH: pack_vehicles()
