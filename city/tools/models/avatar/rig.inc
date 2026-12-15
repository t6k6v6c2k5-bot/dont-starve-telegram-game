# The rig of the player avatars (tools/build_avatar.py). Every part (hair, a jacket, boots...) is its own model built
# on these bones, so all parts of one pose line up and can be layered by depth in the game.
# The build puts in front: _f (walk phase 0..1), _w (1 walking, 0 standing), _wr (right arm raised for a wave, 0..1),
# _wy (the waving forearm's sway, degrees).
# Z-up metres, feet on z=0 around x=y=0, the person FACES -Y. Material names: '<region>_<texture>_<shine>' where
# region = c (the part's colour), c2 (the same, darker), skin, hair, fix (keeps its colour).
_s = sin(2 * pi * _f) * _w
_c = cos(2 * pi * _f) * _w
_bob = 0.022 * (1 - abs(_s)) * _w
_hz = 0.84 + _bob
_L1 = 0.40
_L2 = 0.38
_hx = 0.094
_sz = _hz + 0.49
_sx = 0.205
_U1 = 0.26
_U2 = 0.24
_hd = _hz + 0.8
_R = 0.145

# an ellipse section for loft(); dy shifts it front/back
def ell(rx, ry, n=28, dy=0) = [(rx * cos(2 * pi * i / n), ry * sin(2 * pi * i / n) + dy) for i in range(n)]
# a section that is flatter at the back (a torso)
def tsec(rx, ry, n=32, dy=0, fb=0.9) = [(rx * cos(2 * pi * i / n), ry * sin(2 * pi * i / n) * (1 - (1 - fb) * max(0, sin(2 * pi * i / n))) + dy) for i in range(n)]

# ---- bones: side s = -1 left (x<0), +1 right
def la(s) = s * 24 * _s
def lk(s) = 30 * max(0, -s * _c) + 4
def thigh(m, s) = m | rot(la(s), 0, 0) | move(s * _hx, 0, _hz)
def shin(m, s) = m | rot(lk(s), 0, 0) | move(0, 0, -_L1) | rot(la(s), 0, 0) | move(s * _hx, 0, _hz)
def foot(m, s) = m | rot(-(la(s) + lk(s)) * 0.8, 0, 0) | move(0, 0, -_L2) | rot(lk(s), 0, 0) | move(0, 0, -_L1) | rot(la(s), 0, 0) | move(s * _hx, 0, _hz)
def aa(s) = -s * 20 * _s
def ao(s) = -s * 13 - max(0, s) * 138 * _wr
def ae(s) = 30 + 8 * _w - max(0, s) * 20 * _wr
def ay(s) = max(0, s) * _wy
def upper(m, s) = m | rot(aa(s), 0, 0) | rot(0, ao(s), 0) | move(s * _sx, 0, _sz)
def fore(m, s) = upper(m | rot(-ae(s), 0, 0) | rot(0, ay(s), 0) | move(0, 0, -_U1), s)
def hand(m, s) = fore(m | move(0, 0, -_U2), s)
def head(m) = m | move(0, 0, _hd)

# ---- building blocks
# a round limb piece along -z from 0 to -L, radius r0 at the top, r1 at the bottom, with rounded ends
def limb(r0, r1, L, n=24) = union([cone(r0, r1, L, segs=n, z0=-L), sphere(r0, segs=n, rings=12), sphere(r1, segs=n, rings=12, at=(0, 0, -L))])
# a sleeve: upper arm + elbow + forearm (both arms), radius r (thick: puffy), cuff ring of radius rc at the wrist
def sleeves(r, n, L2=0.215) = union([upper(union([limb(r * 0.95, r * 0.86, _U1, 26) | move(-s * 0.006, 0, -0.012), sphere(r * 0.98, segs=26, rings=14) | scale(1, 1.05, 1.25) | move(0, 0.004, -_U1 * 0.36)]), s) for s in [-1, 1]] + [fore(union([limb(r * 0.86, r * 0.9, L2, 26), torus(r * 0.82, r * 0.12, segs=26, rings=8) | rot(18, 0, 0) | move(0, -0.006, -0.012)]), s) for s in [-1, 1]]) | smooth(70) | mat(n, color=(0.7, 0.7, 0.7))
def cuffs(r, L2, n, h=0.04) = union([fore(cyl(r, h, segs=26, z0=-L2 - h * 0.5), s) for s in [-1, 1]]) | mat(n, color=(0.7, 0.7, 0.7))
def ridges(r, n) = union([upper(torus(r * 1.02, r * 0.16, segs=26, rings=8) | move(0, 0, -_U1 * (j % 4 + 0.5) / 4), j // 4 * 2 - 1) for j in range(8)] + [fore(torus(r * 0.92, r * 0.15, segs=26, rings=8) | move(0, 0, -0.2 * (j % 3 + 0.6) / 3), j // 3 * 2 - 1) for j in range(6)]) | mat(n, color=(0.7, 0.7, 0.7))

# a torso from the hem (z0) to the neck: half-width w, half-depth d at the chest, flare fl at the hem (1 = straight)
def torso(z0, w, d, fl, n, k=0.0) = loft([(z0, tsec(w * fl, d * fl)), (min(z0 + 0.05, _hz - 0.02), tsec(w * (fl * 0.75 + 0.22), d * (fl * 0.75 + 0.22))), (_hz + 0.13, tsec(w * 0.87, d * 0.9)), (_hz + 0.3, tsec(w * 0.98, d * 1.04, dy=-0.01)), (_sz - 0.06, tsec(w * 1.0, d * 0.96)), (_sz + 0.0, tsec(w * 0.97, d * 0.9)), (_sz + 0.05, tsec(w * 0.78, d * 0.74)), (_sz + 0.08, tsec(w * 0.44, d * 0.56)), (_sz + 0.095, ell(0.068 + k, 0.064 + k))]) | subsurf(levels=1) | smooth(80) | mat(n, color=(0.7, 0.7, 0.7))
