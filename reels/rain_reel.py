#!/usr/bin/env python3
"""
Procedural "cinemagraph" reel: a couple under one umbrella outside a bar at
night, in the rain. Black / red palette, seamless loop, 9:16 (1080x1920).

Everything is drawn with code (numpy + Pillow) and piped into ffmpeg.
Animation pulses are locked to a tempo (--bpm / --offset) so the cut lands on
the beat of the song you put under it.

    python3 reels/rain_reel.py --out reel.mp4                 # silent, 94 BPM
    python3 reels/rain_reel.py --bpm 124 --beats 32 --out reel.mp4
    python3 reels/rain_reel.py --audio song.mp3 --audio-start 41.2 --bpm 94 --out reel.mp4
"""
import argparse, math, os, subprocess, sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
HORIZON = 1300            # sidewalk line where the couple stands
FONT_DIR = "/usr/share/fonts"

# ----------------------------------------------------------------- helpers

def find_font(names):
    for root, _, files in os.walk(FONT_DIR):
        for n in names:
            if n in files:
                return os.path.join(root, n)
    return None

def blur(arr, r):
    """Gaussian blur on a float32 HxWx3 (or HxW) array via Pillow."""
    if arr.ndim == 2:
        im = Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8), "L")
        return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    im = Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8), "RGB")
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255

