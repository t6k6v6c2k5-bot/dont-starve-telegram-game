"""Рендер фигур, досок и сцен. Запуск: python render.py <what> <outdir>
what: pieces | boards | hero | icon"""
import bpy, math, sys, os
from mathutils import Vector
what, OUT = sys.argv[1], sys.argv[2]
QUICK = os.environ.get('QUICK')
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.cycles.samples = 24 if QUICK else 160
    s.cycles.use_denoising = True
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    return s

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return [(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c] + [1]

def mat(name, a, b=None, rough=.32, coat=.8, metal=0, scale=3.0, stretch=(1, 1, 8), bump=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Coat Roughness'].default_value = .08
    p.inputs['Base Color'].default_value = hexc(a)
    if b:
        tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); no = n.new('ShaderNodeTexNoise'); r = n.new('ShaderNodeValToRGB')
        mp.inputs['Scale'].default_value = tuple(scale/s if s > 1 else scale*3 for s in stretch)
        no.inputs['Detail'].default_value = 8; no.inputs['Distortion'].default_value = 1.2
        r.color_ramp.elements[0].color = hexc(a); r.color_ramp.elements[1].color = hexc(b)
        r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68
        l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], no.inputs['Vector'])
        l.new(no.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Base Color'])
    return m

def piece_mat(side):
    if side == 'r': return mat('cherry', '#B3261B', '#7d130f', .28, 1.0)
    return mat('ivory', '#F7D592', '#E5B566', .3, .9) if side == 'w' else mat('ebony', '#4a1f1a', '#2a0f0e', .28, 1.0)
def gold(): return mat('gold', '#E8AE3C', None, .22, .2, 1)
def felt(): return mat('felt', '#1d5a4c', None, .95, 0)

def lathe(profile, m, loc=(0, 0, 0), smooth=True, seg=96):
    """profile: [(r,z)...]; точки соединяются сплайном Катмулла-Рома, None = излом"""
    pts = []; run = []
    def flush():
        if len(run) < 3: pts.extend(run); return
        P = [run[0]]+run+[run[-1]]
        for i in range(1, len(P)-2):
            for t in range(8):
                t /= 8; a, b, c, d = P[i-1:i+3]
                pts.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t**3) for k in (0, 1)))
        pts.append(run[-1])
    for q in profile:
        if q is None: flush(); run = []
        else: run.append(q)
    flush()
    vs, fs = [], []
    for r, z in pts:
        for i in range(seg):
            a = 2*math.pi*i/seg; vs.append((max(r, .0005)*math.cos(a), max(r, .0005)*math.sin(a), z))
    for j in range(len(pts)-1):
        for i in range(seg):
            k = (i+1) % seg; fs.append((j*seg+i, j*seg+k, (j+1)*seg+k, (j+1)*seg+i))
    me = bpy.data.meshes.new('l'); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); o.location = loc
    me.materials.append(m)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(38))
    return o

def sphere(r, loc, m, sc=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=48, ring_count=24)
    o = bpy.context.object; o.scale = sc; o.data.materials.append(m); o.data.shade_smooth(); return o

def box(size, loc, m, bev=.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4
    o.data.materials.append(m); o.data.shade_smooth(); return o

BASE = [(0, 0), (.40, 0), None, (.42, .02), (.43, .07), (.41, .12), None, (.37, .13), (.37, .155), None, (.36, .16), (.33, .22), (.26, .27), None]
def base(k=1.0): return [None if p is None else (p[0]*k, p[1]) for p in BASE]
def ring(r, z, h=.05): return [None, (r*.86, z), (r, z+h*.25), (r, z+h*.75), (r*.86, z+h), None]

def poly(points, m, depth, bevel, loc=(0, 0, 0)):
    """мягкая выдавленная форма по контуру (плоскость XZ)"""
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = depth; cu.bevel_depth = bevel; cu.bevel_resolution = 8; cu.offset = -bevel*.55
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points)-1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = (p[0], p[1], 0); t = 'VECTOR' if len(p) > 2 else 'AUTO'
        bp.handle_left_type = bp.handle_right_type = t
    sp.use_cyclic_u = True; cu.resolution_u = 16
    o = bpy.data.objects.new('p', cu); bpy.context.collection.objects.link(o)
    o.rotation_euler = (math.pi/2, 0, 0); o.location = loc; cu.materials.append(m); return o

