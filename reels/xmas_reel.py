#!/usr/bin/env python3
"""
"Live illustration" reel for a track, in a duotone (red / cobalt blue) ink style.

Structure (mirrors the reference format):
  0.0 - CUT       hook close-up on black: a record spins, the tonearm drops
  CUT - OUTRO     bird's-eye winter street scene: couple under a red-lit awning,
                  christmas tree with bulbs chasing in 3/4 time, snow, a cat
  OUTRO - END     darken + end card with your handle

The scene is drawn as a grey "value" image with ink lines, then coloured by a
light map: red where the shop light falls, blue everywhere else. Ink lines
"boil" (re-jitter) at 8 fps like hand-drawn animation.

    python3 reels/xmas_reel.py --out xmas.mp4 --handle @your_handle
"""
import argparse, math, os, subprocess, sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
FONT_DIR = "/usr/share/fonts"

# value -> colour ramps (index 0..255)
def ramp(stops):
    xs = np.array([s[0] for s in stops], np.float32)
    cs = np.array([s[1] for s in stops], np.float32)
    v = np.arange(256, dtype=np.float32)
    return np.stack([np.interp(v, xs, cs[:, i]) for i in range(3)], 1)

RED_RAMP = ramp([(0, (10, 4, 8)), (30, (34, 0, 6)), (110, (190, 0, 10)),
                 (170, (255, 22, 18)), (230, (255, 120, 100)), (255, (255, 205, 190))])
BLUE_RAMP = ramp([(0, (8, 7, 16)), (35, (12, 14, 52)), (100, (30, 40, 150)),
                  (170, (60, 80, 255)), (230, (150, 165, 255)), (255, (225, 230, 255))])

def find_font(names):
    for root, _, files in os.walk(FONT_DIR):
        for n in names:
            if n in files:
                return os.path.join(root, n)
    return None

FONT_B = find_font(["Inter-Bold.otf", "DejaVuSans-Bold.ttf"])
FONT_R = find_font(["Inter-Regular.otf", "Inter-Medium.otf", "DejaVuSans.ttf"])

def ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


# ----------------------------------------------------------------- ink helpers

class Ink:
    """Draws on a value image; every vertex is jittered by the current boil seed."""
    def __init__(self, img, boil, amp=1.6):
        self.d = ImageDraw.Draw(img)
        self.rng = np.random.default_rng(boil * 7919 + 13)
        self.amp = amp

    def j(self, pts, amp=None):
        a = self.amp if amp is None else amp
        n = self.rng.normal(0, a, (len(pts), 2))
        return [(x + n[i, 0], y + n[i, 1]) for i, (x, y) in enumerate(pts)]

    def poly(self, pts, fill, ink=3):
        pts = self.j(pts)
        self.d.polygon(pts, fill=fill)
        if ink:
            self.d.line(pts + [pts[0]], fill=0, width=ink, joint="curve")

    def line(self, pts, width=3, fill=0):
        self.d.line(self.j(pts), fill=fill, width=width, joint="curve")

    def ellipse_pts(self, cx, cy, rx, ry, rot=0.0, n=40):
        c, s = math.cos(rot), math.sin(rot)
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            x, y = rx * math.cos(a), ry * math.sin(a)
            out.append((cx + x * c - y * s, cy + x * s + y * c))
        return out

    def ellipse(self, cx, cy, rx, ry, fill, ink=3, rot=0.0):
        self.poly(self.ellipse_pts(cx, cy, rx, ry, rot, max(16, int((rx + ry) / 3))), fill, ink)


def xf(cx, cy, rot):
    """Local -> world transform for body-space drawing."""
    c, s = math.cos(rot), math.sin(rot)
    return lambda x, y: (cx + x * c - y * s, cy + x * s + y * c)


# ----------------------------------------------------------------- intro: record

REC_C = (690, 1010)
REC_R = 540
PIVOT = (985, 270)
ARM_L = 640

