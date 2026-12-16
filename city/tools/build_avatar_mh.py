"""Player avatars from MakeHuman bodies and clothes, rendered in Blender (Cycles) part by part.

  BLENDER=.../blender MPFB=1 tools/build_avatar_mh.sh m [part keys...]      (or run this file with blender -b --python ... -- m)

Needs Blender 4.2+ with the MPFB extension (static.makehumancommunity.org/mpfb) and, in its user data, the MakeHuman
system assets plus the clothes of tools/avatar_cat.py (see that file). Nothing of MPFB or the assets is kept in the repo:
only the rendered frames are (public/assets/avatar/, packed by tools/pack_avatar.py).

One body per sex wears every asset at once; each part is then rendered alone (the others hidden) in every pose, turn and
camera of avatar_cat.frames(), at twice the size, and brought down to one pixel each with: is anything there, what it is
(the alpha code: fixed colour / recolourable cloth / skin / hair), its colour and its depth towards the viewer.
Cache: build/avatar_mh/<key>@<sex>.<cam><turn>.<frame>.png (+ _d.png)
"""
import bpy, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler
import OpenImageIO as oiio

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import avatar_cat as AC
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'build', 'avatar_mh')
DATA = LocationService.get_user_data()
TMP = os.path.join(CACHE, '_tmp_%d' % os.getpid())
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
REG = {1: 'skin', 2: 'hair', 3: 'c', 4: 'fix'}


# ---------------------------------------------------------------- the person
def build(sex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    hi = HumanService._create_default_human_info_dict()
    f = sex == 'f'
    hi['phenotype'].update({'gender': 0.0 if f else 1.0, 'age': 0.42, 'muscle': 0.5, 'weight': 0.45 if f else 0.52, 'height': 0.45 if f else 0.56})
    hi['phenotype']['race'] = {'asian': 0.0, 'caucasian': 1.0, 'african': 0.0}
    hi['skin_mhmat'] = os.path.join(DATA, 'skins', AC.SKINS[sex], AC.SKINS[sex] + '.mhmat'); hi['skin_material_type'] = 'ENHANCED'
    hi['eyes'] = 'high-poly/high-poly.mhclo'; hi['eyebrows'] = f'{AC.BROWS[sex]}/{AC.BROWS[sex]}.mhclo'; hi['eyelashes'] = 'eyelashes02/eyelashes02.mhclo'
    hi['rig'] = 'game_engine'
    st = HumanService.get_default_deserialization_settings(); st['subdiv_levels'] = 0
    bm = HumanService.deserialize_from_dict(hi, st)
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body = {o.name for o in bpy.data.objects if o.type == 'MESH'}
    mask0 = {m.name for m in bm.modifiers if m.type == 'MASK'}  # the helper geometry stays hidden
    print('MODS', [(m.name, m.type) for m in bm.modifiers])
    objs = {'body': [o for o in bpy.data.objects if o.name in body]}
    for key, cat, asset in AC.parts():
        if key == 'body' or key.endswith('~cap'): continue
        before = set(bpy.data.objects.keys())
        HumanService.add_mhclo_asset(os.path.join(DATA, 'hair' if cat == 'hair' else 'clothes', asset, asset + '.mhclo'), bm,
                                     asset_type='Hair' if cat == 'hair' else 'Clothes', subdiv_levels=0, material_type='MAKESKIN')
        objs[key] = [bpy.data.objects[n] for n in set(bpy.data.objects.keys()) - before if bpy.data.objects[n].type == 'MESH']
        if not objs[key]: print('WARNING: nothing loaded for', key)
        u = AC.UNDER.get(key.split('_', 1)[1]) if cat == 'top' else None
        if u:  # a sweater under an open top: drawn with it, in its own colour
            before = set(bpy.data.objects.keys())
            HumanService.add_mhclo_asset(os.path.join(DATA, 'clothes', u, u + '.mhclo'), bm, asset_type='Clothes', subdiv_levels=0, material_type='MAKESKIN')
            for n in set(bpy.data.objects.keys()) - before:
                o = bpy.data.objects[n]
                if o.type != 'MESH': continue
                import bmesh  # only its front and back show: no sleeves to poke through the top's
                b = bmesh.new(); b.from_mesh(o.data)
                bmesh.ops.delete(b, geom=[v for v in b.verts if abs((o.matrix_world @ v.co).x) > 0.14], context='VERTS'); b.to_mesh(o.data); b.free()
                o['under'] = 1; objs[key].append(o)
    for m in list(bm.modifiers):  # every asset hides the skin under it: the body is drawn whole, the depth test covers it
        if m.type == 'MASK' and m.name not in mask0: bm.modifiers.remove(m)
    # the regions and materials
    for o in objs['body']:
        n = o.name.lower()
        if o is bm: o.pass_index = 1
        elif 'eyebrow' in n: o.pass_index = 2; grey(o, hair=True)
        else: o.pass_index = 4
    for key, L in objs.items():
        if key == 'body': continue
        for o in L: o.pass_index = 4 if o.get('under') else 2 if key.startswith('hair_') else 3; grey(o, hair=key.startswith('hair_'))
    # hair under a hat: what is above the brow line goes
    cut = rig.data.bones['head'].head_local.z + 0.085
    for key in [k for k in objs if k.startswith('hair_')]:
        L = []
        for o in objs[key]:
            c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c)
            import bmesh
            b = bmesh.new(); b.from_mesh(c.data)
            bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z > cut], context='VERTS'); b.to_mesh(c.data); b.free()
            L.append(c)
        objs[key + '~cap'] = L
    return bm, rig, objs


