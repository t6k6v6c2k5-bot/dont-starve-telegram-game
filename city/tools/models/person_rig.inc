# The shared rig of the street people (tools/models/person_*.sculta). tools/build_people.py puts this in front of
# every person model, after the frame's _f (walk phase 0..1) and _w (1 walking, 0 standing still).
# Conventions: Z-up metres, the feet on z=0 around x=y=0, the person FACES -Y (towards the viewer, 'down').
# A list of meshes is only a part when wrapped: legs = union([leg(..), leg(..)]).
# Material names '<region>_<texture>_<anything>' (see build_people.py): region = what the game may recolour
# (coat, coat2, hat, legs, acc, hair, skin, hue = colour-print hue shift, fix = keep), texture = the cloth pattern.
_s = sin(2 * pi * _f) * _w
_c = cos(2 * pi * _f) * _w
_bob = 0.025 * (1 - abs(_s)) * _w

# an ellipse section for loft()
def ell(rx, ry, n=16, dy=0) = [(rx * cos(2 * pi * i / n), ry * sin(2 * pi * i / n) + dy) for i in range(n)]

# a leg hanging from the hip at (x, 0, hz): thigh L1, shin L2, radius r; swing a (deg, - = forward), knee bend k (deg)
def leg(x, hz, L1, L2, r, a, k, n, c, bn, bc, bh=0.11) = union([cone(r * 0.82, r, L1 + 0.02, z0=-L1 - 0.02) | mat(n, color=c), cone(r * 0.72, r * 0.84, L2, z0=-L2) | rot(k, 0, 0) | move(0, 0, -L1) | mat(n, color=c), box(r * 2.1, r * 3.3, bh, at=(0, -r * 0.65, -L2 + bh / 2)) | rot(k, 0, 0) | move(0, 0, -L1) | mat(bn, color=bc)]) | rot(a, 0, 0) | move(x, 0, hz)

# an arm from the shoulder at (x, 0, sz): upper L1, forearm L2 (bent forward by e deg), radius r, a mitten; swing a, spread o
def arm(x, sz, L1, L2, r, a, n, c, hn, hc, e=18, o=0) = union([cone(r * 0.85, r, L1 + 0.02, z0=-L1 - 0.02) | mat(n, color=c), cone(r * 0.75, r * 0.85, L2, z0=-L2) | rot(-e, 0, 0) | move(0, 0, -L1) | mat(n, color=c), sphere(r * 0.95, segs=10) | scale(0.9, 1, 1.15) | move(0, 0, -L2 - r * 0.6) | rot(-e, 0, 0) | move(0, 0, -L1) | mat(hn, color=hc)]) | rot(a, o, 0) | move(x, 0, sz)

# a head: centre z, radius r; eyes and a nose on the -y side
def face(z, r, sk) = union([sphere(r, segs=16) | scale(0.95, 1, 1.05) | move(0, 0, z) | mat("skin_x", color=sk), sphere(r * 0.2, segs=8) | move(0, -r * 0.95, z - r * 0.1) | mat("skin_x", color=sk)])
def eyes(z, r) = [sphere(r * 0.13, segs=6, at=(d * r * 0.36, -r * 0.86, z + r * 0.12)) for d in [-1, 1]] | mat("fix_eye", color=(0.1, 0.08, 0.08))

# the standard walk: legs swing +-A, knees bend on the forward swing, arms swing opposite
def lega(A) = -A * _s
def legk(K, side) = K * max(0, side * _c) + 4