def needle_angle(target_r):
    # find tonearm angle whose needle sits target_r from the record centre
    best, ba = 1e9, 0
    for a in np.linspace(math.radians(90), math.radians(150), 600):
        nx, ny = PIVOT[0] + ARM_L * math.cos(a), PIVOT[1] + ARM_L * math.sin(a)
        e = abs(math.hypot(nx - REC_C[0], ny - REC_C[1]) - target_r)
        if e < best:
            best, ba = e, a
    return ba

PLAY_A = None

def draw_intro(t, boil, a):
    global PLAY_A
    if PLAY_A is None:
        PLAY_A = needle_angle(REC_R - 40)
    img = Image.new("L", (W, H), 12)
    k = Ink(img, boil, 1.2)
    d = k.d
    cx, cy = REC_C
    # platter + record
    k.ellipse(cx, cy, REC_R + 40, REC_R + 40, 70, ink=5)
    k.ellipse(cx, cy, REC_R, REC_R, 16, ink=3)
    for r in range(200, REC_R - 8, 11):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=52 if r % 2 else 38, width=2)
    # rim light sheen (fixed to the light, not the record)
    for i in range(5):
        r0 = 260 + i * 55
        d.arc([cx - r0, cy - r0, cx + r0, cy + r0], 200, 245, fill=150 - i * 18, width=4)
        d.arc([cx - r0, cy - r0, cx + r0, cy + r0], 20, 55, fill=90 - i * 10, width=3)
    # label + rotating marks (33 1/3 rpm)
    rot = t * 2 * math.pi * 0.555
    k.ellipse(cx, cy, 180, 180, 165, ink=4)
    k.ellipse(cx, cy, 120, 120, 150, ink=2)
    for i in range(6):                         # little star on the label
        aa = rot + i * math.pi / 3
        k.line([(cx + 40 * math.cos(aa), cy + 40 * math.sin(aa)),
                (cx + 95 * math.cos(aa), cy + 95 * math.sin(aa))], width=4)
    aa = rot + 0.4
    k.ellipse(cx + 150 * math.cos(aa), cy + 150 * math.sin(aa), 9, 9, 240, ink=2)
    k.ellipse(cx, cy, 14, 14, 235, ink=3)
    # tonearm: rest -> swing over -> drop
    sw = ease((t - 0.1) / 0.45)
    ang = (PLAY_A - 0.42) * (1 - sw) + PLAY_A * sw
    lift = 1 - ease((t - 0.55) / 0.2)          # 1 = lifted
    k.ellipse(PIVOT[0], PIVOT[1], 85, 85, 150, ink=4)
    k.ellipse(PIVOT[0], PIVOT[1], 48, 48, 185, ink=3)
    T = xf(PIVOT[0], PIVOT[1], ang)
    sh = 10 + 18 * lift                        # arm shadow offset grows when lifted
    Ts = xf(PIVOT[0] + sh, PIVOT[1] + sh, ang)
    arm = [(-20, -20), (ARM_L - 110, -16), (ARM_L - 70, -48), (ARM_L + 40, -40),
           (ARM_L + 46, 40), (ARM_L - 70, 40), (ARM_L - 110, 18), (-20, 20)]
    d.polygon([Ts(*p) for p in arm], fill=6)
    k.poly([T(*p) for p in arm], 160, ink=4)
    k.line([T(30, 0), T(ARM_L - 100, 0)], width=2, fill=230)
    k.poly([T(-150, -40), T(-60, -40), T(-60, 40), T(-150, 40)], 140, ink=4)  # counterweight
    # spark when the needle lands
    nx, ny = T(ARM_L, 0)
    if 0.72 < t < 1.05:
        q = (t - 0.72) / 0.33
        for i in range(8):
            aa = i * math.pi / 4 + 0.3
            r0, r1 = 20 + 40 * q, 40 + 70 * q
            d.line([(nx + r0 * math.cos(aa), ny + r0 * math.sin(aa)),
                    (nx + r1 * math.cos(aa), ny + r1 * math.sin(aa))],
                   fill=int(250 * (1 - q)), width=3)
    return img