def piece(t, side, x=0, y=0, rot=0, s=1.0):
    m = piece_mat(side); before = set(bpy.data.objects)
    if t == 'p':
        lathe(base(.9)+[(.235, .245), (.17, .36), (.125, .5), (.115, .60)]+ring(.21, .60, .055)+[(.12, .655), (.12, .67)], m)
        sphere(.185, (0, 0, .80), m)
    elif t == 'r':
        lathe(base(1)+[(.27, .265), (.225, .40), (.205, .56), (.215, .72)]+ring(.285, .72, .05)+[(.26, .77), (.275, .80), (.285, .83), None, (.285, .99), None, (.20, .99), None, (.20, .88), None, (0, .88)], m)
        # зубцы
        for i in range(6):
            a = math.pi/6+i*math.pi/3
            box((.10, .13, .13), (.245*math.cos(a), .245*math.sin(a), 1.01), m, .018, (0, 0, a))
    elif t == 'b':
        body = lathe(base(.96)+[(.25, .255), (.18, .40), (.135, .58), (.13, .74)]+ring(.235, .74, .05)+ring(.19, .795, .04)+[(.12, .84), (.185, .92), (.20, 1.0), (.165, 1.11), (.09, 1.21), (.035, 1.26)], m)
        sphere(.055, (0, 0, 1.29), m)
        c = box((.035, .6, .34), (.13, 0, 1.17), m, .004, (0, math.radians(36), 0))
        c.hide_render = True
        b = body.modifiers.new('cut', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = c; b.solver = 'EXACT'
    elif t == 'q':
        lathe(base(1.03)+[(.275, .265), (.19, .44), (.14, .66), (.135, .88)]+ring(.25, .88, .05)+ring(.20, .935, .04)+[(.13, .98), (.16, 1.08), (.235, 1.24), None, (.245, 1.26), None, (.19, 1.255), (.10, 1.29), (0, 1.31)], m)
        for i in range(9):
            a = 2*math.pi*i/9+.17; sphere(.045, (.225*math.cos(a), .225*math.sin(a), 1.275), m)
        sphere(.065, (0, 0, 1.36), gold())
    elif t == 'k':
        lathe(base(1.06)+[(.285, .265), (.205, .46), (.155, .70), (.15, .95)]+ring(.265, .95, .05)+ring(.21, 1.005, .04)+[(.145, 1.05), (.165, 1.13), (.225, 1.30), None, (.225, 1.33), (.17, 1.375), (.07, 1.40), (0, 1.41)], m)
        poly([(-.035, -.02, 1), (.035, -.02, 1), (.035, .075, 1), (.10, .068, 1), (.10, .138, 1), (.035, .131, 1), (.045, .215, 1), (-.045, .215, 1), (-.035, .131, 1), (-.10, .138, 1), (-.10, .068, 1), (-.035, .075, 1)], gold(), .018, .014, (0, 0, 1.40))
    elif t == 'n':
        lathe(base(1)+[(.275, .265), (.26, .30)]+ring(.265, .30, .05)+[(0, .35)], m)
        H = [(-.205, .33, 1), (.225, .33, 1), (.235, .46), (.20, .62), (.235, .80), (.225, .98), (.145, 1.13), (.06, 1.20), (.045, 1.315, 1), (-.045, 1.20),
             (-.145, 1.12), (-.235, .985), (-.335, .845), (-.355, .765), (-.315, .70), (-.245, .705), (-.195, .755), (-.095, .765), (-.075, .72), (-.135, .60), (-.215, .47)]
        poly(H, m, .075, .075)
        poly([(.235, .42), (.30, .55), (.265, .68), (.315, .80), (.285, .93), (.255, 1.03), (.17, 1.17), (.085, 1.235), (.10, 1.13), (.18, 1.0), (.19, .80), (.165, .62)], m, .028, .03)
        dk = mat('eye'+side, '#0b0708' if side == 'w' else '#E8AE3C', None, .2, 1)
        for sy in (-1, 1):
            sphere(.024, (-.115, sy*.148, 1.015), dk)
            sphere(.014, (-.300, sy*.135, .815), dk)
            sphere(.10, (.03, sy*.085, .90), m, (1.0, .72, 1.25))
    elif t in 'md':
        def disc(z):
            return lathe([(0, z), (.36, z), None, (.40, z+.015), (.425, z+.05), (.425, z+.13), (.40, z+.165), None, (.375, z+.17), None, (.35, z+.15), (.33, z+.145), (.31, z+.15), None, (.29, z+.168), (.27, z+.168), None, (.25, z+.15), (.235, z+.145), (.22, z+.15), None, (.20, z+.166), (.19, z+.166), None, (.165, z+.145), (.10, z+.14), (0, z+.14)], m)
        disc(0)
        if t == 'd':
            disc(.175)
            cr = [(-.20, -.15, 1), (.20, -.15, 1), (.255, .15, 1), (.115, .04, 1), (0, .215, 1), (-.115, .04, 1), (-.255, .15, 1)]
            o = poly(cr, gold(), .018, .016, (0, 0, .345)); o.rotation_euler = (0, 0, 0)
            for cx, cy in ((-.255, .165), (0, .235), (.255, .165)): sphere(.034, (cx, cy, .36), gold())
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects)-before-{e}: o.parent = e
    e.location = (x, y, 0); e.rotation_euler = (0, 0, rot); e.scale = (s, s, s)
    return e

