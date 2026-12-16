"""Cut the generated textures into game modules and pack an atlas.

Default: assets/gen/raw_*.jpg at 8 px/m. PX=1: assets/gen/px/raw_*.png at 16 px/m.
Output: city/build/map/tex/atlas.webp + tex.json
Run: PX=1 python3 city/tools/build_textures.py
"""
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
PX = os.getenv("PX") == "1"
GEN = ROOT / "assets" / "gen"
if PX:
    GEN /= "px"
OUT = ROOT / "build" / "map" / "tex"
OUT.mkdir(parents=True, exist_ok=True)
PPM = 16 if PX else 8  # texture pixels per metre
FLOOR = 3.0      # metres per floor

# name: (floors in the picture, mode, manual crop (top, bottom) as fractions or None)
FACADES = {
    "khrush_panel": (5, "floors", None), "khrush_silicate": (5, "floors", None), "khrush_sand": (5, "floors", None),
    "khrush_red": (5, "floors", None), "panel9_white": (9, "floors", None), "panel9_beige": (9, "floors", None),
    "tower16": (16, "floors", None), "stalinka_yellow": (5, "floors", None), "stalinka_pink": (4, "floors", None),
    "modern": (10, "floors", None), "house_white": (1, "floors", None), "house_brick": (1, "floors", None),
    "house_siding": (2, "floors", None), "shops": (1, "shopfront", None), "school": (3, "floors", None),
    "kindergarten": (2, "floors", None), "hospital": (5, "floors", None), "office": (4, "floors", None),
    "industrial": (1, "stretch", None), "garages": (1, "stretch", None),
}
SURFACES = ["gr_snow", "gr_trodden", "gr_asphalt", "gr_sidewalk", "gr_ice", "gr_ore", "gr_quarry",
            "roof_slate", "roof_metal_red", "roof_metal_green", "roof_industrial"]
if PX:
    SURFACES.append("roof_flat")


def lum(a):
    return a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11


def trim_rows(a):
    """Drop sky above and street below the facade: rows with little structure or sky-blue colour."""
    L = lum(a)
    std = L.std(axis=1)
    std = np.convolve(std, np.ones(5) / 5, mode="same")
    blue = (a[..., 2].mean(1) - a[..., 0].mean(1)) > 25
    good = (std > max(14, np.percentile(std, 60) * 0.45)) & ~blue
    idx = np.where(good)[0]
    if len(idx) < 10:
        return 0, a.shape[0]
    return int(idx[0]), int(idx[-1]) + 1


def period(profile, lo, hi):
    p = profile - profile.mean()
    best, bl = None, -1e18
    for lag in range(max(2, lo), min(len(p) - 2, hi) + 1):
        v = np.dot(p[:-lag], p[lag:]) / (len(p) - lag)
        if v > bl:
            best, bl = lag, v
    return best


def quantize(im, colors=48):
    rgb = im.convert("RGB").quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    return rgb


