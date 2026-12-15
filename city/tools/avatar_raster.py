"""A small software rasteriser for the player avatars (tools/build_avatar.py): smooth (per-vertex) normals, a key light,
a sky fill, a rim and a soft highlight, cloth detail textures sampled in model space, and per pixel the region (what
the game recolours) and the view depth, so parts rendered one by one can be layered back together with a z-test.

Coordinates as in tools/render3d.py: Z-up metres, +Y away from the viewer, the person faces -Y.
Camera: screen x = x, screen y = -(y*a + z*b) (a = sin, b = cos of the elevation; the map uses its own oblique a, b),
the model turned by `heading` about Z first.
"""
import json, struct
import numpy as np
from numba import njit

SS = 3


def glb_load(path):
    """-> list of (tris[N,3,3], normals[N,3,3], material name, rgb) in Z-up coordinates"""
    b = open(path, 'rb').read()
    n0 = struct.unpack_from('<I', b, 12)[0]
    js = json.loads(b[20:20 + n0])
    data = b[20 + n0 + 8:]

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
                if 'NORMAL' in pr['attributes']:
                    Nn = acc(pr['attributes']['NORMAL']).astype(np.float64) @ np.linalg.inv(M[:3, :3])
                else: Nn = None
                idx = acc(pr['indices']).astype(np.int64).reshape(-1, 3) if 'indices' in pr else np.arange(len(P)).reshape(-1, 3)
                zup = lambda A: np.stack([A[..., 0], -A[..., 2], A[..., 1]], -1)
                tri = zup(P[idx])
                if Nn is None:
                    fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
                    nrm = np.repeat(fn[:, None], 3, 1)
                else: nrm = zup(Nn[idx])
                nrm = nrm / np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-12)
                name, col = '', [0.7, 0.7, 0.7]
                if 'material' in pr:
                    mt = js['materials'][pr['material']]
                    c = mt.get('pbrMetallicRoughness', {}).get('baseColorFactor', col + [1])
                    col = [v ** (1 / 2.2) for v in c[:3]]
                    name = mt.get('name', '')
                out.append((tri, nrm, name, col))
        for c in node.get('children', []): walk(c, M)

    for r in js['scenes'][js.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return out


@njit(cache=True)
def _raster(X, Y, Dz, Yv, Nv, Pm, col, reg, tex, spec, texarr, texk, H, W, L, V, Hh, out_rgb, out_reg, out_d, out_yv):
    nt = X.shape[0]
    for i in range(nt):
        x0 = X[i, 0]; x1 = X[i, 1]; x2 = X[i, 2]; y0 = Y[i, 0]; y1 = Y[i, 1]; y2 = Y[i, 2]
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-9: continue
        bx0 = max(0, int(np.floor(min(x0, min(x1, x2))))); bx1 = min(W - 1, int(np.ceil(max(x0, max(x1, x2)))))
        by0 = max(0, int(np.floor(min(y0, min(y1, y2))))); by1 = min(H - 1, int(np.ceil(max(y0, max(y1, y2)))))
        for py in range(by0, by1 + 1):
            gy = py + 0.5
            for px in range(bx0, bx1 + 1):
                gx = px + 0.5
                l0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / den
                l1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / den
                l2 = 1.0 - l0 - l1
                if l0 < -1e-6 or l1 < -1e-6 or l2 < -1e-6: continue
                d = l0 * Dz[i, 0] + l1 * Dz[i, 1] + l2 * Dz[i, 2]
                if d <= out_d[py, px]: continue
                out_d[py, px] = d
                out_yv[py, px] = l0 * Yv[i, 0] + l1 * Yv[i, 1] + l2 * Yv[i, 2]
                nx = l0 * Nv[i, 0, 0] + l1 * Nv[i, 1, 0] + l2 * Nv[i, 2, 0]
                ny = l0 * Nv[i, 0, 1] + l1 * Nv[i, 1, 1] + l2 * Nv[i, 2, 1]
                nz = l0 * Nv[i, 0, 2] + l1 * Nv[i, 1, 2] + l2 * Nv[i, 2, 2]
                nl = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12
                nx /= nl; ny /= nl; nz /= nl
                nv = nx * V[0] + ny * V[1] + nz * V[2]
                if nv < 0:  # a back face seen through a gap (open shells): flip
                    nx = -nx; ny = -ny; nz = -nz; nv = -nv
                k = 1.0
                t = tex[i]
                if t >= 0:  # cloth detail: triplanar in model space, the plane the face looks along
                    pxm = l0 * Pm[i, 0, 0] + l1 * Pm[i, 1, 0] + l2 * Pm[i, 2, 0]
                    pym = l0 * Pm[i, 0, 1] + l1 * Pm[i, 1, 1] + l2 * Pm[i, 2, 1]
                    pzm = l0 * Pm[i, 0, 2] + l1 * Pm[i, 1, 2] + l2 * Pm[i, 2, 2]
                    fx = abs((Pm[i, 1, 1] - Pm[i, 0, 1]) * (Pm[i, 2, 2] - Pm[i, 0, 2]) - (Pm[i, 1, 2] - Pm[i, 0, 2]) * (Pm[i, 2, 1] - Pm[i, 0, 1]))
                    fy = abs((Pm[i, 1, 2] - Pm[i, 0, 2]) * (Pm[i, 2, 0] - Pm[i, 0, 0]) - (Pm[i, 1, 0] - Pm[i, 0, 0]) * (Pm[i, 2, 2] - Pm[i, 0, 2]))
                    fz = abs((Pm[i, 1, 0] - Pm[i, 0, 0]) * (Pm[i, 2, 1] - Pm[i, 0, 1]) - (Pm[i, 1, 1] - Pm[i, 0, 1]) * (Pm[i, 2, 0] - Pm[i, 0, 0]))
                    if fz >= fx and fz >= fy: ua = pxm; va = pym
                    elif fx >= fy: ua = pym; va = pzm
                    else: ua = pxm; va = pzm
                    n = texarr.shape[1]
                    u = int(np.floor(ua * texk[t])) % n; v = int(np.floor(-va * texk[t])) % n
                    k = texarr[t, v, u]
                # light: a wrapped key, the sky from above, a little bounce from the snow, a rim on the far edges
                dl = nx * L[0] + ny * L[1] + nz * L[2]
                diff = max(0.0, (dl + 0.15) / 1.15)
                sky = 0.5 + 0.5 * nz
                rim = (1.0 - nv) ** 3 * max(0.0, 0.35 - 0.65 * dl) * 2.2
                hl = max(0.0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2])
                sp = spec[i] * hl ** 28
                base = 0.24 + 0.8 * diff + 0.14 * sky
                for c in range(3):
                    v_ = col[i, c] * k * base + sp
                    v_ += rim * 0.16 * (0.8 if c == 0 else (0.9 if c == 1 else 1.0))
                    if c == 2: v_ += (1.0 - diff) * 0.025  # cool shadows
                    out_rgb[py, px, c] = v_
                out_reg[py, px] = reg[i]