def area(loc, tgt, size, power, col='#ffffff', sy=None):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = power; d.size = size; d.color = hexc(col)[:3]
    if sy: d.shape = 'RECTANGLE'; d.size_y = sy
    o = bpy.data.objects.new('a', d); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def cam(loc, tgt, ortho=None, lens=50):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.lens = lens
    bpy.context.scene.camera = o; return o

def world(col, st):
    bg = bpy.context.scene.world.node_tree.nodes.get('Background') or bpy.context.scene.world.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = hexc(col); bg.inputs[1].default_value = st

def shot(name, w, h, transparent=False):
    r = bpy.context.scene.render; r.resolution_x = w; r.resolution_y = h; r.film_transparent = transparent
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    r.filepath = os.path.join(OUT, name+'.png'); bpy.ops.render.render(write_still=True)

def studio():
    world('#cfe0e4', .55)
    area((-2.4, -1.6, 3.6), (0, 0, .4), 1.6, 130, '#fff0d8')
    area((2.8, -.6, 1.8), (0, 0, .5), 1.2, 38, '#bfe4ee', 2.2)
    area((.4, 3.0, 2.6), (0, 0, .7), 1.6, 120, '#ffffff', .7)

if what == 'pieces':
    only = sys.argv[3] if len(sys.argv) > 3 else None
    for side in 'wbr':
        for t in ('nqk' if side == 'r' else 'pnbrqkmd'):
            if only and side+t not in only.split(','): continue
            s = reset(); studio(); e = piece(t, side)
            if t not in 'md': e.scale = (1.24, 1.24, 1)
            bpy.ops.mesh.primitive_plane_add(size=6); bpy.context.object.is_shadow_catcher = True
            if t in 'md':
                el = math.radians(62); tz = .10 if t == 'm' else .16; osc = .97
            else:
                el = math.radians(27); tz = .70; osc = 1.80
            d = 8; cam((0, -d*math.cos(el), tz+d*math.sin(el)), (0, 0, tz), osc)
            shot(side+t, 320, 320, True)

