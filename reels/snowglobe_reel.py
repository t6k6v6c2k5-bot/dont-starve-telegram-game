#!/usr/bin/env python3
"""
Snow-globe reel: a live illustration for "It's the Most Wonderful Time of the Year".

  windowsill at night, a snow globe, a candle      ("...Christmases long, long ago")
  -> camera dives through the glass on the downbeat ("It's the most wonderful time...")
  -> inside: a tiny town, a couple waltzing on a frozen pond in 3/4
  -> pull back out on "...year", the snow settles
  -> mistletoe drops in, a heart is drawn on the fogged glass ("hearts will be glowing")

Everything is drawn by code; timings are locked to the beat grid of the track.

    python3 reels/snowglobe_reel.py --audio song.m4a --audio-start 12.0 --out globe.mp4
"""
import argparse, math, os, subprocess, sys
from multiprocessing import Pool

import cv2
import numpy as np
from PIL import Image, ImageDraw

W, H = 1080, 1920
INK = (14, 10, 24)

# --------------------------------------------------------------- timeline (s, video time)
T_DIVE0 = 4.10           # start rushing into the globe
T_CUT = 4.712            # "It's" (bar downbeat) -> we are inside
T_PULL0 = 9.19           # "year" (bar downbeat) -> pull back out
T_PULL1 = 10.05
T_MISTLE = 11.76         # "There'll be much mistletoeing"
T_FOG = 13.25
T_HEART0, T_HEART1 = 13.75, 15.2
T_GLOW = 15.37           # "glowing"
BAR = 0.8955             # 3 beats @ 201 BPM
BEAT = BAR / 3

def ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)

def beat_state(t):
    b = (t - T_CUT) / BEAT
    bi = math.floor(b)
    return bi, b - bi, bi % 3          # beat index, fraction, position in bar (0 = downbeat)


# --------------------------------------------------------------- drawing helpers

class Ink:
    def __init__(self, img, boil, amp=1.5):
        self.d = ImageDraw.Draw(img)
        self.rng = np.random.default_rng(boil * 7919 + 3)
        self.amp = amp

    def j(self, pts, amp=None):
        a = self.amp if amp is None else amp
        n = self.rng.normal(0, a, (len(pts), 2))
        return [(x + n[i, 0], y + n[i, 1]) for i, (x, y) in enumerate(pts)]

    def poly(self, pts, fill, ink=3):
        pts = self.j(pts)
        self.d.polygon(pts, fill=fill)
        if ink:
            self.d.line(pts + [pts[0]], fill=INK, width=ink, joint="curve")

    def line(self, pts, width=3, fill=INK):
        self.d.line(self.j(pts), fill=fill, width=width, joint="curve")

    def ell(self, cx, cy, rx, ry, fill, ink=3, n=None):
        n = n or max(14, int((rx + ry) / 3))
        pts = [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]
        self.poly(pts, fill, ink)