def tex_of(mat):
    if not mat or not mat.use_nodes: return None
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in (n.label + n.name + n.image.name).lower(): return n.image
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and not any(w in n.image.name.lower() for w in ('norm', 'nrm', 'bump', 'spec', 'rough', 'ao')): return n.image
    return None


def grey(o, hair=False):
    """the asset's own texture as grey detail around G0 (the game tints it), its alpha kept"""
    old = o.active_material; img = tex_of(old)
    m = bpy.data.materials.new(o.name + '_g'); m.use_nodes = True; m.blend_method = 'HASHED'
    nt = m.node_tree; P = nt.nodes['Principled BSDF']
    P.inputs['Roughness'].default_value = 0.55 if hair else 0.85
    P.inputs['Specular IOR Level'].default_value = 0.35 if hair else 0.15
    base = (AC.G0 ** 2.2)
    if img is None:
        P.inputs['Base Color'].default_value = (base, base, base, 1)
    else:
        a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(-1, 4)
        op = a[:, 3] > 0.5 if img.channels == 4 else np.ones(len(a), bool)
        lum = a[op, :3] @ np.array([0.2126, 0.7152, 0.0722]) if op.any() else np.array([0.5])
        gain = base / max(1e-3, float(np.median(lum)))
        T = nt.nodes.new('ShaderNodeTexImage'); T.image = img
        bw = nt.nodes.new('ShaderNodeRGBToBW'); mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = gain
        cl = nt.nodes.new('ShaderNodeClamp')
        nt.links.new(T.outputs['Color'], bw.inputs[0]); nt.links.new(bw.outputs[0], mul.inputs[0]); nt.links.new(mul.outputs[0], cl.inputs[0])
        nt.links.new(cl.outputs[0], P.inputs['Base Color'])
        if img.channels == 4 and (hair or (op.mean() < 0.999)): nt.links.new(T.outputs['Alpha'], P.inputs['Alpha'])
    o.data.materials.clear(); o.data.materials.append(m)


# ---------------------------------------------------------------- poses (rotations about world axes through a bone's head)
def rest(rig):
    rig.location = (0, 0, 0); rig.rotation_euler = (0, 0, 0)
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    bpy.context.view_layer.update()