FLAT = []
def board(n, light, dark, frame, ext=.55, th=.30):
    fl = bool(FLAT); lm = mat('lsq', light[0], light[1], .8 if fl else .34, 0 if fl else .7, 0, 1.6, (1, 9, 1)); dm = mat('dsq', dark[0], dark[1], .8 if fl else .34, 0 if fl else .7, 0, 1.6, (9, 1, 1))
    for r in range(n):
        for c in range(n):
            o = box((.994, .994, .1), (c-n/2+.5, n/2-.5-r, -.05), dm if (r+c) % 2 else lm, .008)
            o.data.transform(__import__('mathutils').Matrix.Translation((((r*7+c*13) % 11)*3.1, ((r*5+c*3) % 7)*4.3, 0)))
            o.location.x -= ((r*7+c*13) % 11)*3.1; o.location.y -= ((r*5+c*3) % 7)*4.3
    if frame:
        fm = mat('frame', frame[0], frame[1], .3, 1, 0, 1.2, (9, 9, 1)); L = n+2*ext
        for sg in (-1, 1):
            box((L, ext, th), (0, sg*(n/2+ext/2+.003), -th/2+.03), fm, .05)
            box((ext, n+.004, th), (sg*(n/2+ext/2+.003), 0, -th/2+.03), fm, .05)
        g = gold(); q = n/2+.09
        for sg in (-1, 1):
            box((2*q, .022, .02), (0, sg*q, .028), g, .003); box((.022, 2*q, .02), (sg*q, 0, .028), g, .003)

THEMES = {'lak': (('#EFD3A2', '#DDB67C'), ('#A8583A', '#7F3B27')),
          'club': (('#F1EAD2', '#E2D7B4'), ('#4E8A6B', '#386E53')),
          'more': (('#E6EDEE', '#C9D8DC'), ('#4F86A0', '#366A85'))}
if what == 'boards':
    for k, (l, d) in THEMES.items():
        for n in (8, 10):
            if len(sys.argv) > 3 and f'{k}-{n}' not in sys.argv[3].split(','): continue
            s = reset(); world('#ffffff', .62); s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
            area((-n*.7, n*.9, n*1.1), (0, 0, 0), n*2.5, 13*n*n, '#fff3df')
            FLAT.append(1)
            board(n, l, d, None); cam((0, 0, 20), (0, 0, 0), n); shot(f'board-{k}-{n}', 1120, 1120)

HERO_CH = {'c8': 'br', 'e8': 'bk', 'd7': 'bq', 'f7': 'bp', 'g7': 'bp', 'c6': 'bn', 'd5': 'bp', 'b4': 'bb', 'd4': 'wp', 'c3': 'wn', 'f3': 'wn', 'c4': 'wb', 'e2': 'wq', 'g1': 'wk', 'f2': 'wp', 'g2': 'wp', 'h2': 'wp', 'd1': 'wr', 'a2': 'wp', 'b2': 'wp', 'a7': 'bp', 'h7': 'bp'}
HERO_DR = {'b8': 'bm', 'd8': 'bm', 'f8': 'bm', 'a7': 'bm', 'e7': 'bm', 'g7': 'bm', 'b6': 'bm', 'd6': 'bm', 'h6': 'bm', 'c5': 'bm', 'g5': 'wd', 'd4': 'wm', 'f4': 'wm', 'c3': 'wm', 'e3': 'wm', 'g3': 'wm', 'b2': 'wm', 'f2': 'wm', 'h2': 'wm', 'c1': 'wm', 'e1': 'wm', 'g1': 'wm', 'b4': 'bd'}
def hero_scene(kind):
    s = reset(); world('#1c5560', .9)
    area((-6, 1, 8), (0, 0, 0), 3, 1500, '#ffe6bd'); area((6, 5, 5), (0, 0, 0), 4, 700, '#8fdbe8'); area((2, -8, 5), (0, 0, 0), 5, 260, '#ffffff')
    l, d = THEMES['lak']; board(8, l, d, ('#5A2018', '#3A120F'))
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.27)); bpy.context.object.data.materials.append(mat('table', '#0F3B43', None, .55, .15))
    for sq, p in (HERO_CH if kind == 'chess' else HERO_DR).items():
        x = ord(sq[0])-97-3.5; y = int(sq[1])-4.5
        piece(p[1], p[0], x, y, (-.5 if p[0] == 'w' else -2.4) if p[1] == 'n' else 0, 1.0).scale = (1.1, 1.1, 1.12)
