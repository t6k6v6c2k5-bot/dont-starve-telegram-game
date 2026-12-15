# The shared rig of the street people (tools/models/person_*.sculta). tools/build_people.py puts this in front of
# every person model, after the frame's _f (walk phase 0..1) and _w (1 walking, 0 standing still).
# Conventions: Z-up metres, the feet on z=0 around x=y=0, the person FACES -Y (towards the viewer, 'down').
# A list of meshes is only a part when wrapped: legs = union([leg(..), leg(..)]).
# Material names '<region>_<texture>_<anything>' (see build_people.py): region = what the game may recolour
# (coat, coat2, hat, legs, acc, hair, skin, hue = colour-print hue shift, fix = keep), texture = the cloth pattern.
_s = sin(2 * pi * _f) * _w
_c = cos(2 * pi * _f) * _w
# the hips need no bob of their own: build_people.py stands every walk frame on its lowest foot, so the body drops as
# the legs spread and rises at the passing pose (models still add _bob, kept at 0)
_bob = 0
_G = 1.4             # stride gain on the models' own swing amplitudes (_A): the sprites are small, the walk must read
# _fv = 1 for the frames seen from the front / the back (build_people.py): there the stride runs into the screen and
# hardly shows, so the sideways parts of the walk are drawn bigger
_sx = (0.03 + 0.03 * _fv) * _c   # the hips shift over the standing foot (sideways, metres)
_roll = (2.5 + 1.5 * _fv) * _c   # ... and the upper body leans with them (deg)
_yaw = -7 * _s       # the shoulders turn against the hips: the forward arm's shoulder comes forward
# the upper body (every part but the legs, applied by build_people.py after the model): turn, lean about the hips, shift
def _up(m, hz) = m | rot(0, 0, _yaw) | move(0, 0, -hz) | rot(0, _roll, 0) | move(_sx, 0, hz)

# poses (the act sheet: sitting, waving, talking, a phone, a cigarette, a shovel, feeding the pigeons). build_people.py
# sets them before this file: _sit (0/1: thighs forward, shins down), per arm a weight (_rk right = the x<0 arm, _lk left)
# and the swing / outward spread / elbow bend that replace the model's own (_ra _ro _re, _la _lo _le), and what the
# right hand holds (_kph phone, _ksh shovel, _kcg cigarette). All 0 for the walk sheet.
def _sd(x) = clamp(x * 1000, -1, 1)
def _pk(x) = (_rk * (1 - _sd(x)) + _lk * (1 + _sd(x))) / 2
def _bl(x, v, rv, lv) = v * (1 - _pk(x)) + (rv * (1 - _sd(x)) + lv * (1 + _sd(x))) / 2 * _pk(x)
def _kz(k) = max(k, 0.001)
def _hold(x, k) = _kz(k * (1 - _sd(x)) / 2)
def hprops(x, L2, r) = union([box(0.07, 0.025, 0.13, at=(0, -r * 1.1, -L2 - r * 0.5)) | scale(_hold(x, _kph), _hold(x, _kph), _hold(x, _kph)) | mat("fix_phone", color=(0.1, 0.11, 0.14)), union([box(0.06, 0.06, 1.0, at=(0, 0, -L2 - 0.4)) | mat("fix_handle", color=(0.55, 0.4, 0.25)), box(0.32, 0.2, 0.3, at=(0, -0.03, -L2 - 1.0)) | mat("fix_blade", color=(0.25, 0.38, 0.6)), box(0.3, 0.18, 0.08, at=(0, -0.03, -L2 - 0.83)) | mat("fix_snow", color=(0.95, 0.97, 1.0))]) | scale(_hold(x, _ksh), _hold(x, _ksh), _hold(x, _ksh)), box(0.03, 0.1, 0.03, at=(0, -r - 0.05, -L2 - r * 0.4)) | scale(_hold(x, _kcg), _hold(x, _kcg), _hold(x, _kcg)) | mat("fix_cig", color=(0.95, 0.93, 0.9))])

# an ellipse section for loft()
def ell(rx, ry, n=16, dy=0) = [(rx * cos(2 * pi * i / n), ry * sin(2 * pi * i / n) + dy) for i in range(n)]