def fast_blur(arr, k):
    """Cheap wide blur: downscale and upscale back."""
    h, w = arr.shape[:2]
    im = Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8))
    im = im.resize((max(1, w // k), max(1, h // k)), Image.BILINEAR)
    im = im.resize((w, h), Image.BICUBIC)
    return np.asarray(im, np.float32) / 255

def radial(cx, cy, r, shape=(H, W)):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
    d2 = ((xx - cx) ** 2 + (yy - cy) ** 2) / (r * r)
    return np.exp(-d2)

def rgb(hexstr):
    h = hexstr.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


# ----------------------------------------------------------------- static layers

def build_static(seed):
    rng = np.random.default_rng(seed)
    img = np.zeros((H, W, 3), np.float32)

    # sky: near-black with a sick red haze low down
    t = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    img[:] = (rgb("#050407") * (1 - t) + rgb("#1a0a0e") * t)[:, :, None].transpose(0, 2, 1)[:, :, :]
    img = np.broadcast_to(img, (H, W, 3)).copy()

    pil = Image.fromarray((img * 255).astype(np.uint8))
    d = ImageDraw.Draw(pil)

    # far skyline
    x = -20
    while x < W:
        bw = rng.integers(60, 160)
        bh = rng.integers(250, 520)
        d.rectangle([x, HORIZON - 380 - bh, x + bw, HORIZON], fill=(14, 9, 13))
        for wy in range(HORIZON - 360 - bh, HORIZON - 400, 34):
            for wx in range(x + 10, x + bw - 14, 26):
                if rng.random() < 0.08:
                    c = (70, 28, 24) if rng.random() < 0.7 else (90, 70, 50)
                    d.rectangle([wx, wy, wx + 10, wy + 16], fill=c)
        x += bw + rng.integers(-10, 20)

    # left building (near), brick-dark
    d.rectangle([0, 260, 520, HORIZON], fill=(17, 11, 14))
    for row, wy in enumerate(range(340, HORIZON - 260, 170)):
        for wx in (60, 230, 390):
            lit = rng.random() < 0.18
            c = (58, 24, 22) if lit else (9, 7, 9)
            d.rectangle([wx, wy, wx + 90, wy + 120], fill=c)
            d.line([wx + 45, wy, wx + 45, wy + 120], fill=(12, 8, 10), width=4)

    # bar building (right)
    d.rectangle([540, 420, W, HORIZON], fill=(20, 10, 12))
    d.rectangle([540, 410, W, 440], fill=(30, 14, 16))          # cornice
    # awning
    d.polygon([(560, 760), (W, 760), (W, 840), (580, 840)], fill=(52, 8, 14))
    for sx in range(580, W, 50):
        d.polygon([(sx, 840), (sx + 25, 870), (sx + 50, 840)], fill=(52, 8, 14))
    # window frame
    d.rectangle([600, 900, 1050, 1210], fill=(8, 5, 6))
    # door
    d.rectangle([560, 930, 595, HORIZON], fill=(10, 6, 7))
    pil_arr = np.asarray(pil, np.float32) / 255

    # warm bar interior (separate layer so it can breathe on the beat)
    inner = np.zeros((H, W, 3), np.float32)
    win_mask = np.zeros((H, W), np.float32)
    win_mask[912:1198, 612:1038] = 1
    yy = np.linspace(0, 1, 286, dtype=np.float32)[:, None, None]
    inner[912:1198, 612:1038] = rgb("#ff7a3d") * (1 - yy) * 0.9 + rgb("#8a1420") * yy
    # bokeh lights + bottles inside
    bok = np.zeros((H, W, 3), np.float32)
    for _ in range(26):
        cx, cy = rng.uniform(630, 1020), rng.uniform(925, 1120)
        r = rng.uniform(8, 22)
        col = rgb("#ffcf8a") if rng.random() < 0.6 else rgb("#ff4a3a")
        sl = (slice(int(cy - 3 * r), int(cy + 3 * r)), slice(int(cx - 3 * r), int(cx + 3 * r)))
        g = radial(cx - sl[1].start, cy - sl[0].start, r,
                   (sl[0].stop - sl[0].start, sl[1].stop - sl[1].start))
        bok[sl] += g[..., None] * col * rng.uniform(0.4, 0.9)
    inner = (inner + bok) * win_mask[..., None]
    # silhouettes of people at the bar counter
    sil = Image.new("L", (W, H), 0)
    sd = ImageDraw.Draw(sil)
    for px in (690, 820, 965):
        hx = px + rng.integers(-10, 10)
        sd.ellipse([hx - 22, 1040, hx + 22, 1090], fill=255)
        sd.rounded_rectangle([hx - 45, 1080, hx + 45, 1200], 30, fill=255)
    sd.rectangle([612, 1150, 1038, 1198], fill=255)             # counter
    sil = np.asarray(sil.filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    inner *= (1 - 0.85 * sil[..., None])
    inner = blur(inner, 2.5)
    # mullions in front of the glow
    mull = np.zeros((H, W), np.float32)
    mull[905:1205, 820:830] = 1
    mull[1040:1048, 605:1045] = 1
    inner *= (1 - mull[..., None])

    # street lamp (left)
    lamp = Image.new("L", (W, H), 0)
    ld = ImageDraw.Draw(lamp)
    ld.rectangle([108, 600, 118, HORIZON], fill=255)
    ld.line([(113, 610), (150, 585), (200, 585)], fill=255, width=8)
    ld.polygon([(178, 585), (222, 585), (214, 612), (186, 612)], fill=255)
    lamp_m = np.asarray(lamp, np.float32) / 255
    base = pil_arr * (1 - lamp_m[..., None]) + rgb("#0a0709") * lamp_m[..., None]

    lights = {
        "lamp": radial(200, 615, 190) * 0.55 + radial(200, 615, 40) * 0.9,
        "cone": np.clip(1 - np.abs(np.mgrid[0:H, 0:W][1] - 200) /
                        (np.clip(np.mgrid[0:H, 0:W][0] - 600, 1, None) * 0.55 + 1), 0, 1)
                * (np.mgrid[0:H, 0:W][0] > 600) * np.exp(-(np.mgrid[0:H, 0:W][0] - 600) / 700.0),
        "window": radial(825, 1060, 420) * 0.8,
        "neon": radial(800, 640, 300),
    }
    lights["cone"] = lights["cone"].astype(np.float32)

    # neon sign "bar" + "open"
    neon_core = Image.new("L", (W, H), 0)
    nd = ImageDraw.Draw(neon_core)
    fpath = find_font(["Inter-BoldItalic.otf", "DejaVuSerif-Bold.ttf", "DejaVuSans.ttf"])
    f_big = ImageFont.truetype(fpath, 170) if fpath else ImageFont.load_default()
    f_small = ImageFont.truetype(fpath, 44) if fpath else ImageFont.load_default()
    nd.text((640, 520), "bar", font=f_big, fill=0, stroke_width=6, stroke_fill=255)
    neon_core = np.asarray(neon_core, np.float32) / 255
    open_core = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(open_core)
    od.rounded_rectangle([870, 935, 985, 990], 10, outline=255, width=3)
    od.text((883, 937), "open", font=f_small, fill=255)
    open_core = np.asarray(open_core, np.float32) / 255

    # ground texture / puddle map
    n = rng.random((H // 16, W // 16)).astype(np.float32)
    n = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC),
                   np.float32) / 255
    n = blur(n, 18)
    puddle = np.clip((n - 0.42) * 4.0, 0, 1)
    grit = rng.random((H, W)).astype(np.float32)

    return dict(base=base, inner=inner, lights=lights, neon=neon_core,
                open=open_core, puddle=puddle, grit=grit)


# ----------------------------------------------------------------- the couple

SS = 2                                   # supersampling for the figures
FX0, FY0, FX1, FY1 = 160, 560, 760, 1330 # figure layer box in frame coords

def curve_strip(spine, w0, w1):
    """Polygon around a polyline spine, tapering from width w0 to w1."""
    left, right = [], []
    n = len(spine)
    for i, (x, y) in enumerate(spine):
        x2, y2 = spine[min(i + 1, n - 1)]
        x1, y1 = spine[max(i - 1, 0)]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        w = (w0 + (w1 - w0) * i / (n - 1)) / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    return left + right[::-1]

def draw_couple(t, T, beat):
    """Returns (him, her, scarf, umbrella-drip points); masks in frame coords."""
    bw, bh = (FX1 - FX0) * SS, (FY1 - FY0) * SS
    him, her, scarf = (Image.new("L", (bw, bh), 0) for _ in range(3))
    d, g, ds = ImageDraw.Draw(him), ImageDraw.Draw(her), ImageDraw.Draw(scarf)
    P = lambda x, y: ((x - FX0) * SS, (y - FY0) * SS)
    ph = 2 * math.pi * t / T                      # loop phase
    gust = 0.6 + 0.4 * math.sin(ph * 2) + 0.15 * math.sin(ph * 7)

    # --- him (right, taller, back to camera, face never shown)
    hx = 482
    d.ellipse([*P(hx - 33, 762), *P(hx + 35, 842)], fill=255)           # head
    d.ellipse([*P(hx - 36, 758), *P(hx + 37, 812)], fill=255)           # hair volume
    d.polygon([P(hx - 15, 835), P(hx + 15, 835), P(hx + 20, 862), P(hx - 20, 862)], fill=255)
    d.polygon([P(hx - 22, 852), P(hx - 72, 866), P(hx - 92, 905), P(hx - 94, 1010),
               P(hx - 86, 1238), P(hx + 86, 1238), P(hx + 92, 1010), P(hx + 92, 905),
               P(hx + 74, 866), P(hx + 22, 852)], fill=255)             # coat
    d.polygon([P(hx - 56, 1236), P(hx - 12, 1236), P(hx - 16, 1292), P(hx - 52, 1292)], fill=255)
    d.polygon([P(hx + 12, 1236), P(hx + 56, 1236), P(hx + 54, 1292), P(hx + 16, 1292)], fill=255)
    d.ellipse([*P(hx - 60, 1284), *P(hx - 8, 1302)], fill=255)
    d.ellipse([*P(hx + 10, 1284), *P(hx + 62, 1302)], fill=255)
    # arm raised to the umbrella handle
    d.line([P(hx - 80, 890), P(hx - 92, 985), P(hx - 40, 968)], fill=255, width=30 * SS, joint="curve")

    # umbrella (his)
    ux, utop = 442, 600
    shaft_bottom = 975
    d.line([P(ux, utop - 26), P(ux, shaft_bottom)], fill=255, width=6 * SS)
    d.arc([*P(ux - 24, shaft_bottom - 22), *P(ux + 4, shaft_bottom + 10)], 0, 180, fill=255, width=6 * SS)
    canopy, tips = [], []
    R, ry = 250, 118
    wob = 5 * math.sin(ph * 5) * gust
    for i in range(0, 181, 5):
        a = math.radians(180 + i)
        canopy.append(P(ux + R * math.cos(a), utop + ry + ry * math.sin(a) + wob * math.cos(a)))
    ribs = 8
    for r in range(ribs, -1, -1):
        x = ux - R + 2 * R * r / ribs
        y = utop + ry + 8 * (1 - abs(r / ribs * 2 - 1)) + wob * (r / ribs * 2 - 1)
        canopy.append(P(x, y + 16))
        tips.append((x, y + 16))
        if r > 0:
            canopy.append(P(x - R / ribs / 2, y + 2))
    d.polygon(canopy, fill=255)

    # --- her (left, head resting on his shoulder)
    gx = 368
    tilt = 2.5 * math.sin(ph) + 0.8 * beat
    hcx, hcy = gx + 16 + tilt, 846
    g.ellipse([*P(hcx - 30, hcy - 36), *P(hcx + 30, hcy + 36)], fill=255)
    g.polygon([P(gx - 14, 875), P(gx + 26, 875), P(gx + 26, 900), P(gx - 14, 900)], fill=255)
    g.polygon([P(gx - 8, 892), P(gx - 56, 904), P(gx - 72, 940), P(gx - 66, 1060),
               P(gx - 52, 1090), P(gx - 74, 1250), P(gx + 72, 1250), P(gx + 56, 1090),
               P(gx + 66, 1060), P(gx + 72, 940), P(gx + 58, 904), P(gx + 20, 892)], fill=255)
    g.polygon([P(gx - 36, 1246), P(gx - 10, 1246), P(gx - 12, 1292), P(gx - 32, 1292)], fill=255)
    g.polygon([P(gx + 10, 1246), P(gx + 34, 1246), P(gx + 30, 1292), P(gx + 12, 1292)], fill=255)
    g.ellipse([*P(gx - 40, 1286), *P(gx - 6, 1300)], fill=255)
    g.ellipse([*P(gx + 6, 1286), *P(gx + 40, 1300)], fill=255)
    # arm hooked into his
    g.line([P(gx + 56, 930), P(gx + 74, 1040), P(hx - 60, 1030)], fill=255, width=24 * SS, joint="curve")

    # long hair, blown left by the wind
    for k in range(11):
        root_x = hcx - 22 + k * 5
        root_y = hcy - 20 + k * 3
        length = 250 + 40 * math.sin(k * 1.7)
        spine = []
        for i in range(16):
            s = i / 15
            sway = gust * 170 * s ** 0.95 + 22 * s * math.sin(ph * 3 + k * 0.9 - s * 5)
            spine.append(P(root_x - sway - 6 * s, root_y + s * length * 0.75 - gust * 70 * s * s))
        g.polygon(curve_strip(spine, 30 * SS, 2 * SS), fill=255)

    # red scarf: wrap at the neck, tail fluttering in the wind
    ds.rounded_rectangle([*P(gx - 34, 884), *P(gx + 42, 912)], 12 * SS, fill=255)
    spine = []
    for i in range(18):
        s = i / 17
        spine.append(P(gx - 16 - s * (110 + 80 * gust),
                       900 + s * 34 + 16 * math.sin(ph * 4 - s * 6) * s))
    ds.polygon(curve_strip(spine, 28 * SS, 14 * SS), fill=255)

    out = []
    for im in (him, her, scarf):
        im = im.resize((FX1 - FX0, FY1 - FY0), Image.LANCZOS)
        m = np.zeros((H, W), np.float32)
        m[FY0:FY1, FX0:FX1] = np.asarray(im, np.float32) / 255
        out.append(m)
    return out[0], out[1], out[2], tips


# ----------------------------------------------------------------- rain

class Rain:
    def __init__(self, T, seed, n=900, angle=0.22):
        rng = np.random.default_rng(seed + 1)
        self.T, self.angle = T, angle
        self.depth = rng.random(n) ** 1.6                       # 0 far .. 1 near
        self.x0 = rng.uniform(-300, W + 100, n)
        self.y0 = rng.uniform(0, H, n)
        self.loops = (6 + np.round(self.depth * 14)).astype(int)  # integer -> seamless
        self.len = 14 + self.depth ** 1.5 * 110
        self.wid = 1 + np.round(self.depth ** 2 * 2.4)
        # splashes on the ground
        self.sx = rng.uniform(0, W, 140)
        self.sy = HORIZON + 10 + rng.random(140) ** 0.8 * (H - HORIZON - 20)
        self.sph = rng.random(140)
        self.srep = rng.integers(8, 16, 140)

    def draw(self, t, light):
        layer = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(layer)
        span = H + 200
        y = (self.y0 + self.loops * span * (t / self.T)) % span - 100
        x = self.x0 + (y + 100) * self.angle
        for i in np.argsort(self.depth):
            xi, yi = x[i], y[i]
            if not (-50 < xi < W + 50):
                continue
            L = self.len[i]
            xs, ys = int(min(max(xi, 0), W - 1)), int(min(max(yi, 0), H - 1))
            a = 12 + 70 * self.depth[i] ** 2 + 210 * light[ys, xs]
            d.line([(xi, yi), (xi - L * self.angle, yi - L)], fill=int(min(a, 255)),
                   width=int(self.wid[i]))
        # ground splashes: expanding flat rings
        for i in range(len(self.sx)):
            p = (self.sph[i] + self.srep[i] * t / self.T) % 1.0
            if p < 0.35:
                q = p / 0.35
                persp = 0.4 + 0.6 * (self.sy[i] - HORIZON) / (H - HORIZON)
                r = (4 + 26 * q) * persp
                a = int((1 - q) * (90 + 160 * light[int(self.sy[i]), int(self.sx[i])]))
                d.ellipse([self.sx[i] - r, self.sy[i] - r * 0.28,
                           self.sx[i] + r, self.sy[i] + r * 0.28], outline=a, width=2)
        return np.asarray(layer, np.float32) / 255


# ----------------------------------------------------------------- frame

G = {}  # per-process globals

def init_worker(args):
    G["a"] = args
    G["s"] = build_static(args.seed)
    G["rain"] = Rain(args.T, args.seed)
    rng = np.random.default_rng(args.seed + 7)
    G["drips"] = rng.random(9)

def beat_env(t, bpm, offset):
    b = (t - offset) * bpm / 60.0
    frac = b - math.floor(b)
    bar_pos = math.floor(b) % 4
    accent = 1.0 if bar_pos == 0 else 0.55
    return accent * math.exp(-frac * 5.0), b

def render(fi):
    a, S = G["a"], G["s"]
    t = fi / a.fps
    T = a.T
    ph = 2 * math.pi * t / T
    beat, bnum = beat_env(t, a.bpm, a.offset)

    # neon: steady buzz + beat pulse + a dying-tube flicker (loop-safe)
    flick = 1.0
    cyc = (t / T * 3) % 1.0
    if 0.62 < cyc < 0.66 or 0.69 < cyc < 0.7:
        flick = 0.25
    neon_i = (0.85 + 0.35 * beat) * flick
    win_i = 0.92 + 0.12 * beat + 0.03 * math.sin(ph * 9)

    img = S["base"].copy()
    img += S["inner"] * win_i
    Lt = S["lights"]
    neon_glow = blur(S["neon"], 6) * 1.4 + fast_blur(S["neon"][..., None].repeat(3, 2), 12)[..., 0] * 2.0
    neon_col = rgb("#ff2240")
    img += (S["neon"] * 0.9)[..., None] * rgb("#ffd0d6") * neon_i
    img += neon_glow[..., None] * neon_col * neon_i
    img += (S["open"][..., None] * rgb("#ff3355") * 1.2 + blur(S["open"], 5)[..., None] * rgb("#ff1a3a")) * (0.7 + 0.3 * beat)
    img += Lt["neon"][..., None] * rgb("#5a0710") * neon_i * 0.6
    img += Lt["window"][..., None] * rgb("#3a120c") * win_i
    img += Lt["lamp"][..., None] * rgb("#ffcf9e") * 0.55
    img += Lt["cone"][..., None] * rgb("#3b2a22") * 0.5

    # couple
    him, her, scarf, tips = draw_couple(t, T, beat)
    def rims(m):
        r = np.clip(m - np.roll(m, -5, axis=1), 0, 1)
        r = np.maximum(r, np.clip(m - np.roll(m, -3, axis=0), 0, 1) * 0.5)   # top edge
        l = np.clip(m - np.roll(m, 4, axis=1), 0, 1)
        return blur(r, 1.2), blur(l, 1.2)
    # him first, then her in front
    img = img * (1 - him[..., None]) + rgb("#050304") * him[..., None]
    rr, rl = rims(him)
    img += rr[..., None] * rgb("#ff4a3a") * (0.9 + 0.4 * beat) + rl[..., None] * rgb("#ffd2a8") * 0.12
    her_all = np.clip(her + scarf, 0, 1)
    her_col = rgb("#0d0709") * (1 - scarf[..., None]) + scarf[..., None] * rgb("#a3101e") * (0.85 + 0.25 * neon_i)
    img = img * (1 - her_all[..., None]) + her_col * her_all[..., None]
    rr, rl = rims(her_all)
    img += rr[..., None] * rgb("#ff5a48") * (0.8 + 0.4 * beat) + rl[..., None] * rgb("#ffd2a8") * 0.18

    # light map for rain visibility
    light = np.clip(Lt["lamp"] * 1.2 + Lt["cone"] * 1.3 + Lt["window"] * 0.8 + Lt["neon"] * 0.6 * neon_i, 0, 1)

    # ---------- wet ground with reflections
    gh = H - HORIZON
    src = img[HORIZON - gh:HORIZON][::-1].copy()
    src = np.clip(src, 0, 1)
    refl = np.asarray(Image.fromarray((src * 255).astype(np.uint8))
                      .resize((W // 3, gh // 10), Image.BILINEAR)
                      .resize((W, gh), Image.BICUBIC), np.float32) / 255
    rows = np.arange(gh, dtype=np.float32)
    amp = 1 + rows / gh * 7
    shift = (amp * np.sin(rows * 0.05 + ph * 12) + amp * 0.4 * np.sin(rows * 0.13 - ph * 19)).astype(int)
    cols = (np.arange(W)[None, :] - shift[:, None]) % W
    refl = refl[np.arange(gh)[:, None], cols]
    pud = S["puddle"][HORIZON:]
    wet = (0.30 + 0.55 * pud)[..., None]
    ground = rgb("#0b080a") + (S["grit"][HORIZON:, :, None] - 0.5) * 0.025
    fade = np.exp(-rows / (gh * 1.4))[:, None, None]
    img[HORIZON:] = ground + refl * wet * fade * 1.25
    # sidewalk edge highlight
    img[HORIZON:HORIZON + 3] += rgb("#40181a") * 0.8

    # ---------- rain
    r = G["rain"].draw(t, light)
    img += r[..., None] * rgb("#d8c8cc") * 0.55

    # drips from the umbrella rim
    dl = Image.new("L", (W, H), 0)
    dd = ImageDraw.Draw(dl)
    for k, (x, y) in enumerate(tips):
        p = (G["drips"][k % len(G["drips"])] + 4 * t / T) % 1.0
        yy = y + p * p * 700
        if yy < HORIZON:
            dd.line([(x, yy), (x, yy + 14)], fill=200, width=3)
        else:
            q = min((yy - HORIZON) / 250, 1)
            dd.ellipse([x - 20 * q, HORIZON + 6 - 4 * q, x + 20 * q, HORIZON + 6 + 4 * q],
                       outline=int(150 * (1 - q)), width=2)
    img += (np.asarray(dl, np.float32) / 255)[..., None] * rgb("#ff9a8a") * 0.6

    # ---------- post: bloom, grade, vignette, camera, grain
    bright = np.clip(img - 0.55, 0, None)
    img += fast_blur(np.clip(bright, 0, 1), 16) * 0.9 + fast_blur(np.clip(bright, 0, 1), 40) * 0.6
    lum = img.mean(axis=2, keepdims=True)
    img = img * 0.88 + lum * rgb("#e05060") * 0.12            # pull toward red
    img = img + rgb("#0a0507") * (1 - np.clip(lum * 3, 0, 1))  # tinted blacks
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    vig = 1 - 0.65 * (((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H * 0.55) / (H * 0.62)) ** 2)
    img *= np.clip(vig, 0, 1)[..., None]
    img = img / (1 + img * 0.25) * 1.18                       # soft tone-map

    frame = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    zoom = 1.06 + 0.025 * math.sin(ph) + 0.006 * beat
    cw, ch = W / zoom, H / zoom
    cx = W / 2 + 10 * math.sin(ph * 2) - 15
    cy = H * 0.52 + 8 * math.sin(ph * 3 + 1)
    cx = min(max(cx, cw / 2), W - cw / 2)
    cy = min(max(cy, ch / 2), H - ch / 2)
    frame = frame.resize((W, H), Image.BICUBIC,
                         box=(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2))
    out = np.asarray(frame, np.float32)
    rng = np.random.default_rng(fi)
    out += rng.normal(0, 6, (H, W, 1))
    return np.clip(out, 0, 255).astype(np.uint8).tobytes()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="reel.mp4")
    ap.add_argument("--bpm", type=float, default=94.0)
    ap.add_argument("--beats", type=int, default=24, help="length in beats (loop length)")
    ap.add_argument("--offset", type=float, default=0.0, help="time of first beat in the clip, s")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--audio", help="optional audio file to mux under the video")
    ap.add_argument("--audio-start", type=float, default=0.0, help="where in the song to start, s")
    ap.add_argument("--preview", type=int, help="render only this frame to PNG")
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    a.T = a.beats * 60.0 / a.bpm
    nframes = int(round(a.T * a.fps))

    if a.preview is not None:
        init_worker(a)
        Image.frombytes("RGB", (W, H), render(a.preview)).save(a.out)
        print("wrote", a.out)
        return

    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(a.fps), "-i", "-"]
    if a.audio:
        cmd += ["-ss", str(a.audio_start), "-i", a.audio, "-map", "0:v", "-map", "1:a",
                "-c:a", "aac", "-b:a", "192k", "-af", f"afade=t=out:st={a.T - 0.6}:d=0.6", "-shortest"]
    cmd += ["-c:v", "libx264", "-preset", "slow", "-crf", "23", "-maxrate", "12M", "-bufsize", "24M", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart", a.out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(a.workers, initializer=init_worker, initargs=(a,)) as pool:
        for i, buf in enumerate(pool.imap(render, range(nframes), chunksize=2)):
            ff.stdin.write(buf)
            if i % 30 == 0:
                print(f"\r{i}/{nframes}", end="", file=sys.stderr, flush=True)
    ff.stdin.close()
    ff.wait()
    print(f"\nwrote {a.out}  ({a.T:.2f}s, {nframes} frames, {a.bpm} BPM)")


if __name__ == "__main__":
    main()