# ----------------------------------------------------------------- main scene

def edge_y(x):          # awning front edge (diagonal)
    return 610 - 250 * x / W

def curb_y(x):
    return 1590 - 260 * x / W

BAR_HZ = [1.0]
def a_bpm_bar(t):
    return BAR_HZ[0]


class Scene:
    def __init__(self, seed):
        rng = np.random.default_rng(seed)
        self.rng = rng
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        ey = edge_y(xx)
        # red light: under the awning + spill onto the pavement, with soft falloff
        dist = (yy - ey) * math.cos(math.atan(250 / W))
        q = np.clip(dist / 1000.0, 0, 1)
        red = np.where(dist < 0, 1.0, 1 - q * q * (3 - 2 * q))
        red = red ** 1.3
        red *= 1 - 0.35 * np.exp(-((xx - 960) ** 2 + (yy - 760) ** 2) / (2 * 230 ** 2))   # tree blocks some light
        self.red = np.clip(red, 0, 1).astype(np.float32)
        # street lamp pool (blue side)
        self.lamp = np.exp(-(((xx - 110) ** 2 + (yy - 1620) ** 2) / (2 * 260 ** 2))).astype(np.float32)
        self.grain = rng.random((H, W)).astype(np.float32)
        tex = rng.random((H // 6, W // 6)).astype(np.float32)
        self.tex = np.asarray(Image.fromarray((tex * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC),
                              np.float32) / 255
        # snow on the ground / awning: random dabs
        self.dabs = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 7)) for _ in range(420)]
        self.cobbles = []
        for row in range(-4, 30):
            for col in range(-2, 24):
                x = col * 58 + (row % 2) * 29
                y = 1500 + row * 34 - x * 260 / W
                if y > curb_y(x) + 14:
                    self.cobbles.append((x, y))
        # footprints trailing towards the couple
        self.steps = []
        for (x0, y0, x1, y1) in ((250, 1930, 420, 1470), (380, 1940, 640, 1470)):
            n = 8
            for i in range(n):
                s = i / (n - 1)
                x, y = x0 + (x1 - x0) * s, y0 + (y1 - y0) * s
                side = 9 if i % 2 else -9
                ang = math.atan2(y1 - y0, x1 - x0)
                self.steps.append((x - side * math.sin(ang), y + side * math.cos(ang), ang))
        # snowfall
        n = 320
        self.fx = rng.uniform(0, W, n)
        self.fy = rng.uniform(0, H, n)
        self.fz = rng.random(n) ** 2              # depth: big = near
        self.fph = rng.uniform(0, 6.28, n)

    def draw(self, t, boil, beat_i, beat_frac, bar_pos):
        img = Image.new("L", (W, H), 118)          # snowy pavement
        k = Ink(img, boil)
        d = k.d
        rng = np.random.default_rng(boil)

        # snow texture on the pavement
        for (x, y, r) in self.dabs:
            if y > edge_y(x) + 20:
                d.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=138)
        # road with cobbles + tyre tracks
        road = [(0, curb_y(0)), (W, curb_y(W)), (W, H), (0, H)]
        d.polygon(road, fill=72)
        for (x, y) in self.cobbles:
            k.ellipse(x, y, 24, 14, 84, ink=2, rot=-0.235)
        for off in (120, 175, 300, 355):
            pts = [(x, curb_y(x) + off) for x in range(-20, W + 40, 60)]
            d.line(pts, fill=135, width=26)
        k.line([(0, curb_y(0)), (W, curb_y(W))], width=6)
        k.line([(0, curb_y(0) - 16), (W, curb_y(W) - 16)], width=2)

        # footprints
        for (x, y, ang) in self.steps:
            k.ellipse(x, y, 20, 11, 78, ink=0, rot=ang)

        # street lamp head (seen from above) + its cast pole shadow
        d.line([(110, 1620), (520, 1480)], fill=60, width=20)
        k.ellipse(110, 1620, 58, 58, 70, ink=5)
        k.ellipse(110, 1620, 32, 32, 250, ink=3)

        # cat under the awning, tail flicks on every downbeat
        cx, cy = 200, 760
        k.ellipse(cx, cy, 52, 34, 38, ink=3, rot=-0.3)
        k.ellipse(cx + 48, cy - 20, 22, 20, 38, ink=3)
        k.poly([(cx + 38, cy - 36), (cx + 44, cy - 58), (cx + 54, cy - 38)], 38, ink=2)
        k.poly([(cx + 58, cy - 32), (cx + 70, cy - 52), (cx + 72, cy - 28)], 38, ink=2)
        flick = math.exp(-beat_frac * 4) if bar_pos == 0 else 0
        tail = []
        for i in range(10):
            s = i / 9
            tail.append((cx - 45 - 60 * s, cy + 10 + 40 * s * s - 35 * flick * s * s + 6 * math.sin(t * 2 + s * 3)))
        d.line(tail, fill=0, width=13, joint="curve")
        d.line(tail, fill=38, width=8, joint="curve")

        # awning (red, from above) with snow lying on it
        aw = [(0, 0), (W, 0), (W, edge_y(W)), (0, edge_y(0))]
        d.polygon(aw, fill=150)
        for i in range(1, 9):
            off = i * 70
            k.line([(0, edge_y(0) - off), (W, edge_y(W) - off)], width=2, fill=120)
        for (x, y, r) in self.dabs[:260]:
            if y < edge_y(x) - 30:
                d.ellipse([x - r * 2.2, y - r, x + r * 2.2, y + r], fill=205)
        # scalloped edge + shadow band below it
        shadow = [(0, edge_y(0)), (W, edge_y(W)), (W, edge_y(W) + 42), (0, edge_y(0) + 42)]
        d.polygon(shadow, fill=40)
        for x in range(-30, W + 60, 60):
            y = edge_y(x + 30)
            k.ellipse(x + 30, y + 2, 30, 18, 150, ink=3, rot=-0.23)
        k.line([(0, edge_y(0) - 14), (W, edge_y(W) - 14)], width=6)
        # rain-gutter icicles on the edge
        for x in range(20, W, 47):
            y = edge_y(x) + 14
            L = 18 + (x * 37 % 23)
            k.poly([(x - 5, y), (x + 5, y), (x, y + L)], 230, ink=2)

        # christmas tree in a pot (top-down)
        tx, ty = 950, 760
        d.ellipse([tx - 120 + 40, ty - 120 + 30, tx + 120 + 40, ty + 120 + 30], fill=45)   # shadow
        for R, v, rot in ((250, 30, 0.0), (190, 48, 0.3), (125, 66, 0.1), (65, 85, 0.45)):
            pts = []
            for i in range(20):
                a = rot + i * math.pi / 10
                r = R if i % 2 == 0 else R * 0.7
                pts.append((tx + r * math.cos(a), ty + r * math.sin(a)))
            k.poly(pts, v, ink=3)
            for i in range(0, 20, 2):                    # snow on branch tips
                a = rot + i * math.pi / 10
                if (i // 2 + int(R)) % 3 == 0:
                    x, y = tx + R * 0.85 * math.cos(a), ty + R * 0.85 * math.sin(a)
                    d.ellipse([x - 9, y - 6, x + 9, y + 6], fill=225)

        # --- the couple: high-angle view, backs to us, facing the shop light
        sway = 4 * math.sin(t * 2 * math.pi * a_bpm_bar(t))
        # cast shadows (lamp is bottom-left -> shadows fall up-right)
        d.polygon([(470, 1440), (560, 1440), (760, 1250), (700, 1230)], fill=58)
        d.polygon([(600, 1450), (700, 1450), (900, 1260), (840, 1240)], fill=58)
        # him (right)
        hx = 640
        for sx in (-38, 38):                                         # legs + shoes
            k.poly([(hx + sx - 30, 1290), (hx + sx + 30, 1290), (hx + sx + 26, 1415), (hx + sx - 26, 1415)], 30, ink=3)
            k.ellipse(hx + sx, 1425, 34, 18, 22, ink=3)
        k.poly([(hx - 118, 960), (hx - 70, 915), (hx + 70, 915), (hx + 118, 960), (hx + 124, 1080),
                (hx + 112, 1310), (hx - 112, 1310), (hx - 124, 1080)], 44, ink=4)          # coat
        k.line([(hx, 930), (hx, 1300)], width=3, fill=22)
        k.line([(hx - 80, 1170), (hx + 80, 1170)], width=3, fill=26)                         # belt line
        k.poly([(hx + 100, 960), (hx + 135, 1000), (hx + 140, 1180), (hx + 112, 1215), (hx + 96, 1180)], 40, ink=3)
        k.poly([(hx - 40, 905), (hx + 40, 905), (hx + 46, 945), (hx - 46, 945)], 70, ink=3)  # collar
        hy = 862 + sway * 0.3
        k.ellipse(hx, hy, 58, 60, 25, ink=4)                                                  # hair
        k.ellipse(hx, hy - 18, 62, 46, 92, ink=4)                                            # beanie
        for i in range(-4, 5):
            k.line([(hx + i * 12, hy - 58), (hx + i * 13, hy + 18)], width=2, fill=62)
        k.line([(hx - 60, hy + 14), (hx + 60, hy + 14)], width=4)
        k.ellipse(hx + 4, hy - 64, 22, 20, 215, ink=3)                                       # pompom
        for (x, y, r) in ((hx - 90, 945, 12), (hx + 70, 930, 9), (hx - 30, 925, 7), (hx + 20, hy - 50, 8)):
            d.ellipse([x - r * 1.6, y - r, x + r * 1.6, y + r], fill=225)                    # snow on him

        # her (left, head resting towards him)
        gx = 430
        for sx in (-28, 28):
            k.poly([(gx + sx - 20, 1320), (gx + sx + 20, 1320), (gx + sx + 16, 1425), (gx + sx - 16, 1425)], 34, ink=3)
            k.ellipse(gx + sx, 1433, 25, 14, 22, ink=3)
        k.poly([(gx - 92, 1000), (gx - 56, 960), (gx + 56, 960), (gx + 92, 1000), (gx + 96, 1100),
                (gx + 120, 1330), (gx - 120, 1330), (gx - 96, 1100)], 56, ink=4)             # coat (flared)
        k.line([(gx - 100, 1250), (gx + 102, 1250)], width=2, fill=30)
        # arm reaching to his hand
        k.line([(gx + 82, 1010), (gx + 112, 1110), (hx - 120, 1150)], width=34, fill=0)
        k.line([(gx + 82, 1010), (gx + 112, 1110), (hx - 120, 1150)], width=26, fill=56)
        k.line([(hx - 118, 980), (hx - 140, 1090), (hx - 122, 1150)], width=34, fill=0)
        k.line([(hx - 118, 980), (hx - 140, 1090), (hx - 122, 1150)], width=26, fill=44)
        k.ellipse(hx - 126, 1158, 20, 16, 190, ink=3)                                        # joined hands
        # long hair blown by the wind
        tilt = 10 + sway
        hcx, hcy = gx + tilt, 905
        wind = 0.5 + 0.5 * math.sin(t * 1.4)
        for i in range(-6, 7):
            pts = []
            for j in range(11):
                s = j / 10
                pts.append((hcx + i * 7 * (1 + 0.6 * s) - (70 * wind + 20) * s ** 1.4
                            + 9 * math.sin(t * 3.1 + i * 0.7 - s * 4) * s,
                            hcy + 10 + s * (210 + 14 * math.cos(i * 1.3)) - 30 * wind * s * s))
            d.line(pts, fill=0, width=17, joint="curve")
            d.line(pts, fill=30, width=11, joint="curve")
        k.ellipse(hcx, hcy, 50, 54, 30, ink=4)                                               # head (back)
        for i in range(-3, 4):
            k.line([(hcx + i * 9, hcy - 50), (hcx + i * 13, hcy + 40)], width=2, fill=12)
        for (x, y, r) in ((gx - 70, 985, 10), (gx + 50, 975, 8), (hcx - 20, hcy - 40, 7)):
            d.ellipse([x - r * 1.6, y - r, x + r * 1.6, y + r], fill=225)

        # snowfall (value layer: lighter = whiter in either light colour)
        for i in range(len(self.fx)):
            z = self.fz[i]
            sp = 50 + 260 * z
            y = (self.fy[i] + sp * t) % (H + 60) - 30
            x = (self.fx[i] + 40 * math.sin(t * (0.6 + z) + self.fph[i]) + 25 * t) % W
            r = 2 + 9 * z
            d.ellipse([x - r, y - r, x + r, y + r], fill=int(200 + 50 * z))

        return img

    def spots(self, t, boil, beat_i, beat_frac, bar_pos, k_scarf=None):
        """Full-colour accents drawn after the duotone pass: scarf, bulbs, star."""
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d, gd = ImageDraw.Draw(lay), ImageDraw.Draw(glow)
        rng = np.random.default_rng(boil * 31 + 5)
        J = lambda p, a=1.4: [(x + rng.normal(0, a), y + rng.normal(0, a)) for x, y in p]

        # her red scarf: wrap + tail fluttering in the wind
        gx = 430
        wrap = [(gx - 60, 950), (gx + 64, 950), (gx + 70, 990), (gx - 66, 992)]
        d.polygon(J(wrap), fill=(235, 18, 24, 255))
        d.line(J(wrap) + [J(wrap)[0]], fill=(10, 4, 8, 255), width=4)
        spine = []
        for i in range(14):
            s = i / 13
            spine.append((gx - 50 - 190 * s + 14 * math.sin(t * 5 - s * 5) * s,
                          975 + 40 * s + 34 * math.sin(t * 4.2 - s * 6) * s))
        left, right = [], []
        for i, (x, y) in enumerate(spine):
            x2, y2 = spine[min(i + 1, 13)]
            x1, y1 = spine[max(i - 1, 0)]
            L = math.hypot(x2 - x1, y2 - y1) or 1
            nx, ny = -(y2 - y1) / L, (x2 - x1) / L
            w = 22 - 8 * i / 13
            left.append((x + nx * w, y + ny * w))
            right.append((x - nx * w, y - ny * w))
        tail = J(left + right[::-1])
        d.polygon(tail, fill=(235, 18, 24, 255))
        d.line(tail + [tail[0]], fill=(10, 4, 8, 255), width=4)

        # tree bulbs: chase 1-2-3 in waltz time, big flash on the downbeat
        tx, ty = 950, 760
        pulse = math.exp(-beat_frac * 3.5)
        for i in range(46):
            r = 45 + i * 4.5
            a = i * 0.83
            x, y = tx + r * math.cos(a), ty + r * math.sin(a)
            on = (i % 3) == (beat_i % 3)
            lvl = 0.35 + 0.65 * pulse if on else 0.3
            if bar_pos == 0:
                lvl = max(lvl, 0.55 * pulse + 0.3)
            col = (255, int(60 + 150 * lvl), int(40 + 120 * lvl)) if i % 2 else (255, 230, int(150 * lvl))
            R = 7
            d.ellipse([x - R, y - R, x + R, y + R], fill=col + (int(255 * min(1, 0.4 + lvl)),),
                      outline=(10, 4, 8, 255), width=2)
            G2 = 18 + 22 * lvl
            gd.ellipse([x - G2, y - G2, x + G2, y + G2], fill=(255, 80, 60, int(120 * lvl)))
        # star on top
        st = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            rr = 30 if i % 2 == 0 else 13
            st.append((tx + rr * math.cos(a), ty + rr * math.sin(a)))
        d.polygon(J(st, 0.8), fill=(255, 235, 200, 255), outline=(10, 4, 8, 255))
        gd.ellipse([tx - 70, ty - 70, tx + 70, ty + 70], fill=(255, 200, 160, int(90 + 90 * pulse)))
        glow = glow.filter(ImageFilter.GaussianBlur(14))
        return glow, lay


# ----------------------------------------------------------------- compose

G = {}

def init_worker(a):
    G["a"] = a
    G["scene"] = Scene(a.seed)
    BAR_HZ[0] = a.bpm / 60.0 / a.bpb / 2
    fh = lambda p, s: ImageFont.truetype(p, s) if p else ImageFont.load_default()
    G["f_handle"] = fh(FONT_B, 30)
    G["f_track"] = fh(FONT_R, 26)
    G["f_end"] = fh(FONT_B, 54)
    G["f_end2"] = fh(FONT_R, 32)

def beat_info(t, a):
    b = (t - a.downbeat) * a.bpm / 60.0
    bi = math.floor(b)
    return bi, b - bi, bi % a.bpb

def colorize(val, red_map, grain, lamp=None):
    v = val.astype(np.float32)
    if lamp is not None:
        v = v * (0.78 + 0.55 * lamp)
    v = v + (grain - 0.5) * 34                       # riso grain
    v = np.clip(v, 0, 255).astype(np.uint8)
    red, blue = RED_RAMP[v], BLUE_RAMP[v]
    return blue + (red - blue) * red_map[..., None]

def render(fi):
    a, S = G["a"], G["scene"]
    t = fi / a.fps
    boil = int(t * 8)                                # hand-drawn 8 fps line boil
    rng = np.random.default_rng(fi)
    grain = (S.grain if fi % 2 else S.grain[::-1, ::-1]) * 0.6 + rng.random((H, W), dtype=np.float32) * 0.4

    if t < a.cut:
        val = np.asarray(draw_intro(t, boil, a))
        img = colorize(val, np.ones((H, W), np.float32), grain)
        # slow push-in towards the label just before the cut
        z = 1.0 + 0.10 * ease((t - (a.cut - 0.7)) / 0.7)
        out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
        if z > 1.0:
            cw, ch = W / z, H / z
            cx, cy = REC_C[0] * 0.5 + W * 0.25, REC_C[1] * 0.5 + H * 0.25
            cx = min(max(cx, cw / 2), W - cw / 2)
            cy = min(max(cy, ch / 2), H - ch / 2)
            out = out.resize((W, H), Image.BICUBIC, box=(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2))
        img = np.asarray(out, np.float32)
        img *= ease(t / 0.35)                         # fade in from black
    else:
        bi, bf, bp = beat_info(t, a)
        val = np.asarray(S.draw(t, boil, bi, bf, bp))
        pulse = math.exp(-bf * 3) * (1.0 if bp == 0 else 0.4)
        red = np.clip(S.red * (0.93 + 0.07 * pulse), 0, 1)
        img = colorize(val, red, grain, S.lamp * (1 + 0.15 * pulse))
        glow, lay = S.spots(t, boil, bi, bf, bp)
        g = np.asarray(glow, np.float32)
        img = img + g[..., :3] * (g[..., 3:] / 255) * 0.9
        l = np.asarray(lay, np.float32)
        al = l[..., 3:] / 255
        img = img * (1 - al) + l[..., :3] * al
        # cut hit: brief flash + tiny zoom settle
        hit = math.exp(-(t - a.cut) * 9)
        img = img + 70 * hit
        z = 1.0 + 0.035 * hit + 0.03 * (t - a.cut) / (a.dur - a.cut)
        out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
        cw, ch = W / z, H / z
        out = out.resize((W, H), Image.BICUBIC, box=((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2))
        # credit, top-right
        if t < a.outro and a.handle:
            d = ImageDraw.Draw(out)
            al8 = int(255 * ease((t - a.cut - 0.2) / 0.4))
            x1 = W - 60
            d.text((x1, 230), a.handle, font=G["f_handle"], fill=(255, 255, 255, al8), anchor="ra")
            d.text((x1, 270), a.credit, font=G["f_track"], fill=(225, 215, 220), anchor="ra")
        img = np.asarray(out, np.float32)
        # outro: darken + end card
        if t >= a.outro and a.handle:
            q = ease((t - a.outro) / 0.6)
            img = img * (1 - 0.72 * q)
            out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
            d = ImageDraw.Draw(out)
            c = int(255 * q)
            cy = H // 2 - 60
            d.rounded_rectangle([W / 2 - 46, cy - 46, W / 2 + 46, cy + 46], 26, outline=(c, c, c), width=7)
            d.ellipse([W / 2 - 22, cy - 22, W / 2 + 22, cy + 22], outline=(c, c, c), width=7)
            d.ellipse([W / 2 + 22, cy - 34, W / 2 + 32, cy - 24], fill=(c, c, c))
            d.text((W / 2, cy + 90), a.handle.upper(), font=G["f_end"], fill=(c, c, c), anchor="ma")
            img = np.asarray(out, np.float32)

    return np.clip(img, 0, 255).astype(np.uint8).tobytes()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="xmas.mp4")
    ap.add_argument("--handle", default="", help="optional on-video handle (Instagram adds its own UI)")
    ap.add_argument("--credit", default="")
    ap.add_argument("--bpm", type=float, default=202.0, help="quarter-note tempo of the track")
    ap.add_argument("--bpb", type=int, default=3, help="beats per bar (3 = waltz)")
    ap.add_argument("--cut", type=float, default=2.0, help="cut from hook to scene, s")
    ap.add_argument("--downbeat", type=float, default=None, help="time of a bar downbeat, s (default = cut)")
    ap.add_argument("--outro", type=float, default=10.0)
    ap.add_argument("--dur", type=float, default=13.0)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--audio")
    ap.add_argument("--audio-start", type=float, default=0.0)
    ap.add_argument("--preview", type=float, help="render one frame at this time (s) to PNG")
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    if a.downbeat is None:
        a.downbeat = a.cut
    n = int(round(a.dur * a.fps))

    if a.preview is not None:
        init_worker(a)
        Image.frombytes("RGB", (W, H), render(int(a.preview * a.fps))).save(a.out)
        print("wrote", a.out)
        return

    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(a.fps), "-i", "-"]
    if a.audio:
        cmd += ["-ss", str(a.audio_start), "-i", a.audio, "-map", "0:v", "-map", "1:a",
                "-c:a", "aac", "-b:a", "192k", "-af", f"afade=t=out:st={a.dur - 1.2}:d=1.2", "-shortest"]
    cmd += ["-c:v", "libx264", "-preset", "slow", "-crf", "22", "-maxrate", "12M", "-bufsize", "24M",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(a.workers, initializer=init_worker, initargs=(a,)) as pool:
        for i, buf in enumerate(pool.imap(render, range(n), chunksize=3)):
            ff.stdin.write(buf)
            if i % 30 == 0:
                print(f"\r{i}/{n}", end="", file=sys.stderr, flush=True)
    ff.stdin.close()
    ff.wait()
    print(f"\nwrote {a.out}  ({a.dur}s, cut at {a.cut}s, {a.bpm} BPM in {a.bpb}/4)")


if __name__ == "__main__":
    main()