def make_tex(src_paths):
    """{name: (metres, contrast)} sources -> (array T x 256 x 256, k per tex, {name: index}); brightness multipliers ~1"""
    from PIL import Image
    names = list(src_paths)
    arr = np.ones((max(1, len(names)), 256, 256)); ks = np.ones(max(1, len(names))); idx = {}
    for i, n in enumerate(names):
        path, metres, amp = src_paths[n]
        if path: im = np.asarray(Image.open(path).convert('L').resize((256, 256), Image.LANCZOS)).astype(np.float64) / 255
        else:  # hair strands: noise smeared along v
            from scipy import ndimage
            rs = np.random.default_rng(5)
            im = ndimage.gaussian_filter(rs.random((256, 256)), (14, 0.9), mode='wrap')
            im = (im - im.min()) / (im.max() - im.min()) * 0.8 + 0.2
        m = 256; t = np.minimum(np.arange(m), m - 1 - np.arange(m)) / (m / 2)
        w = np.clip(np.minimum.outer(t, t) * 1.6, 0, 1)
        im = im * w + np.roll(np.roll(im, m // 2, 0), m // 2, 1) * (1 - w)
        from scipy import ndimage as _nd
        im = _nd.gaussian_filter(im, 1.6, mode='wrap')
        im = im / im.mean()
        arr[i] = np.clip(1 + (im - 1) * amp, 0.62, 1.3)
        ks[i] = 256 / metres; idx[n] = i
    return arr, ks, idx


def render(parts, heading, ppm, a, b, box, texinfo, light=(-0.62, -0.5, 0.66)):
    """parts: list of (tris, normals, region id, rgb, tex index, spec) -> per output pixel: rgb (float), alpha (bool),
    region, view depth (metres toward the viewer). box = (half width, top, bottom) in metres about the anchor."""
    s = ppm * SS
    c, sn = np.cos(heading), np.sin(heading)
    Rm = np.array([[c, -sn, 0], [sn, c, 0], [0, 0, 1]])
    up = lambda v: int(np.ceil(v / SS) * SS)
    x0, y0 = -up(box[0] * s), -up(box[1] * s)
    W, H = up(box[0] * s) * 2, up(box[1] * s) + up(box[2] * s)
    Ts, Ns, Pms, cols, regs, texs, specs = [], [], [], [], [], [], []
    for tri, nrm, rid, rgb, ti, sp in parts:
        Ts.append(tri @ Rm.T); Ns.append(nrm @ Rm.T); Pms.append(tri)
        n = len(tri)
        cols.append(np.repeat(np.array(rgb, float)[None], n, 0)); regs.append(np.full(n, rid, np.int16))
        texs.append(np.full(n, ti, np.int32)); specs.append(np.full(n, sp, np.float64))
    T = np.concatenate(Ts); Nv = np.concatenate(Ns); Pm = np.concatenate(Pms)
    X = T[..., 0] * s - x0; Y = -(T[..., 1] * a + T[..., 2] * b) * s - y0; D = -T[..., 1] * b + T[..., 2] * a
    Yv = -T[..., 1]
    L = np.array(light, float); L /= np.linalg.norm(L)
    V = np.array([0, -b, a], float); V /= np.linalg.norm(V)
    Hh = L + V; Hh /= np.linalg.norm(Hh)
    rgb = np.zeros((H, W, 3)); rg = np.zeros((H, W), np.int16); dz = np.full((H, W), -1e9); yv = np.zeros((H, W))
    texarr, texk = texinfo
    _raster(X, Y, D, Yv, Nv, Pm, np.concatenate(cols), np.concatenate(regs), np.concatenate(texs), np.concatenate(specs),
            texarr, texk, H, W, L, V, Hh, rgb, rg, dz, yv)
    cov = dz > -1e8
    # an ink line inside the part where the surface jumps in depth (a sleeve over the body, the brim of a cap)
    edge = np.zeros_like(cov)
    zz = np.where(cov, dz, -1e9)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        edge |= cov & (np.roll(np.roll(zz, dy, 0), dx, 1) > zz + 0.06)
    rgb[edge] *= 0.72
    h, w = H // SS, W // SS
    cs = cov.reshape(h, SS, w, SS); n = cs.sum((1, 3))
    alpha = n >= (SS * SS) * 0.45
    out = (rgb * cov[..., None]).reshape(h, SS, w, SS, 3).sum((1, 3)) / np.maximum(n, 1)[..., None]
    yvo = (yv * cov).reshape(h, SS, w, SS).sum((1, 3)) / np.maximum(n, 1)
    ids = np.unique(rg[cov]) if cov.any() else np.array([0])
    rr = rg.reshape(h, SS, w, SS)
    cnt = np.stack([((rr == k) & cs).sum((1, 3)) for k in ids])
    region = ids[cnt.argmax(0)]
    return out, alpha, region, yvo
