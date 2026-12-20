"""Preview vehicle models as a contact sheet: 8 headings per model, at the game's pixel density, upscaled x3.
python3 tools/veh_preview.py bus_laz,tram_t3 out.png [models_dir]   (SCULTA=path/to/sculta)
Models are read from tools/models/<name>.sculta (or models_dir). Paint is shown as is (cars get a sample colour)."""
import sys, os, tempfile, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render3d as R
from PIL import Image
names = sys.argv[1].split(','); out = sys.argv[2] if len(sys.argv) > 2 else 'prev.png'
mdir = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
rows = []
for n in names:
    text = open(os.path.join(mdir, n + '.sculta')).read()
    with tempfile.TemporaryDirectory() as td: ms = R.sculta_meshes(text, td, n)
    if ms is None: print('failed', n); continue
    if n.startswith('car_') and n != 'car_police': ms = [(t, [*((0.75, 0.1, 0.1) if 'paint' in col[4:] else col[:3]), *col[3:]]) for t, col in ms]
    cells = [R.raster(ms, heading=k * 2 * np.pi / 8 + 0.3, snow=False, ppm=R.vppm(n))[0] for k in range(8)]
    W = max(i.width for i in cells); H = max(i.height for i in cells)
    row = Image.new('RGBA', (W * 8, H + 4), (88, 96, 108, 255))
    for k, i in enumerate(cells): row.paste(i, (k * W + (W - i.width) // 2, 2 + (H - i.height) // 2), i)
    rows.append(row)
S = Image.new('RGBA', (max(r.width for r in rows), sum(r.height for r in rows)), (88, 96, 108, 255)); y = 0
for r in rows: S.paste(r, (0, y)); y += r.height
S = S.resize((S.width * 3, S.height * 3), Image.NEAREST); S.save(out); print(out, S.size)