def tileable_x(a, q):
    """Crop to a whole number of bays (period q) starting where the columns match best."""
    W = a.shape[1]
    n = max(1, int((W * 0.85) // q))
    L = lum(a)
    best, bx = 1e18, 0
    for x0 in range(0, W - n * q):
        d = np.abs(L[:, x0] - L[:, x0 + n * q]).mean()
        if d < best:
            best, bx = d, x0
    return a[:, bx:bx + n * q]


def pixel_facade(name, floors, mode):
    """The PNGs already wrap horizontally. Cut on their pixel grid, without photo heuristics."""
    im = Image.open(GEN / f"raw_fac_{name}.png").convert("RGB")
    h = round(PPM * FLOOR)
    if mode == "stretch":
        return {"s": im}
    # Floors start at the bottom. Shops retain the apartment row above the storefront.
    def strip(i):
        y = im.height - (i + 1) * h
        return im.crop((0, y, im.width, y + h))

    top = im.height - floors * h
    if top < 0 or (mode == "floors" and top >= h):
        raise ValueError(f"{name}: expected {floors} floors of {h}px plus optional cornice")
    out = {"g": strip(0)}
    if mode == "floors":
        out["f"] = strip(floors // 2)
        if top:
            out["t"] = im.crop((0, 0, im.width, top))
    return out


def facade(name, floors, mode):
    if PX:
        return pixel_facade(name, floors, mode)
    im = Image.open(GEN / f"raw_fac_{name}.jpg").convert("RGB")
    a = np.asarray(im).astype(np.float32)
    t0, t1 = trim_rows(a)
    a = a[t0:t1]
    H, W = a.shape[:2]
    colprof = lum(a).mean(axis=0)
    q = period(colprof, W // 24, W // 3) or W
    a = tileable_x(a, q)
    if mode == "stretch":
        img = Image.fromarray(a.astype(np.uint8))
        h = round(H * PPM * 3.0 / H) if name == "garages" else round(PPM * 9)  # garages 3 m, halls ~9 m (stretched to the wall)
        w = round(img.width * h / img.height)
        return {"s": quantize(img.resize((w, h), Image.LANCZOS))}
    if mode == "shopfront":
        # the shop windows are the bottom part of the picture
        rowprof = lum(a).std(axis=1)
        b = a[int(H * 0.42):]
        img = Image.fromarray(b.astype(np.uint8))
        h = round(PPM * FLOOR)
        w = round(img.width * h / img.height)
        return {"g": quantize(img.resize((w, h), Image.LANCZOS))}
    rowprof = lum(a).mean(axis=1)
    p0 = H / floors
    p = period(rowprof, int(p0 * 0.8), int(p0 * 1.2)) if floors > 1 else H
    p = p or int(p0)
    top = H - floors * p
    out = {}
    scale = PPM * FLOOR / p
    w = max(8, round(a.shape[1] * scale))
    def strip(r0, r1, hh):
        img = Image.fromarray(a[max(0, r0):r1].astype(np.uint8))
        return quantize(img.resize((w, hh), Image.LANCZOS))
    out["g"] = strip(H - p, H, round(PPM * FLOOR))
    if floors > 1:
        k = max(1, floors // 2)
        out["f"] = strip(H - (k + 1) * p, H - k * p, round(PPM * FLOOR))
    else:
        out["f"] = out["g"]
    if top > p * 0.12:
        out["t"] = strip(max(0, top - int(p * 0.15)), top + 1, max(2, round(min(top, p * 0.6) * scale)))
    return out


def lit_mask(img, name=None):
    """Window glass of a facade module turned into warm light (everything else transparent): the night layer."""
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    L = a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11
    if PX:
        # Separate blue glass from violet shadows and remove thin frame highlights.
        r, g, b = a.transpose(2, 0, 1)
        glass = (b - r > 49) & (g - r > 13) & (b - g > 15) & (g > 49) & (g < 175)
        if name == "shops":
            glass = (r > 194) & (g > 128) & (r - b > 50)
        elif name == "atb_blue":
            glass[:img.height // 3] = False  # blue fascia
        elif name == "house_white":
            glass[:10] = False  # painted cornice
            glass[:, 66:88] = False  # painted front door
        elif name == "garages":
            glass[:6] = glass[16:] = False  # strip windows above the gates
        if name != "garages":  # retain the narrow garage panes
            mask = Image.fromarray(glass.astype(np.uint8))
            glass = np.asarray(mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)))
        L = (L // 16) * 16
    else:
        med = np.median(a.reshape(-1, 3), axis=0)
        d = np.abs(a - med).sum(-1)
        glass = (d > 70) & (a[..., 2] >= a[..., 0] - 8) & (L < 205) & (L > 25)
    out = np.zeros(a.shape[:2] + (4,), np.uint8)
    warm = np.stack([255 - (L * 0.1), 205 + L * 0.15, 120 + L * 0.25], -1).clip(0, 255)
    out[..., :3] = warm.astype(np.uint8)
    out[..., 3] = np.where(glass, 255, 0)
    return Image.fromarray(out, "RGBA")


def seamless(img):
    """Blend the image with itself shifted by half, so it tiles without seams."""
    a = np.asarray(img).astype(np.float32)
    h, w = a.shape[:2]
    b = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    yy, xx = np.mgrid[0:h, 0:w]
    m = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / (min(h, w) * 0.25)
    m = np.clip(m, 0, 1)[..., None]
    return Image.fromarray((a * m + b * (1 - m)).astype(np.uint8))


# winter palette for the ground: (base colour, amount of the generated detail kept)
TONE = {"gr_snow": ("#e6ecf2", 0.55), "gr_trodden": ("#dce3ea", 0.45), "gr_asphalt": ("#7b8189", 0.6), "gr_sidewalk": ("#cdd3da", 0.42),
        "gr_ice": ("#cfe0ea", 0.45), "gr_ore": ("#cbb1a6", 0.45), "gr_quarry": ("#9b5d42", 0.9)}


def surface(name):
    if PX:
        return Image.open(GEN / f"raw_{name}.png").convert("RGB").resize((256, 256), Image.Resampling.NEAREST)
    im = Image.open(GEN / f"raw_{name}.jpg").convert("RGB")
    s = min(im.size)
    im = im.crop((0, 0, s, s)).resize((256, 256), Image.LANCZOS)
    im = seamless(im)
    if name in TONE:
        base, amp = TONE[name]
        a = np.asarray(im).astype(np.float32)
        bc = np.array([int(base[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        a = bc + (a - a.reshape(-1, 3).mean(0)) * amp
        im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    return quantize(im, 40)


def main():
    pieces = {}
    meta = {"ppm": PPM, "floor": FLOOR, "fac": {}, "sur": {}}
    for name, (floors, mode, _crop) in FACADES.items():
        if not PX and not (GEN / f"raw_fac_{name}.jpg").exists():
            print("missing", name)
            continue
        mods = facade(name, floors, mode)
        meta["fac"][name] = {}
        for k, img in list(mods.items()):
            pieces[f"fac:{name}:{k}"] = img.convert("RGBA")
            if k in ("g", "f", "s"):
                pieces[f"fac:{name}:{k}L"] = lit_mask(img, name)
        a = np.asarray((mods.get("f") or mods.get("s") or mods.get("g")).convert("RGB")).reshape(-1, 3)
        meta["fac"][name]["col"] = "#%02x%02x%02x" % tuple(int(v) for v in np.median(a, axis=0))
    for name in ("atb_dark", "atb_blue"):  # whole shopfronts, drawn once across the main wall
        f = GEN / f"raw_fac_{name}.png" if PX else GEN / "v2" / f"{name}_c.png"
        if not PX and not f.exists():
            continue
        img = Image.open(f).convert("RGB") if PX else quantize(Image.open(f), 64)
        pieces[f"fac:{name}:w"] = img.convert("RGBA")
        pieces[f"fac:{name}:wL"] = lit_mask(img, name)
        a = np.asarray(img).reshape(-1, 3)
        meta["fac"][name] = {"col": "#%02x%02x%02x" % tuple(int(v) for v in np.median(a, axis=0))}
    for name in SURFACES:
        if PX or (GEN / f"raw_{name}.jpg").exists():
            pieces[f"sur:{name}"] = surface(name)
    # shelf packing
    W = 2048
    items = sorted(pieces.items(), key=lambda kv: -kv[1].height)
    x = y = rowh = 0
    pos = {}
    for key, img in items:
        if x + img.width > W:
            x, y, rowh = 0, y + rowh + 2, 0
        pos[key] = (x, y, img.width, img.height)
        x += img.width + 2
        rowh = max(rowh, img.height)
    H = y + rowh
    atlas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for key, img in pieces.items():
        atlas.paste(img, pos[key][:2])
        kind, name, *rest = key.split(":")
        rect = list(pos[key])
        if kind == "fac":
            meta["fac"][name][rest[0]] = rect
        else:
            meta["sur"][name] = rect
    atlas.save(OUT / "atlas.webp", lossless=True, quality=100, method=6)
    (OUT / "tex.json").write_text(json.dumps(meta, separators=(",", ":")))
    print("atlas", atlas.size, "pieces", len(pieces), (OUT / "atlas.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
