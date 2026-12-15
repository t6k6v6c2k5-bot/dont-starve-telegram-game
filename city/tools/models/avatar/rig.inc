# The rig of the player avatars (tools/build_avatar.py). Every part (hair, a jacket, boots...) is its own model built
# on these bones, so all parts of one pose line up and can be layered by depth in the game.
# The build puts in front: _f (walk phase 0..1), _w (1 walking, 0 standing), _wr (right arm raised for a wave, 0..1),
# _wy (the waving forearm's sway, degrees), _fv (1 for the walk frames seen from the front / the back: the sideways
# parts of the walk are drawn bigger there, the stride itself runs into the screen).
# Z-up metres, feet on z=0 around x=y=0, the person FACES -Y. Material names: '<region>_<texture>_<shine>' where
# region = c (the part's colour), c2 (the same, darker), skin, hair, fix (keeps its colour).
_s = sin(2 * pi * _f) * _w
_c = cos(2 * pi * _f) * _w
_L1 = 0.40
_L2 = 0.38
# legs: swing la (- = forward), knee bend lk on the swinging leg, the thigh lt comes forward as the knee bends (the foot lifts)
def la(s) = s * 28 * _s
def lk(s) = 50 * max(0, -s * _c) + 4
def lt(s) = la(s) - 0.4 * (lk(s) - 4) * _w
# the hips drop as the legs spread so the lower foot stays on the ground (the bob: highest at the passing pose)
def _drop(s) = _L1 * cos(rad(lt(s))) + _L2 * cos(rad(lt(s) + lk(s)))
_bob = _L1 + _L2 * cos(rad(4)) - max(_drop(-1), _drop(1))
_hz = 0.84 + _bob
# the hips shift over the standing foot, the upper body leans with them and its shoulders turn against the hips
_wsx = (0.03 + 0.03 * _fv) * _c
_roll = (2.5 + 1.5 * _fv) * _c
_yaw = -7 * _s
_lean = deg(atan(_wsx / _hz))
# the upper body (every part but the legs and shoes, applied by build_avatar.py)
def _up(m) = m | rot(0, 0, _yaw) | move(0, 0, -_hz) | rot(0, _roll, 0) | move(_wsx, 0, _hz)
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
# a leg leans about its foot so the hip follows the sideways shift
def hip(m, s) = m | move(s * _hx, 0, _hz) | move(-s * _hx, 0, 0) | rot(0, _lean, 0) | move(s * _hx, 0, 0)
def thigh(m, s) = hip(m | rot(lt(s), 0, 0), s)
def shin(m, s) = hip(m | rot(lk(s), 0, 0) | move(0, 0, -_L1) | rot(lt(s), 0, 0), s)
def foot(m, s) = hip(m | rot(-(lt(s) + lk(s)) * 0.8, 0, 0) | move(0, 0, -_L2) | rot(lk(s), 0, 0) | move(0, 0, -_L1) | rot(lt(s), 0, 0), s)
# arms swing against the legs, the swinging hand keeps a little out from the body (it shows from the front and the
# back), the elbow bends more on the forward swing
def aa(s) = -s * 27 * _s
def ao(s) = -s * 13 - s * (9 + 9 * _fv) * abs(_s) - max(0, s) * 138 * _wr
def ae(s) = 30 + 8 * _w + 0.5 * _w * max(0, -aa(s)) - max(0, s) * 20 * _wr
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

# a section turned by t degrees about the vertical
def rotp(P, t) = [(x * cos(rad(t)) - y * sin(rad(t)), x * sin(rad(t)) + y * cos(rad(t))) for x, y in P]
# a torso from the hem (z0) to the neck: half-width w, half-depth d at the chest, flare fl at the hem (1 = straight)
# (a flared hem, a coat's, turns with the legs while walking and stands off them front and back)
def torso(z0, w, d, fl, n, k=0.0) = loft([(z0, rotp(tsec(w * fl, d * fl * (1 + 0.3 * _w * clamp((fl - 1.05) * 5, 0, 1))), 16 * _s * clamp((fl - 1.05) * 5, 0, 1))), (min(z0 + 0.05, _hz - 0.02), tsec(w * (fl * 0.75 + 0.22), d * (fl * 0.75 + 0.22))), (_hz + 0.13, tsec(w * 0.87, d * 0.9)), (_hz + 0.3, tsec(w * 0.98, d * 1.04, dy=-0.01)), (_sz - 0.06, tsec(w * 1.0, d * 0.96)), (_sz + 0.0, tsec(w * 0.97, d * 0.9)), (_sz + 0.05, tsec(w * 0.78, d * 0.74)), (_sz + 0.08, tsec(w * 0.44, d * 0.56)), (_sz + 0.095, ell(0.068 + k, 0.064 + k))]) | subsurf(levels=1) | smooth(80) | mat(n, color=(0.7, 0.7, 0.7))
