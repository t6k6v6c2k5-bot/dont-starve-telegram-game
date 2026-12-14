"""Make coarser overview levels (8 and 32 m/px) from the baked 2 m/px tiles and list them in meta.json.
  python3 tools/raster_pyramid.py build/map
"""
import json, os, sys
from PIL import Image

out = sys.argv[1]
meta = json.load(open(os.path.join(out, "meta.json")))
base = 2
span = 512 * base
nx, ny = -(-meta["w"] // span), -(-meta["h"] // span)
mosaic = Image.new("RGB", (nx * 512, ny * 512), (230, 237, 243))
for j in range(ny):
    for i in range(nx):
        p = os.path.join(out, "r", str(base), f"{i}_{j}.webp")
        if os.path.exists(p):
            mosaic.paste(Image.open(p).convert("RGB"), (i * 512, j * 512))
raster = [{"mpp": base, "tiles": [[i, j] for j in range(ny) for i in range(nx) if os.path.exists(os.path.join(out, "r", str(base), f"{i}_{j}.webp"))]}]
for mpp in (8, 32):
    f = mpp // base
    img = mosaic.resize((mosaic.width // f, mosaic.height // f), Image.LANCZOS)
    d = os.path.join(out, "r", str(mpp)); os.makedirs(d, exist_ok=True)
    tiles = []
    for j in range(-(-img.height // 512)):
        for i in range(-(-img.width // 512)):
            tile = Image.new("RGB", (512, 512), (230, 237, 243))
            tile.paste(img.crop((i * 512, j * 512, min(img.width, i * 512 + 512), min(img.height, j * 512 + 512))), (0, 0))
            tile.save(os.path.join(d, f"{i}_{j}.webp"), quality=88)
            tiles.append([i, j])
    raster.append({"mpp": mpp, "tiles": tiles})
    if mpp == 32:
        img.save(os.path.join(out, "overview.webp"), quality=85)
meta["raster"] = raster
meta["v"] = int(__import__("time").time())
json.dump(meta, open(os.path.join(out, "meta.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print({r["mpp"]: len(r["tiles"]) for r in raster})