def rot(rig, bone, axis, deg):
    pb = rig.pose.bones[bone]; M = pb.matrix.copy(); h = M.translation.copy()
    pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, Vector(axis)) @ Matrix.Translation(-h) @ M
    bpy.context.view_layer.update()


def move(rig, bone, d):
    pb = rig.pose.bones[bone]; M = pb.matrix.copy(); M.translation += Vector(d); pb.matrix = M; bpy.context.view_layer.update()


def arms_down(rig):
    rot(rig, 'upperarm_l', Y, 33); rot(rig, 'upperarm_r', Y, -33)
    rot(rig, 'lowerarm_l', X, 42); rot(rig, 'lowerarm_r', X, 42)
    rot(rig, 'hand_l', Y, 8); rot(rig, 'hand_r', Y, -8)


def pose(rig, p):
    rest(rig)
    kind = p[0]
    if kind == 'idle': arms_down(rig)
    elif kind == 'walk':
        ph = p[1]; s = math.sin(ph * 2 * math.pi); c = math.cos(ph * 2 * math.pi)
        arms_down(rig)
        for side, sg in (('l', 1), ('r', -1)):
            sw = s * sg
            rot(rig, 'thigh_' + side, X, -26 * sw)
            rot(rig, 'calf_' + side, X, 40 * max(0, math.sin(ph * 2 * math.pi + (0 if sg > 0 else math.pi) + 1.2)))
            rot(rig, 'foot_' + side, X, -10 * sw)
            rot(rig, 'upperarm_' + side, X, 22 * sw)
            rot(rig, 'lowerarm_' + side, X, -6 - 16 * max(0, -sw))
        rot(rig, 'spine_01', Z, 4 * s); rot(rig, 'pelvis', Z, -5 * s)
        move(rig, 'pelvis', (0, 0, -0.015 + 0.015 * abs(c)))
    elif kind == 'wave':
        arms_down(rig); k = p[1]
        rot(rig, 'upperarm_r', Y, -(95 + 20 * k)); rot(rig, 'lowerarm_r', Y, -(35 + 18 * (k % 2)))
    elif kind == 'sit':  # on a seat 0.45 m high, the hips over the origin; p[1]: what the sitter does
        v = p[1] if len(p) > 1 else ''
        arms_down(rig)
        half = v == 'sd'  # halfway down (sitting down, getting up)
        for side in 'lr':
            rot(rig, 'thigh_' + side, X, -44 if half else -88); rot(rig, 'calf_' + side, X, 50 if half else 86); rot(rig, 'foot_' + side, X, 4)
            rot(rig, 'upperarm_' + side, X, -18); rot(rig, 'lowerarm_' + side, X, -50)
        rot(rig, 'spine_01', X, 22 if half else 4)
        if v == 's1':  # leaning back, at ease, the hands on the belly
            rot(rig, 'spine_01', X, -14); rot(rig, 'spine_03', X, -4); rot(rig, 'neck_01', X, 10)
            for side, sg in (('l', 1), ('r', -1)): rot(rig, 'lowerarm_' + side, X, -18); rot(rig, 'lowerarm_' + side, Z, -18 * sg)
            for side in 'lr': rot(rig, 'thigh_' + side, X, 10); rot(rig, 'calf_' + side, X, -14)
        elif v == 's2':  # the left leg over the right knee
            rot(rig, 'thigh_l', X, -14); rot(rig, 'thigh_l', Z, -18); move(rig, 'thigh_l', (0, 0, 0.04)); rot(rig, 'calf_l', X, 12)
            rot(rig, 'lowerarm_l', X, -10)
        elif v == 's3' or v == 'i2':  # the phone in both hands, looking down at it
            for side, sg in (('l', 1), ('r', -1)):
                rot(rig, 'upperarm_' + side, X, -12); rot(rig, 'lowerarm_' + side, X, -45); rot(rig, 'lowerarm_' + side, Z, -22 * sg)
            rot(rig, 'neck_01', X, 22); rot(rig, 'head', X, 10)
        elif v == 's4':  # a sip: the right hand to the mouth
            rot(rig, 'upperarm_r', X, -22); rot(rig, 'lowerarm_r', X, -72); rot(rig, 'lowerarm_r', Z, 30); rot(rig, 'head', X, -6)
        elif v == 's5':  # talking: the right hand up, the head turned
            rot(rig, 'upperarm_r', X, -12); rot(rig, 'lowerarm_r', X, -38); rot(rig, 'lowerarm_r', Z, -30); rot(rig, 'hand_r', X, -25)
            rot(rig, 'neck_01', Z, -14); rot(rig, 'head', Z, -14)
        elif v == 's6':  # looking round
            rot(rig, 'spine_03', Z, 10); rot(rig, 'neck_01', Z, 22); rot(rig, 'head', Z, 18)
        hip = rig.pose.bones['pelvis'].head.copy()
        rig.location = (0, -0.0, (0.47 + 0.2 if half else 0.47) - hip.z + 0.06)
    elif kind == 'stand':  # standing about: p[1] what for
        v = p[1]; arms_down(rig)
        if v == 'i1': rot(rig, 'spine_03', Z, 8); rot(rig, 'neck_01', Z, 24); rot(rig, 'head', Z, 20)
        elif v == 'i2':
            for side, sg in (('l', 1), ('r', -1)):
                rot(rig, 'upperarm_' + side, X, -22); rot(rig, 'lowerarm_' + side, X, -70); rot(rig, 'lowerarm_' + side, Z, -24 * sg)
            rot(rig, 'neck_01', X, 22); rot(rig, 'head', X, 10)
        elif v == 'i3':  # a stretch, the arms over the head
            rot(rig, 'upperarm_l', Y, -128); rot(rig, 'upperarm_r', Y, 128); rot(rig, 'lowerarm_l', Y, -30); rot(rig, 'lowerarm_r', Y, 30)
            rot(rig, 'spine_02', X, -6); rot(rig, 'head', X, -12)
        elif v == 'i4':  # the arms folded
            for side, sg in (('l', 1), ('r', -1)):
                rot(rig, 'upperarm_' + side, X, -18); rot(rig, 'upperarm_' + side, Y, 8 * sg); rot(rig, 'lowerarm_' + side, X, -80); rot(rig, 'lowerarm_' + side, Z, -62 * sg)
    elif kind == 'lie':  # on the back, the hips over the origin, the back on the origin plane
        arms_down(rig)
        rot(rig, 'upperarm_l', Y, 8); rot(rig, 'upperarm_r', Y, -8)
        if len(p) > 2 and p[2]:  # one knee up
            rot(rig, 'thigh_r', X, -42); rot(rig, 'calf_r', X, 84); rot(rig, 'foot_r', X, -40)
        rig.rotation_euler = Euler((math.radians(-90), 0, math.radians([0, 90, -90, 180][p[1]])), 'XYZ')
        bpy.context.view_layer.update()
        hip = rig.matrix_world @ rig.pose.bones['pelvis'].head
        rig.location = (-hip.x, -hip.y, -hip.z + 0.14)
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- rendering
def scene_setup():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SAMPLES', 12)); sc.cycles.use_denoising = os.environ.get('DENOISE', '1') == '1'
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.05
    sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 4; sc.cycles.transparent_max_bounces = 16; sc.cycles.filter_width = 1.0
    sc.render.film_transparent = True; sc.render.use_persistent_data = True
    if os.environ.get('THREADS'): sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ['THREADS'])
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth = '32'
    vl = sc.view_layers[0]; vl.use_pass_z = True; vl.use_pass_object_index = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.68, 0.8, 1); bg.inputs[1].default_value = 0.55
    def light(kind, name, energy, rotd, size=None, loc=None):
        L = bpy.data.lights.new(name, kind); L.energy = energy
        if size is not None: L.size = size
        if kind == 'SUN': L.angle = math.radians(12)
        o = bpy.data.objects.new(name, L); o.rotation_euler = Euler(tuple(math.radians(a) for a in rotd), 'XYZ')
        if loc: o.location = loc
        sc.collection.objects.link(o)
    light('SUN', 'key', 2.6, (48, 0, -32))     # from the upper left, in front
    light('SUN', 'fill', 0.7, (65, 0, 60))     # from the right
    light('SUN', 'rim', 1.1, (-55, 0, 160))    # from behind
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    return sc, co


