"""Turn the generated sprite sheets (city/assets/raw/*.jpg, magenta background)
into game atlases (city/public/assets/*.webp) plus a manifest of sprite rects.

Run:  python3 city/tools/process_assets.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "assets" / "raw"
OUT = ROOT / "public" / "assets"
OUT.mkdir(parents=True, exist_ok=True)

SCALE = 0.5  # atlases keep half the source resolution


def key_magenta(img):
    """RGBA array with the magenta background (and its pink fringe) made transparent."""
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    pinkness = np.minimum(r, b) - g  # high for magenta, low for real colours
    bg = (pinkness > 110) & (np.abs(r - b) < 90)
    # Fringe: pinkish pixels touching the background are JPEG/antialias bleed.
    near_bg = ndimage.binary_dilation(bg, iterations=2)
    fringe = near_bg & (pinkness > 45) & (np.abs(r - b) < 110)
    transparent = bg | fringe
    # Remove isolated specks of noise inside the background.
    solid = ndimage.binary_opening(~transparent, iterations=1)
    alpha = np.where(solid, 255, 0).astype(np.uint8)
    rgba = np.dstack([a.astype(np.uint8), alpha])
    return rgba


def components(alpha, merge=10, min_frac=0.002):
    """Bounding boxes of separate objects, merged generously (smoke stays with its chimney)."""
    mask = alpha > 0
    grown = ndimage.binary_dilation(mask, iterations=merge)
    labels, n = ndimage.label(grown)
    boxes = []
    total = mask.size
    for sl in ndimage.find_objects(labels):
        ys, xs = sl
        sub = mask[ys, xs]
        if sub.sum() < total * min_frac:
            continue
        rows = np.where(sub.any(1))[0]
        cols = np.where(sub.any(0))[0]
        boxes.append((xs.start + cols[0], ys.start + rows[0], xs.start + cols[-1] + 1, ys.start + rows[-1] + 1))
    # reading order: cluster into rows by vertical centre
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, cur = [], []
    for b in boxes:
        if cur and (b[1] + b[3]) / 2 - (cur[-1][1] + cur[-1][3]) / 2 > (b[3] - b[1]) * 0.5:
            rows.append(cur)
            cur = []
        cur.append(b)
    if cur:
        rows.append(cur)
    ordered = []
    for row in rows:
        ordered.extend(sorted(row, key=lambda b: b[0]))
    return ordered


def save_atlas(name, rgba, boxes, names, pad=2):
    """Pack the given boxes into a compact atlas, scaled by SCALE."""
    assert len(boxes) == len(names), f"{name}: found {len(boxes)} sprites, expected {len(names)}"
    src = Image.fromarray(rgba, "RGBA")
    sprites = []
    for (x0, y0, x1, y1), key in zip(boxes, names):
        crop = src.crop((x0, y0, x1, y1))
        w, h = max(1, round(crop.width * SCALE)), max(1, round(crop.height * SCALE))
        sprites.append((key, crop.resize((w, h), Image.LANCZOS)))
    # simple shelf packing
    width = 1024
    x = y = shelf = 0
    rects = {}
    for key, im in sprites:
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + pad, 0
        rects[key] = [x, y, im.width, im.height]
        x += im.width + pad
        shelf = max(shelf, im.height)
    atlas = Image.new("RGBA", (width, y + shelf), (0, 0, 0, 0))
    for key, im in sprites:
        rx, ry, _, _ = rects[key]
        atlas.paste(im, (rx, ry))
    atlas.save(OUT / f"{name}.webp", quality=90, method=6)
    return {"image": f"assets/{name}.webp", "frames": rects}


manifest = {}

# 01 tiles: 4x4 grid of opaque tiles -> 64px tiles atlas
TILE_NAMES = ["grass", "flowers", "dirt", "sand", "water", "deepwater", "road_v", "road_corner",
              "road_t", "road_x", "highway_v", "bridge", "plaza", "wheat", "farmland", "forest"]
img = Image.open(RAW / "01_tiles.jpg")
rgba = key_magenta(img)
boxes = components(rgba[..., 3], merge=2, min_frac=0.01)
T = 64
atlas = Image.new("RGBA", (T * 4, T * 4))
frames = {}
src = Image.fromarray(rgba, "RGBA")
assert len(boxes) == 16, len(boxes)
for i, ((x0, y0, x1, y1), key) in enumerate(zip(boxes, TILE_NAMES)):
    inset = 6  # trim the pinkish border of each tile
    crop = src.crop((x0 + inset, y0 + inset, x1 - inset, y1 - inset)).convert("RGB")
    tile = crop.resize((T, T), Image.LANCZOS)
    atlas.paste(tile, ((i % 4) * T, (i // 4) * T))
    frames[key] = [(i % 4) * T, (i // 4) * T, T, T]
atlas.save(OUT / "tiles.webp", quality=90, method=6)
manifest["tiles"] = {"image": "assets/tiles.webp", "frames": frames}

SHEETS = {
    "houses": ("02_houses.jpg", ["house1", "house2", "house3", "house4", "house5", "house6"], 8),
    "buildings": ("03_buildings.jpg", ["townhall", "shop", "cafe", "bank", "factory", "barn", "gas", "station"], 8),
    "decor": ("06_decor.jpg", ["oak", "pine", "bush", "flowerbed", "fence", "lamp", "bench", "fountain", "mailbox",
                              "rock", "haystack", "well", "signpost", "pond", "autumn", "bin", "busstop", "crane"], 8),
    "icons": ("07_icons.jpg", ["coin", "house", "job", "heart", "star", "search", "pin", "people", "hammer",
                              "growth", "crown", "plane"], 10),
    "vehicles": ("05_vehicles.jpg", [f"{v}_{d}" for v in ["car", "truck", "bus", "tractor"]
                                     for d in ["down", "left", "right", "up"]], 6),
    "market": ("10_market_scene.jpg", ["market"], 12),
    "farmhouse": ("11_farmhouse_scene.jpg", ["farmhouse"], 12),
}
for name, (file, names, merge) in SHEETS.items():
    rgba = key_magenta(Image.open(RAW / file))
    boxes = components(rgba[..., 3], merge=merge)
    manifest[name] = save_atlas(name, rgba, boxes, names)

# 04 resident: fixed 4x4 grid, same crop box in every cell so frames line up
rgba = key_magenta(Image.open(RAW / "04_resident.jpg"))
H, W = rgba.shape[:2]
cw, ch = W // 4, H // 4
alpha = rgba[..., 3] > 0
union = None
for r in range(4):
    for c in range(4):
        cell = alpha[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        rows, cols = np.where(cell.any(1))[0], np.where(cell.any(0))[0]
        b = (cols[0], rows[0], cols[-1] + 1, rows[-1] + 1)
        union = b if union is None else (min(union[0], b[0]), min(union[1], b[1]), max(union[2], b[2]), max(union[3], b[3]))
FW, FH = 24, 36  # frame size in atlas
src = Image.fromarray(rgba, "RGBA")
atlas = Image.new("RGBA", (FW * 4, FH * 4))
for r in range(4):
    for c in range(4):
        crop = src.crop((c * cw + union[0], r * ch + union[1], c * cw + union[2], r * ch + union[3]))
        atlas.paste(crop.resize((FW, FH), Image.LANCZOS), (c * FW, r * FH))
atlas.save(OUT / "resident.webp", quality=90, method=6)
manifest["resident"] = {"image": "assets/resident.webp", "frameW": FW, "frameH": FH,
                        "rows": ["down", "left", "right", "up"], "frames": 4}

(OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))
print("ok", {k: len(v.get("frames", {})) if isinstance(v.get("frames"), dict) else v.get("frames") for k, v in manifest.items()})