def glow_layer(points, sigma):
    """points: list of (x, y, r, (r,g,b), intensity) -> float32 HxWx3 additive glow."""
    lay = np.zeros((H // 4, W // 4, 3), np.float32)
    for x, y, r, c, k in points:
        cv2.circle(lay, (int(x / 4), int(y / 4)), max(1, int(r / 4)), [c[0] * k, c[1] * k, c[2] * k], -1, cv2.LINE_AA)
    lay = cv2.GaussianBlur(lay, (0, 0), sigma / 4)
    return cv2.resize(lay, (W, H), interpolation=cv2.INTER_LINEAR)


# --------------------------------------------------------------- the town inside the globe

class Town:
    def __init__(self, seed):
        rng = np.random.default_rng(seed)
        self.stars = [(rng.uniform(0, W), rng.uniform(0, 850), rng.uniform(1, 3), rng.uniform(0, 6.3)) for _ in range(90)]
        self.houses = [  # x0, width, wall height, roof height, wall colour
            (-50, 250, 270, 160, (112, 34, 46)), (190, 200, 340, 140, (40, 52, 112)),
            (410, 150, 470, 120, (92, 70, 60)), (690, 210, 320, 150, (118, 82, 48)),
            (890, 240, 260, 170, (52, 40, 96))]
        self.win_on = rng.random(60) < 0.75
        self.snow_n = 260
        self.fx = rng.uniform(0, W, self.snow_n)
        self.fy = rng.uniform(0, H, self.snow_n)
        self.fz = rng.random(self.snow_n) ** 1.5
        self.fa = rng.uniform(0, 6.283, self.snow_n)
        self.fr = rng.uniform(80, 900, self.snow_n)
        yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
        sky = np.array([10, 13, 42], np.float32) * (1 - yy) + np.array([40, 44, 108], np.float32) * yy
        self.bg = np.repeat(sky[:, None, :], W, 1).reshape(H, W, 3)

    def draw(self, t):
        boil = int(t * 8)
        img = Image.fromarray(self.bg.astype(np.uint8))
        k = Ink(img, boil)
        d = k.d
        bi, bf, bp = beat_state(t)
        pulse = math.exp(-bf * 3.2) * (1.0 if bp == 0 else 0.45)
        glows = []

        for (x, y, r, ph) in self.stars:
            v = int(150 + 100 * math.sin(t * 2.3 + ph))
            d.ellipse([x - r, y - r, x + r, y + r], fill=(v, v, min(255, v + 30)))
        hills = [(x, 900 + 40 * math.sin(x / 170) + 20 * math.sin(x / 61)) for x in range(-20, W + 40, 30)]
        k.poly(hills + [(W + 20, 1100), (-20, 1100)], (58, 66, 136), ink=3)

        # houses
        wi = 0
        base = 1012
        for (x0, w, wh, rh, col) in self.houses:
            top = base - wh
            k.poly([(x0, top), (x0 + w, top), (x0 + w, base), (x0, base)], col, ink=4)
            cx = x0 + w / 2
            k.poly([(x0 + w * 0.7, top - rh * 0.55), (x0 + w * 0.82, top - rh * 0.55),
                    (x0 + w * 0.82, top - rh * 0.2), (x0 + w * 0.7, top - rh * 0.1)], (60, 40, 50), ink=3)
            # chimney smoke
            sx, sy = x0 + w * 0.76, top - rh * 0.6
            for i in range(6):
                q = ((t * 0.35 + i / 6) % 1.0)
                r = 10 + 26 * q
                cxs = sx + 40 * q + 10 * math.sin(t * 1.5 + i)
                c = int(110 + 60 * (1 - q))
                d.ellipse([cxs - r, sy - 220 * q - r, cxs + r, sy - 220 * q + r], fill=(c - 20, c - 10, c + 30))
            k.poly([(x0 - 18, top + 4), (cx, top - rh), (x0 + w + 18, top + 4)], (34, 28, 56), ink=4)
            k.poly([(x0 - 22, top + 6), (cx, top - rh - 6), (x0 + w + 22, top + 6), (x0 + w + 6, top + 20),
                    (cx, top - rh + 22), (x0 - 6, top + 20)], (225, 232, 255), ink=3)          # snow cap
            # windows
            cols = 2 if w < 220 else 3
            rows = max(1, int((wh - 90) // 110))
            for r_ in range(rows):
                for c_ in range(cols):
                    wx = x0 + (c_ + 0.5) * w / cols
                    wy = top + 50 + r_ * 110
                    on = self.win_on[wi % 60]
                    wi += 1
                    fill = (255, 196, 108) if on else (30, 30, 60)
                    k.poly([(wx - 24, wy), (wx + 24, wy), (wx + 24, wy + 56), (wx - 24, wy + 56)], fill, ink=3)
                    k.line([(wx, wy), (wx, wy + 56)], width=2)
                    k.line([(wx - 24, wy + 28), (wx + 24, wy + 28)], width=2)
                    d.rectangle([wx - 28, wy + 56, wx + 28, wy + 64], fill=(225, 232, 255))
                    if on:
                        glows.append((wx, wy + 28, 40, (255, 170, 80), 0.55 + 0.25 * pulse))
            k.poly([(cx - 26, base - 90), (cx + 26, base - 90), (cx + 26, base), (cx - 26, base)], (50, 28, 34), ink=3)

        # ground
        k.poly([(-20, 1000), (W + 20, 1000), (W + 20, H + 20), (-20, H + 20)], (150, 162, 216), ink=4)
        for i in range(14):
            y = 1060 + i * 62
            k.line([(-20, y), (W + 20, y + 14)], width=2, fill=(136, 148, 206))

        # tree (behind the pond)
        tx, tb, tt = 540, 1060, 520
        layers = 4
        for L in range(layers):
            y0 = tt + (tb - tt) * L / layers
            y1 = tt + (tb - tt) * (L + 1.25) / layers
            hw = 70 + 75 * (L + 1)
            pts = [(tx, y0 - 20)]
            for i in range(7):
                xs = tx + hw - 2 * hw * i / 6
                pts.append((xs, y1 + (12 if i % 2 else 0)))
            pts.insert(1, (tx + hw, y1))
            k.poly(pts, (18, 56, 62), ink=4)
            for i in range(4):
                xs = tx - hw * 0.8 + i * hw * 0.53
                d.ellipse([xs - 16, y1 - 8, xs + 16, y1 + 4], fill=(220, 230, 255))
        k.poly([(tx - 26, tb + 2), (tx + 26, tb + 2), (tx + 22, tb + 50), (tx - 22, tb + 50)], (70, 40, 30), ink=3)
        # garland bulbs chase 1-2-3 (waltz), star breathes on the downbeat
        n = 0
        for g in range(4):
            yA = tt + 90 + g * 125
            hwA = 60 + 60 * (g + 0.8)
            for i in range(9):
                s = i / 8
                x = tx - hwA + 2 * hwA * s
                y = yA + 30 * s + 18 * math.sin(s * math.pi)
                on = (n % 3) == (bi % 3) if t >= T_CUT else (n % 3) == int(t * 3.35) % 3
                lvl = 0.45 + 0.55 * (pulse if on else 0.0) + (0.25 if on else 0)
                col = [(255, 70, 60), (255, 210, 90), (120, 200, 255)][n % 3]
                c = tuple(int(v * (0.45 + 0.55 * lvl)) for v in col)
                d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=c, outline=INK, width=2)
                glows.append((x, y, 22, col, 0.35 + 0.65 * lvl))
                n += 1
        star = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = 42 if i % 2 == 0 else 18
            star.append((tx + r * math.cos(a), tt - 30 + r * math.sin(a)))
        k.poly(star, (255, 214, 110), ink=3)
        glows.append((tx, tt - 30, 70, (255, 200, 110), 0.8 + 0.8 * pulse))

        # lamp posts
        for lx in (110, 975):
            k.line([(lx, 1010), (lx, 1270)], width=10)
            k.poly([(lx - 26, 960), (lx + 26, 960), (lx + 18, 1012), (lx - 18, 1012)], (255, 214, 140), ink=4)
            k.poly([(lx - 36, 955), (lx, 925), (lx + 36, 955)], (40, 34, 60), ink=3)
            glows.append((lx, 985, 90, (255, 180, 90), 0.9))

        # frozen pond
        pc, prx, pry = (540, 1440), 450, 205
        k.ell(pc[0], pc[1], prx + 26, pry + 18, (232, 238, 255), ink=4)
        k.ell(pc[0], pc[1], prx, pry, (72, 104, 176), ink=3)
        for i in range(7):                                  # ice sheen
            yy = pc[1] - pry * 0.6 + i * 50
            ww = prx * math.sqrt(max(0.0, 1 - ((yy - pc[1]) / pry) ** 2)) * 0.8
            k.line([(pc[0] - ww, yy), (pc[0] - ww * 0.2, yy + 6)], width=3, fill=(120, 150, 215))
        # reflections of the tree lights in the ice
        for i in range(12):
            x = tx - 120 + i * 22
            c = [(255, 80, 60), (255, 200, 90), (120, 190, 255)][i % 3]
            glows.append((x, pc[1] - 120 + (i % 4) * 20, 18, c, 0.25 + 0.25 * pulse))

        # skate trails + skaters waltzing round the pond
        tt_ = t - T_CUT
        orbit = 2 * math.pi * tt_ / (BAR * 6)
        spin = 2 * math.pi * tt_ / (BAR * 2)
        for i in range(24):
            a0 = orbit - 0.12 * i
            x = pc[0] + 270 * math.cos(a0)
            y = pc[1] + 105 * math.sin(a0)
            d.ellipse([x - 3, y - 1.5, x + 3, y + 1.5], fill=(150, 175, 230))
        px, py = pc[0] + 270 * math.cos(orbit), pc[1] + 105 * math.sin(orbit)
        sep = 80
        ax, ay = sep * math.cos(spin), 20 * math.sin(spin)
        skaters = [(px + ax, py + ay, "her"), (px - ax, py - ay, "him")]
        skaters.sort(key=lambda s: s[1])
        hand = (px, py - 165)
        flare = 0.6 + 0.4 * abs(math.sin(spin))
        for (x, y, who) in skaters:
            s = 1.15 + 0.55 * (y - (pc[1] - pry)) / (2 * pry)
            self.skater(k, x, y, s, who, hand, flare, t)

        # foreground snowy bushes (depth)
        for (bx, by, br) in ((40, 1860, 170), (220, 1930, 140), (1030, 1850, 180), (860, 1940, 130)):
            k.ell(bx, by, br, br * 0.62, (16, 40, 52), ink=4)
            k.ell(bx - br * 0.1, by - br * 0.42, br * 0.75, br * 0.22, (220, 230, 255), ink=3)

        # swirling snow: shaken globe -> swirl decays, then plain snowfall
        if t < T_CUT:
            swirl = 0.25
        else:
            swirl = 0.25 + 1.4 * math.exp(-(t - T_CUT) / 1.6)
        cxs, cys = 540, 1100
        for i in range(self.snow_n):
            z = self.fz[i]
            ang = self.fa[i] + swirl * t * (0.6 + z) * 1.2
            rad = self.fr[i]
            sx = cxs + rad * math.cos(ang) * 0.9
            sy = cys + rad * math.sin(ang) * 1.4
            fall = (self.fy[i] + (40 + 130 * z) * t) % (H + 40) - 20
            fallx = (self.fx[i] + 25 * math.sin(t + self.fa[i])) % W
            m = min(1.0, swirl / 1.2)
            x = sx * m + fallx * (1 - m)
            y = sy * m + fall * (1 - m)
            r = 2 + 6 * z
            d.ellipse([x - r, y - r, x + r, y + r], fill=(240, 244, 255))

        arr = np.asarray(img, np.float32)
        arr += glow_layer(glows, 26) * 0.9
        return arr

    def skater(self, k, x, y, s, who, hand, flare, t):
        d = k.d
        S = lambda dx, dy: (x + dx * s, y + dy * s)
        # skates + legs
        for lx in (-12, 12):
            k.line([S(lx - 14, 0), S(lx + 16, 0)], width=max(2, int(4 * s)), fill=(210, 215, 235))
            k.line([S(lx, -4), S(lx * 0.6, -80)], width=max(3, int(11 * s)), fill=(28, 22, 40))
        if who == "her":
            coat = (206, 34, 44)
            hw = 30 + 28 * flare
            k.poly([S(-22, -170), S(22, -170), S(hw, -70), S(-hw, -70)], coat, ink=3)
            k.poly([S(-hw, -70), S(hw, -70), S(hw - 4, -62), S(-hw + 4, -62)], (240, 240, 250), ink=2)
            # hair flowing back
            k.poly([S(-14, -200), S(14, -200), S(26 + 20 * flare, -140), S(-4, -150)], (60, 34, 26), ink=2)
            k.ell(*S(0, -192), 17 * s, 18 * s, (236, 196, 170), ink=3)
            k.poly([S(-19, -196), S(19, -196), S(16, -214), S(-16, -214)], (240, 240, 250), ink=2)
            k.ell(*S(0, -222), 8 * s, 8 * s, (240, 240, 250), ink=2)
        else:
            coat = (34, 40, 86)
            k.poly([S(-26, -176), S(26, -176), S(30, -82), S(-30, -82)], coat, ink=3)
            k.poly([S(-20, -176), S(20, -176), S(20, -160), S(-20, -160)], (232, 172, 60), ink=2)  # scarf
            k.ell(*S(0, -196), 18 * s, 19 * s, (230, 190, 160), ink=3)
            k.poly([S(-20, -198), S(20, -198), S(17, -218), S(-17, -218)], (196, 30, 40), ink=2)
        # arm reaching for the partner's hand, free arm out for balance
        sh = S(0, -158)
        k.line([sh, hand], width=max(3, int(9 * s)), fill=coat)
        k.line([sh, (sh[0] + (sh[0] - hand[0]) * 0.8, sh[1] + 10 * s)], width=max(3, int(9 * s)), fill=coat)


# --------------------------------------------------------------- windowsill (outside the globe)

CG = (540, 1100)        # globe centre in the sill shot
RG = 300                # globe radius

class Sill:
    def __init__(self, seed):
        rng = np.random.default_rng(seed + 11)
        yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
        sky = np.array([12, 16, 46], np.float32) * (1 - yy) + np.array([38, 40, 96], np.float32) * yy
        bg = np.repeat(sky[:, None, :], W, 1).reshape(H, W, 3).copy()
        # distant buildings + out-of-focus city lights
        city = Image.fromarray(bg.astype(np.uint8))
        d = ImageDraw.Draw(city)
        x = 0
        while x < W:
            w = rng.integers(70, 170)
            h = rng.integers(220, 520)
            d.rectangle([x, 1450 - h, x + w, 1460], fill=(18, 20, 50))
            x += w + rng.integers(0, 20)
        bok = np.zeros((H, W, 3), np.float32)
        for _ in range(70):
            cx, cy = rng.uniform(70, 1010), rng.uniform(700, 1430)
            r = rng.uniform(8, 26)
            c = (255, 190, 110) if rng.random() < 0.65 else (150, 180, 255)
            cv2.circle(bok, (int(cx), int(cy)), int(r), [v * rng.uniform(0.35, 0.8) for v in c], -1, cv2.LINE_AA)
        bok = cv2.GaussianBlur(bok, (0, 0), 3)
        self.outside = cv2.GaussianBlur(np.asarray(city, np.float32), (0, 0), 5) + bok
        # frost around the window edges
        n = rng.random((H // 8, W // 8)).astype(np.float32)
        n = cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC)
        fine = rng.random((H, W)).astype(np.float32)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        edge = np.minimum.reduce([xx - 70, 1010 - xx, yy, 1440 - yy, np.abs(yy - 660) + 40])
        self.frost = np.clip((1 - edge / 170) * (0.55 + 0.6 * n) + (fine - 0.5) * 0.25, 0, 1) ** 1.5
        self.flakes = [(rng.uniform(70, 1010), rng.uniform(0, 1440), rng.uniform(0.3, 1.0), rng.uniform(0, 6.3)) for _ in range(140)]
        self.yy, self.xx = yy, xx

    def draw(self, t, inside_fn_alpha=None):
        boil = int(t * 8)
        out = self.outside.copy()
        # outdoor snowfall (soft)
        lay = np.zeros((H, W), np.float32)
        for (x0, y0, z, ph) in self.flakes:
            y = (y0 + 60 * z * t) % 1440
            x = x0 + 20 * math.sin(t * 0.8 + ph)
            cv2.circle(lay, (int(x), int(y)), int(1 + 3 * z), 0.8 * z + 0.2, -1, cv2.LINE_AA)
        lay = cv2.GaussianBlur(lay, (0, 0), 1.2)
        out += lay[..., None] * np.array([210, 220, 255], np.float32)
        # fogged pane + heart drawn with a finger
        fog_a = 0.0
        if t > T_FOG:
            fog_a = ease((t - T_FOG) / 0.5)
            fog = np.exp(-(((self.xx - 300) / 260) ** 2 + ((self.yy - 380) / 230) ** 2)).astype(np.float32) * 0.75 * fog_a
            heart = np.zeros((H, W), np.float32)
            p = ease((t - T_HEART0) / (T_HEART1 - T_HEART0))
            if p > 0:
                pts = []
                N = int(120 * p) + 2
                for i in range(N):
                    a = math.pi * 2 * (i / 119) * min(p, 1.0)
                    hx = 16 * math.sin(a) ** 3
                    hy = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
                    pts.append((300 + hx * 8.5, 370 - hy * 8.5))
                cv2.polylines(heart, [np.array(pts, np.int32)], False, 1.0, 22, cv2.LINE_AA)
                heart = cv2.GaussianBlur(heart, (0, 0), 3)
            fog = fog * (1 - heart)
            out = out * (1 - fog[..., None]) + np.array([170, 180, 215], np.float32) * fog[..., None]
            g = math.exp(-max(0.0, t - T_GLOW) * 1.5) if t > T_GLOW - 0.05 else 0.0
            out += heart[..., None] * np.array([255, 150, 90], np.float32) * (0.12 + 0.45 * g)
        out = out * (1 - self.frost[..., None] * 0.85) + np.array([200, 214, 245], np.float32) * self.frost[..., None] * 0.85

        img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
        k = Ink(img, boil)
        d = k.d
        wood, wood_d = (58, 34, 28), (38, 22, 20)
        k.poly([(0, 0), (70, 0), (70, 1450), (0, 1450)], wood, ink=4)
        k.poly([(1010, 0), (W, 0), (W, 1450), (1010, 1450)], wood, ink=4)
        k.poly([(60, 640), (1020, 640), (1020, 684), (60, 684)], wood, ink=4)
        k.poly([(528, 0), (552, 0), (552, 640), (528, 640)], wood, ink=3)

        # mistletoe drops in on a red ribbon and swings in 3/4
        if t > T_MISTLE - 0.1:
            q = ease((t - T_MISTLE + 0.1) / 0.6)
            L = -120 + 470 * q
            ang = 0.35 * math.exp(-(t - T_MISTLE) / 1.8) * math.sin(2 * math.pi * (t - T_MISTLE) / (BAR * 2))
            ox, oy = 800, 0
            ex, ey = ox + L * math.sin(ang), oy + L * math.cos(ang)
            k.line([(ox, oy), (ex, ey)], width=6, fill=(200, 26, 40))
            for side in (-1, 1):
                for j in range(3):
                    a2 = ang + side * (0.6 + 0.3 * j)
                    lx, ly = ex + 70 * math.sin(a2), ey + 70 * math.cos(a2)
                    k.poly([(ex, ey), ((ex + lx) / 2 + 14 * side, (ey + ly) / 2), (lx, ly),
                            ((ex + lx) / 2 - 10 * side, (ey + ly) / 2 + 8)], (96, 132, 70), ink=3)
            for j in range(5):
                bx, by = ex + (j - 2) * 12, ey + 18 + (j % 2) * 10
                k.ell(bx, by, 9, 9, (240, 240, 230), ink=2)
            k.poly([(ex - 34, ey - 22), (ex, ey - 6), (ex - 34, ey + 8)], (210, 28, 40), ink=3)
            k.poly([(ex + 34, ey - 22), (ex, ey - 6), (ex + 34, ey + 8)], (210, 28, 40), ink=3)

        # sill
        k.poly([(-10, 1440), (W + 10, 1440), (W + 10, 1530), (-10, 1530)], (104, 62, 42), ink=4)
        k.poly([(-10, 1530), (W + 10, 1530), (W + 10, H + 10), (-10, H + 10)], (52, 30, 26), ink=4)
        for i in range(5):
            y = 1455 + i * 15
            k.line([(-10, y), (W + 10, y + 3)], width=2, fill=(84, 48, 34))
        for i in range(9):
            y = 1570 + i * 40
            k.line([(-10, y), (W + 10, y - 4)], width=2, fill=(40, 22, 20))

        # globe base
        k.poly([(CG[0] - 230, 1380), (CG[0] + 230, 1380), (CG[0] + 270, 1500), (CG[0] - 270, 1500)], (66, 34, 26), ink=4)
        k.poly([(CG[0] - 240, 1410), (CG[0] + 240, 1410), (CG[0] + 247, 1432), (CG[0] - 247, 1432)], (206, 156, 74), ink=3)
        k.ell(CG[0], 1382, 232, 30, (84, 46, 32), ink=3)

        # candle
        flick = 1 + 0.08 * math.sin(t * 23) + 0.05 * math.sin(t * 37 + 1)
        k.poly([(150, 1170), (250, 1170), (252, 1470), (148, 1470)], (236, 220, 190), ink=4)
        k.poly([(150, 1170), (176, 1170), (172, 1250), (160, 1262), (152, 1240)], (246, 236, 214), ink=2)
        k.line([(200, 1170), (200, 1150)], width=4)
        fh = 66 * flick
        sway = 4 * math.sin(t * 3.1)
        k.poly([(200 + sway, 1150 - fh), (214, 1132), (210, 1158), (190, 1158), (186, 1132)], (255, 214, 120), ink=2)
        d.ellipse([194, 1136, 206, 1156], fill=(255, 250, 230))
        # fir sprig with berries and a bow
        for i in range(7):
            x0 = 830 + i * 28
            k.line([(x0, 1440), (x0 + 60, 1370 - i * 4)], width=3, fill=(24, 60, 46))
            for j in range(5):
                bx = x0 + 12 * j
                by = 1440 - 14 * j - i * 0.6 * j
                k.line([(bx, by), (bx + 14, by - 18)], width=3, fill=(30, 80, 58))
        for (bx, by) in ((900, 1418), (918, 1428), (932, 1414)):
            k.ell(bx, by, 10, 10, (210, 30, 40), ink=2)

        arr = np.asarray(img, np.float32)
        glow = [(200, 1120, 260 * flick, (255, 160, 70), 1.0), (200, 1130, 90, (255, 200, 120), 1.0)]
        if t > T_GLOW - 0.05:
            g = math.exp(-(t - T_GLOW) * 1.2)
            glow.append((300, 370, 200, (255, 140, 90), 0.35 * g))
            glow.append((200, 1120, 420, (255, 160, 80), 0.7 * g))
        arr += glow_layer(glow, 40)
        return arr


# --------------------------------------------------------------- camera / composition

R_FULL = 1150.0          # globe radius on screen when the town fills the frame

def globe_composite(sill_img, town_img, cam_c, Z, dive):
    """Place the town inside the globe (fisheye) for camera centre cam_c and zoom Z."""
    # sill through the camera
    M = np.array([[Z, 0, W / 2 - cam_c[0] * Z], [0, Z, H / 2 - cam_c[1] * Z]], np.float32)
    frame = cv2.warpAffine(sill_img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    cs = ((CG[0] - cam_c[0]) * Z + W / 2, (CG[1] - cam_c[1]) * Z + H / 2)
    rs = RG * Z
    x0, x1 = int(max(0, cs[0] - rs - 2)), int(min(W, cs[0] + rs + 2))
    y0, y1 = int(max(0, cs[1] - rs - 2)), int(min(H, cs[1] + rs + 2))
    if x1 <= x0 or y1 <= y0:
        return frame
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    vx, vy = (xx - cs[0]) / rs, (yy - cs[1]) / rs
    u = np.sqrt(vx * vx + vy * vy)
    inside = u < 1.0
    lam = 0.55 * (1 - dive) ** 1.5
    uc = np.clip(u, 0, 0.9999)
    g = (1 - lam) * uc + lam * (np.arcsin(uc) / (math.pi / 2))
    scale = np.where(u > 1e-6, g / np.maximum(u, 1e-6), 1.0)
    rsrc = max(545.0, min(rs, R_FULL))      # never sample outside the town canvas
    tc = (540, 1095 + (960 - 1095) * dive)
    mx = (tc[0] + vx * scale * rsrc).astype(np.float32)
    my = (tc[1] + vy * scale * rsrc).astype(np.float32)
    inner = cv2.remap(town_img, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    # glass: darker rim, cool tint, specular highlights (fade out while diving in)
    gl = 1 - dive ** 2
    rim = np.clip((u - 0.82) / 0.18, 0, 1) ** 2
    inner = inner * (1 - 0.55 * rim[..., None] * gl) + np.array([120, 140, 200], np.float32) * rim[..., None] * 0.25 * gl
    hl = np.exp(-(((vx + 0.42) / 0.16) ** 2 + ((vy + 0.48) / 0.28) ** 2)) * 0.8
    hl += np.exp(-(((vx - 0.55) / 0.08) ** 2 + ((vy - 0.45) / 0.22) ** 2)) * 0.35
    hl += np.clip(1 - np.abs(u - 0.965) / 0.025, 0, 1) * 0.6           # thin edge line
    inner = inner + (hl * gl)[..., None] * 255
    # candle reflection on the glass
    inner += (np.exp(-(((vx + 0.75) / 0.07) ** 2 + ((vy - 0.05) / 0.12) ** 2)) * 0.9 * gl)[..., None] * np.array([255, 190, 110], np.float32)
    aa = np.clip((1.0 - u) * rs / 1.5, 0, 1)                             # antialiased edge
    if dive > 0.98:
        aa = np.ones_like(aa)
    sub = frame[y0:y1, x0:x1]
    frame[y0:y1, x0:x1] = sub * (1 - aa[..., None]) + inner * aa[..., None]
    if dive < 0.98:
        cv2.circle(frame, (int(cs[0]), int(cs[1])), int(rs), INK, max(2, int(4 * Z ** 0.5)), cv2.LINE_AA)
    return frame


G = {}

def init_worker(a):
    G["a"] = a
    G["town"] = Town(a.seed)
    G["sill"] = Sill(a.seed)
    G["grain"] = np.random.default_rng(1).random((H, W)).astype(np.float32)

def render(fi):
    a = G["a"]
    t = fi / a.fps
    town = G["town"].draw(t)

    if T_CUT <= t < T_PULL0:
        # inside: gentle drift + flash on the cut
        z = 1.0 + 0.05 * (t - T_CUT) / (T_PULL0 - T_CUT)
        M = np.array([[z, 0, W / 2 * (1 - z)], [0, z, H / 2 * (1 - z) - 20 * (t - T_CUT)]], np.float32)
        img = cv2.warpAffine(town, M, (W, H), borderMode=cv2.BORDER_REFLECT)
        img += 90 * math.exp(-(t - T_CUT) * 10)
    else:
        sill = G["sill"].draw(t)
        if t < T_DIVE0:
            p = t / T_DIVE0
            Z = 1.0 + 0.14 * ease(p)
            k = 0.35 * ease(p)
            dive = 0.0
        elif t < T_CUT:                                   # accelerate into the glass
            p = (t - T_DIVE0) / (T_CUT - T_DIVE0)
            Z0, Z1 = 1.14, R_FULL / RG
            Z = Z0 * (Z1 / Z0) ** (p ** 2.2)
            k = 0.35 + 0.65 * ease(p)
            dive = ease(p) ** 1.5
        elif t < T_PULL1:                                 # pull back out
            p = (t - T_PULL0) / (T_PULL1 - T_PULL0)
            Z0, Z1 = R_FULL / RG, 1.0
            Z = Z1 * (Z0 / Z1) ** ((1 - p) ** 2.4)
            k = 1 - ease(p)
            dive = (1 - ease(p)) ** 1.5
        else:                                             # slow push-in again
            p = (t - T_PULL1) / (a.dur - T_PULL1)
            Z = 1.0 + 0.10 * ease(p)
            k = 0.25 * ease(p)
            dive = 0.0
        cam = (540 + (CG[0] - 540) * k, 960 + (CG[1] - 960) * k)
        img = globe_composite(sill, town, cam, Z, dive)

    # grade: bloom, vignette, grain, fades
    bright = np.clip(img - 200, 0, None)
    img = img + cv2.GaussianBlur(bright, (0, 0), 18) * 0.8
    yy = np.linspace(-1, 1, H, dtype=np.float32)[:, None]
    xx = np.linspace(-1, 1, W, dtype=np.float32)[None, :]
    img *= np.clip(1 - 0.35 * (xx ** 2 + 0.6 * yy ** 2), 0, 1)[..., None]
    gr = G["grain"] if fi % 2 else G["grain"][::-1, ::-1]
    img += ((gr - 0.5) * 22)[..., None]
    img *= ease(t / 0.4)
    img *= 1 - ease((t - (a.dur - 0.7)) / 0.7)
    return np.clip(img, 0, 255).astype(np.uint8)[..., ::-1].tobytes()   # BGR for ffmpeg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="globe.mp4")
    ap.add_argument("--audio")
    ap.add_argument("--audio-start", type=float, default=12.0)
    ap.add_argument("--dur", type=float, default=17.4)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--seed", type=int, default=5)
    ap.add_argument("--preview", type=float)
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    n = int(round(a.dur * a.fps))

    if a.preview is not None:
        init_worker(a)
        buf = render(int(a.preview * a.fps))
        Image.frombytes("RGB", (W, H), np.frombuffer(buf, np.uint8).reshape(H, W, 3)[..., ::-1].tobytes()).save(a.out)
        print("wrote", a.out)
        return

    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
           "-s", f"{W}x{H}", "-r", str(a.fps), "-i", "-"]
    if a.audio:
        cmd += ["-ss", str(a.audio_start), "-t", str(a.dur), "-i", a.audio, "-map", "0:v", "-map", "1:a",
                "-c:a", "aac", "-b:a", "192k",
                "-af", f"afade=t=in:st=0:d=0.25,afade=t=out:st={a.dur - 1.0}:d=1.0"]
    cmd += ["-c:v", "libx264", "-preset", "slow", "-crf", "21", "-maxrate", "14M", "-bufsize", "28M",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-shortest", a.out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(a.workers, initializer=init_worker, initargs=(a,)) as pool:
        for i, buf in enumerate(pool.imap(render, range(n), chunksize=3)):
            ff.stdin.write(buf)
            if i % 30 == 0:
                print(f"\r{i}/{n}", end="", file=sys.stderr, flush=True)
    ff.stdin.close()
    ff.wait()
    print(f"\nwrote {a.out}  ({a.dur}s)")


if __name__ == "__main__":
    main()