def set_cam(sc, co, cam):
    C = AC.CAMS[cam]; ppm = C['ppm'] * 2; hw, up, dn = C['box']
    if 'el' in C: e = math.radians(C['el']); sy = 1.0
    else: a, b = C['ob']; e = math.atan2(a, b); sy = a / math.sin(e)  # oblique = ortho at e, scaled vertically by sy
    d = Vector((0, math.cos(e), -math.sin(e))); u = Vector((0, math.sin(e), math.cos(e)))
    q = max(1.0, sy)  # a stretched view renders finer, so no row is doubled
    W = int(round(2 * hw * ppm)); H0 = int(round((up + dn) * ppm))
    Wr, Hr = int(round(W * q)), int(round(H0 / sy * q))
    yc = (up - dn) / 2 / sy
    co.location = u * yc - d * 20; co.rotation_euler = Euler((math.pi / 2 - e, 0, 0), 'XYZ')
    sc.render.resolution_x = Wr; sc.render.resolution_y = Hr; sc.render.resolution_percentage = 100
    sc.camera.data.ortho_scale = max(Wr, Hr) / (ppm * q)
    sc.camera.data.clip_start = 1; sc.camera.data.clip_end = 60
    return {'W': W, 'H0': H0, 'D0': 20.0, 'sy': sy}