# a leg hanging from the hip at (x, 0, hz): thigh L1, shin L2, radius r; swing a (deg, - = forward), knee bend k (deg)
# while walking the swinging leg's thigh comes forward as its knee bends (the foot lifts), and the leg leans about its
# foot so the hip follows the sideways shift (_sx)
def leg(x, hz, L1, L2, r, a0, k0, n, c, bn, bc, bh=0.11) = union([cone(r * 0.82, r, L1 + 0.02, z0=-L1 - 0.02) | mat(n, color=c), cone(r * 0.72, r * 0.84, L2, z0=-L2) | rot(k0 * (1 - _sit) + 86 * _sit, 0, 0) | move(0, 0, -L1) | mat(n, color=c), box(r * 2.1, r * 3.3, bh, at=(0, -r * 0.65, -L2 + bh / 2)) | rot(k0 * (1 - _sit) + 86 * _sit, 0, 0) | move(0, 0, -L1) | mat(bn, color=bc)]) | rot((a0 - 0.6 * (k0 - 4) * _w) * (1 - _sit) - 86 * _sit, 0, 0) | move(x, 0, hz) | move(-x, 0, 0) | rot(0, deg(atan(_sx / hz)), 0) | move(x, 0, 0)

# the extra arm swing of the walk, opposite to the leg on the same side; not for an arm that holds something (bent elbow)
def _aw(x, e) = -_sd(x) * 9 * _s * clamp((40 - e) / 20, 0, 1)
# ... and the swinging hand keeps a little out from the body, so it shows from the front and the back
def _ao(x, e) = -_sd(x) * (9 + 9 * _fv) * abs(_s) * clamp((40 - e) / 20, 0, 1)
# an arm from the shoulder at (x, 0, sz): upper L1, forearm L2 (bent forward by e deg), radius r, a mitten; swing a, spread o
def arm(x, sz, L1, L2, r, a, n, c, hn, hc, e=18, o=0) = union([cone(r * 0.85, r, L1 + 0.02, z0=-L1 - 0.02) | mat(n, color=c), cone(r * 0.75, r * 0.85, L2, z0=-L2) | rot(-_bl(x, e + 0.5 * _w * max(0, -(a + _aw(x, e))), _re, _le), 0, 0) | move(0, 0, -L1) | mat(n, color=c), sphere(r * 0.95, segs=10) | scale(0.9, 1, 1.15) | move(0, 0, -L2 - r * 0.6) | rot(-_bl(x, e + 0.5 * _w * max(0, -(a + _aw(x, e))), _re, _le), 0, 0) | move(0, 0, -L1) | mat(hn, color=hc), hprops(x, L2, r) | rot(-_bl(x, e + 0.5 * _w * max(0, -(a + _aw(x, e))), _re, _le), 0, 0) | move(0, 0, -L1)]) | rot(_bl(x, a + _aw(x, e), _ra, _la), 0, 0) | rot(0, _bl(x, o + _ao(x, e), _ro, -_lo), 0) | move(x, 0, sz)

# a head: centre z, radius r; eyes and a nose on the -y side
def face(z, r, sk) = union([sphere(r, segs=16) | scale(0.95, 1, 1.05) | move(0, 0, z) | mat("skin_x", color=sk), sphere(r * 0.2, segs=8) | move(0, -r * 0.95, z - r * 0.1) | mat("skin_x", color=sk)])
def eyes(z, r) = [box(r * 0.26, r * 0.3, r * 0.3, at=(d * r * 0.38, -r * 0.84, z + r * 0.1)) for d in [-1, 1]] | mat("fix_eye", color=(0.12, 0.09, 0.09))

# the standard walk: legs swing +-A (times the gain, at most 32 deg), knees bend on the forward swing (at most 62 deg),
# arms swing opposite
def lega(A) = -clamp(A * _G, -32, 32) * _s
def legk(K, side) = min(K * 2, 62) * max(0, side * _c) + 4

# hair: the back and the crown of the head (fr: how far down the forehead; back: how far round to the front)
def hair(z, r, n, c, fr=0.45, back=0.15, k=1.08) = union([sphere(r * k, segs=16) | intersect(box(1, 1, 1, at=(0, 0.5 - r * back, 0))), sphere(r * k, segs=16) | intersect(box(1, 1, 1, at=(0, 0, 0.5 + r * fr)))]) | move(0, 0, z) | mat(n, color=c)
# long hair down the back
def hairlong(z, r, L, n, c) = box(r * 1.7, r * 0.7, L, at=(0, r * 0.55, z - L / 2)) | mat(n, color=c)
def neck(z, r, n, c) = cyl(r, 0.12, segs=12, z0=z) | mat(n, color=c)