TEX = os.environ.get('TEX', '')
def card(c, x, y, z=.01, rz=0, tilt=0, s=2.05):
    pts = []; w, h, r = .5, .71, .058
    for cx, cy, a0 in ((w-r, h-r, 0), (-w+r, h-r, 90), (-w+r, -h+r, 180), (w-r, -h+r, 270)):
        for k in range(9): a = math.radians(a0+k*11.25); pts.append((cx+r*math.cos(a), cy+r*math.sin(a), 0))
    me = bpy.data.meshes.new('cd'); me.from_pydata(pts, [], [tuple(range(len(pts)))]); uv = me.uv_layers.new()
    for i, l_ in enumerate(me.loops): v = pts[l_.vertex_index]; uv.data[i].uv = ((v[0]+w)*.988+.006, (v[1]+h)/(2*h)*.988+.006)
    o = bpy.data.objects.new('cd', me); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.rotation_mode = 'XYZ'
    from mathutils import Matrix
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((s, s, s, 1))
    m = bpy.data.materials.get(f'card{c}')
    if not m:
        m = bpy.data.materials.new(f'card{c}'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
        p = next(q for q in n if q.type == 'BSDF_PRINCIPLED'); i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{TEX}/{c}.png')
        l.new(i.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .75; p.inputs['Specular IOR Level'].default_value = .12; p.inputs['Coat Weight'].default_value = 0
    o.data.materials.append(m)
    so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .008; so.offset = -1
    return o
def cards_scene():
    s = reset(); world('#1c5560', .9)
    area((-6, 1, 8), (0, 0, 0), 3, 1500, '#ffe6bd'); area((6, 5, 5), (0, 0, 0), 4, 700, '#8fdbe8'); area((2, -8, 5), (0, 0, 0), 5, 520, '#fff4e2')
    l, d = THEMES['lak']; board(8, l, d, ('#5A2018', '#3A120F'))
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.27)); bpy.context.object.data.materials.append(mat('table', '#0F3B43', None, .55, .15))
    card(20, -1.9, 2.55, .02, math.pi/2-.05)
    for k in range(16): card(-1, -2.75+.004*k, 2.5+.003*(k % 3), .04+k*.022, .04*math.sin(k*2.1)+.03)
    card(5, -.55, 1.0, .05, .08); card(8, -.2, .55, .09, -.16)
    card(30, 2.15, 1.35, .02, -.05); card(33, 2.5, .9, .05, -.24)
    piece('d', 'b', 3.35, 3.1, 0, 1.0); piece('p', 'w', .55, 3.3, 0, 1.05)
    fan = [18, 24, 25, 37, 50, 12]
    tl = .95; piv = Vector((.45, -4.25, -1.38))
    for k, c in enumerate(fan):
        a = (2.5-k)*.2; R = 3.0; u, v = -R*math.sin(a), R*math.cos(a)
        card(c, piv.x+u, piv.y+v*math.cos(tl)-k*.02*math.sin(tl), piv.z+v*math.sin(tl)+k*.02*math.cos(tl), a, tl, 1.5)
if what == 'hero':
    for kind in (sys.argv[3].split(',') if len(sys.argv) > 3 else ('chess', 'checkers', 'cards')):
        if kind == 'cards':
            cards_scene(); c = cam((2.9, -8.6, 5.0), (.15, -1.0, .15), None, 48); c.data.dof.use_dof = True; c.data.dof.focus_distance = 7.0; c.data.dof.aperture_fstop = 1.6
            shot('hero-cards', 1200, 1000); continue
        hero_scene(kind); c = cam((2.9, -8.6, 5.0), (.15, -1.0, .15), None, 48)
        c.data.dof.use_dof = True; c.data.dof.focus_distance = (Vector((2.9, -8.6, 5.0))-Vector((.4, -2.4, .4))).length; c.data.dof.aperture_fstop = .9
        shot('hero-'+kind, 1200, 1000)
if what == 'icon':
    s = reset(); world('#1c5560', .9)
    area((-3, -2, 5), (0, 0, .4), 2, 420, '#ffe6bd'); area((3, 2, 3), (0, 0, .4), 2, 160, '#8fdbe8')
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(mat('table', '#14505A', None, .5, .2))
    piece('d', 'b', .33, -.38, 0, .95); piece('q', 'w', -.22, .18, 0, 1.0)
    cam((0, -6, 3.1), (.03, 0, .55), None, 105); shot('icon', 640, 640)