def read_exr(path):
    inp = oiio.ImageInput.open(path); spec = inp.spec(); px = inp.read_image(format='float'); inp.close()
    names = list(spec.channelnames); px = np.asarray(px).reshape(spec.height, spec.width, len(names))
    ch = lambda *ns: next(px[..., names.index(n)] for n in ns if n in names)
    rgba = np.stack([ch('ViewLayer.Combined.R'), ch('ViewLayer.Combined.G'), ch('ViewLayer.Combined.B'), ch('ViewLayer.Combined.A')], -1)
    return rgba, ch('ViewLayer.Depth.Z'), ch('ViewLayer.IndexOB.X')


def lin2srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def to_cell(rgba, z, idx, geo, cam):
    """2x render -> one pixel each: (RGBA with the code in alpha, depth)"""
    C = AC.CAMS[cam]
    H2, W = geo['H0'], geo['W']
    rows = np.clip(((np.arange(H2) + 0.5) / H2 * rgba.shape[0]).astype(int), 0, rgba.shape[0] - 1)  # oblique: rows to scale
    cols = np.clip(((np.arange(W) + 0.5) / W * rgba.shape[1]).astype(int), 0, rgba.shape[1] - 1)
    rgba, z, idx = rgba[rows][:, cols], z[rows][:, cols], idx[rows][:, cols]
    a = rgba[..., 3]; on = a > 0.5
    yv = np.where(on, geo['D0'] - z, -9)
    col = np.where(a[..., None] > 1e-4, rgba[..., :3] / np.maximum(a[..., None], 1e-4), 0)
    h, w = H2 // 2, W // 2
    yv4 = yv[:h * 2, :w * 2].reshape(h, 2, w, 2).transpose(0, 2, 1, 3).reshape(h, w, 4)
    on4 = on[:h * 2, :w * 2].reshape(h, 2, w, 2).transpose(0, 2, 1, 3).reshape(h, w, 4)
    ix4 = idx[:h * 2, :w * 2].reshape(h, 2, w, 2).transpose(0, 2, 1, 3).reshape(h, w, 4)
    co4 = col[:h * 2, :w * 2].reshape(h, 2, w, 2, 3).transpose(0, 2, 1, 3, 4).reshape(h, w, 4, 3)
    have = on4.sum(-1) >= 2
    near = np.argmax(np.where(on4, yv4, -99), -1)
    reg = np.take_along_axis(ix4, near[..., None], -1)[..., 0].round().astype(int)
    same = on4 & (ix4.round().astype(int) == reg[..., None])
    rgb = (co4 * same[..., None]).sum(2) / np.maximum(same.sum(-1, keepdims=True), 1)
    dz = np.take_along_axis(yv4, near[..., None], -1)[..., 0]
    srgb = lin2srgb(rgb)
    lum = srgb @ np.array([0.3, 0.59, 0.11])
    code = np.vectorize(lambda r: AC.CODES[REG.get(r, 'fix')])(reg) if reg.size else reg
    tinted = (code == AC.CODES['c']) | (code == AC.CODES['hair'])
    out = np.where(tinted[..., None], lum[..., None], srgb)
    img = np.zeros((h, w, 4), np.uint8)
    img[..., :3] = np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)
    img[..., 3] = np.where(have, code, 0).astype(np.uint8)
    # depth: 16 bits (high byte in red, low in green), half a millimetre a step; hair and cloth lie a few mm off the skin,
    # lifted 5 mm so the skin never shows through where they touch
    lift = np.where((code == AC.CODES['hair']) | (code == AC.CODES['c']), 10, 0)
    d16 = np.where(have, np.clip(np.round(32768 + dz * AC.DZ) + lift, 1, 65535), 0).astype(np.uint32)
    dep = np.zeros((h, w, 3), np.uint8); dep[..., 0] = d16 >> 8; dep[..., 1] = d16 & 255
    return img, dep