# a body from the hips (z0) up to the shoulders (z1): half-width w, half-depth d; belly b pushes the front out
def torso(z0, z1, w, d, n, c, b=0) = loft([(z0, ell(w * 0.9, d * 0.95)), (z0 + (z1 - z0) * 0.3, ell(w * 0.92, d + b * 0.7, dy=-b * 0.5)), (z0 + (z1 - z0) * 0.6, ell(w, d + b * 0.4, dy=-b * 0.3)), (z1 - 0.04, ell(w * 0.96, d * 0.95)), (z1 + 0.05, ell(w * 0.55, d * 0.7))]) | mat(n, color=c)
# a coat or a skirt from the hem (z0, flared by f) up to the waist (z1)
# walking, the hem turns with the legs (the forward leg's side comes forward) and opens front to back with the stride
def ellr(rx, ry, t, n=16) = [(rx * cos(2 * pi * i / n) * cos(rad(t)) - ry * sin(2 * pi * i / n) * sin(rad(t)), rx * cos(2 * pi * i / n) * sin(rad(t)) + ry * sin(2 * pi * i / n) * cos(rad(t))) for i in range(n)]
def skirt(z0, z1, w, d, f, n, c) = loft([(z0, ellr(w * f, d * f * (1 + 0.3 * abs(_s)), 16 * _s)), (z1, ell(w, d))]) | mat(n, color=c)

# hats (z: the head centre, r: the head radius)
def beanie(z, r, n, c, h=1.0) = revolve([(r * 1.1, z + r * 0.2), (r * 1.12, z + r * 0.55), (r * 0.98, z + r * 0.95 * h), (r * 0.55, z + r * 1.2 * h), (0, z + r * 1.27 * h)], segs=16) | mat(n, color=c)
def pompom(z, r, n, c) = sphere(r * 0.38, segs=10, at=(0, 0, z + r * 1.35)) | mat(n, color=c)
def ushanka(z, r, n, c) = union([cyl(r * 1.22, r * 0.75, segs=16, z0=z + r * 0.35), sphere(r * 1.2, segs=16) | scale(1, 1, 0.45) | move(0, 0, z + r * 1.05), box(r * 0.3, r * 1.3, r * 1.15, at=(-r * 1.08, 0.01, z - r * 0.05)), box(r * 0.3, r * 1.3, r * 1.15, at=(r * 1.08, 0.01, z - r * 0.05)), box(r * 2.2, r * 0.35, r * 0.5, at=(0, -r * 1.08, z + r * 0.6))]) | mat(n, color=c)
def furhat(z, r, n, c, h=0.75) = union([cyl(r * 1.28, r * h, segs=16, z0=z + r * 0.3), sphere(r * 1.28, segs=16) | scale(1, 1, 0.3) | move(0, 0, z + r * (0.3 + h))]) | mat(n, color=c)
def flatcap(z, r, n, c) = union([sphere(r * 1.12, segs=16) | scale(1.02, 1.12, 0.55) | move(0, 0.01, z + r * 0.62), box(r * 1.4, r * 0.75, r * 0.1, at=(0, -r * 1.2, z + r * 0.45)) | rot(-8, 0, 0)]) | mat(n, color=c)
def hardhat(z, r, n, c) = union([sphere(r * 1.15, segs=16) | intersect(box(1, 1, 1, at=(0, 0, 0.5))) | scale(1, 1.05, 1.0) | move(0, 0, z + r * 0.35), cyl(r * 1.35, r * 0.1, segs=16, z0=z + r * 0.3) | scale(1, 1.15, 1), box(r * 0.25, r * 2.4, r * 0.22, at=(0, 0, z + r * 1.4))]) | mat(n, color=c)
def scarfhead(z, r, n, c) = union([sphere(r * 1.13, segs=16) | cut(box(1, 1, r * 1.25, at=(0, -0.5 - r * 0.4, -r * 0.12))), box(r * 1.4, r * 0.5, r * 0.9, at=(0, r * 0.72, -r * 1.0)), sphere(r * 0.3, segs=8, at=(0, -r * 0.75, -r * 1.0))]) | move(0, 0, z) | mat(n, color=c)
def hood(z, r, n, c, k=1.25) = sphere(r * k, segs=16) | scale(1, 1.08, 1) | cut(box(1, 1, r * 1.55, at=(0, -0.5 - r * 0.42, -r * 0.18))) | move(0, r * 0.08, z) | mat(n, color=c)
# a scarf round the neck (z) with one end hanging at the front
def scarf(z, rr, n, c, end=0.3) = union([torus(rr, 0.04, segs=16, rings=8) | scale(1, 0.85, 1.4) | move(0, 0, z), box(0.09, 0.05, end, at=(0.06, -rr * 0.85 - 0.02, z - end / 2))]) | mat(n, color=c)

# something hanging from the hand of an arm (as arm(): x, sz, length L to the hand, swing a): a bag, a briefcase
def carry(x, sz, L, a, w, d, h, n, c) = union([box(w, d, h, at=(0, 0, -L - h / 2 - 0.02)), box(0.02, 0.02, 0.08, at=(0, 0, -L - 0.01))]) | scale(_kz(1 - _pk(x)), _kz(1 - _pk(x)), _kz(1 - _pk(x))) | rot(a + _aw(x, 0), 0, 0) | move(x, 0, sz) | mat(n, color=c)