def save_png(path, arr):
    if arr.ndim == 2: arr = arr[..., None]
    arr = np.ascontiguousarray(arr, np.uint8); ch = arr.shape[2]
    out = oiio.ImageOutput.create(path); out.open(path, oiio.ImageSpec(arr.shape[1], arr.shape[0], ch, 'uint8')); out.write_image(arr); out.close()


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    sex = argv[0] if argv else 'm'; only = set(argv[1:])
    cams = os.environ.get('CAMS', 'p,m,h').split(',')
    os.makedirs(TMP, exist_ok=True)
    bm, rig, objs = build(sex)
    sc, co = scene_setup()
    keys = [k for k, _, _ in AC.parts() if (not only or k in only or k.split('~')[0] in only)]
    allo = [o for L in objs.values() for o in L]
    t0 = time.time(); n = 0
    for cam in cams:
        geo = set_cam(sc, co, cam)
        jobs = {}
        for key in keys:
            for fname, p, turn, hd in AC.frames(cam, key): jobs.setdefault((p, turn, hd), []).append((key, fname))
        for (p, turn, hd), todo in jobs.items():
            pose(rig, p)
            rig.rotation_euler.z += math.radians(hd); bpy.context.view_layer.update()
            for key, fname in todo:
                out = os.path.join(CACHE, f'{key}@{sex}.{cam}{turn}.{AC.frame_index(cam, fname)}')
                if os.path.exists(out + '.png') and not os.environ.get('FORCE'): continue
                show = set(id(o) for o in objs[key])
                for o in allo: o.hide_render = id(o) not in show
                sc.render.filepath = os.path.join(TMP, 'f.exr'); bpy.ops.render.render(write_still=True)
                img, dep = to_cell(*read_exr(os.path.join(TMP, 'f.exr')), geo, cam)
                save_png(out + '.png', img); save_png(out + '_d.png', dep); n += 1
                if n % 50 == 0: print(f'{n} renders, {time.time() - t0:.0f} s, {cam} {key} {fname}', flush=True)
    print('done', sex, n, 'renders', round(time.time() - t0), 's', flush=True)


main()
