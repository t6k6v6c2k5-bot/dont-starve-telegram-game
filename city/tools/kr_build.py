"""Turn kr_raw.json (see osm_extract.py) into map tiles for the Kryvyi Rih renderer.

  python3 city/tools/kr_build.py kr_raw.json city/build/map

Output:
  meta.json              bounds, tile size, district labels, landmarks
  t/<i>_<j>.json         vector tile (512 m): areas, water, roads, rails, buildings, points
  homes/<page>.json      apartments for residents, ordered from the city centre outwards

Coordinates are metres east/south of the NW corner of BBOX, stored in tiles as integers in
half-metre units relative to the tile origin and delta-encoded.
Map data © OpenStreetMap contributors, ODbL.
"""
import json
import math
import os
import sys
from collections import defaultdict

import numpy as np
from shapely import STRtree
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

BBOX = (33.20, 47.74, 33.58, 48.12)
LON0, LAT0 = BBOX[0], BBOX[3]
KX = 111320 * math.cos(math.radians(47.93))
KY = 110574
TS = 512                       # tile size, metres
Q = 2                          # quantisation: units per metre
CENTER = (33.393997, 47.905618)  # city council, 95 kvartal
W = (BBOX[2] - BBOX[0]) * KX
H = (BBOX[3] - BBOX[1]) * KY
NX, NY = math.ceil(W / TS), math.ceil(H / TS)


def proj(lon, lat):
    return ((lon - LON0) * KX, (LAT0 - lat) * KY)


def h32(*parts):
    s = ":".join(map(str, parts)).encode()
    h = 2166136261
    for b in s:
        h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return h


def rnd(*parts):
    return (h32(*parts) % 100000) / 100000


# ---------------------------------------------------------------- classification
AREA_Z = ["farm", "meadow", "res", "com", "ind", "rail", "garages", "allot", "cem", "school", "park", "grass",
          "scrub", "wood", "wet", "quarry", "rock", "tail", "sand", "water", "parking", "pitch", "play", "market"]


def area_class(t):
    lu, nat, lei, am = t.get("landuse"), t.get("natural"), t.get("leisure"), t.get("amenity")
    if nat == "water" or t.get("water") or lu in ("reservoir", "basin"):
        return "water"
    if lu == "landfill" or t.get("water") == "tailings":
        return "tail"
    if lu == "quarry":
        return "quarry"
    if nat == "bare_rock":
        return "rock"
    if nat == "sand":
        return "sand"
    if nat == "wood" or lu == "forest":
        return "wood"
    if nat in ("scrub", "heath"):
        return "scrub"
    if nat == "wetland":
        return "wet"
    if lu in ("farmland", "orchard"):
        return "farm"
    if lu == "meadow" or nat == "grassland":
        return "meadow"
    if lu == "grass":
        return "grass"
    if lei in ("park", "garden", "recreation_ground"):
        return "park"
    if lei in ("stadium", "pitch", "sports_centre"):
        return "pitch"
    if lei == "playground":
        return "play"
    if am == "parking":
        return "parking"
    if am == "marketplace":
        return "market"
    if am in ("school", "kindergarten", "university", "hospital"):
        return "school"
    if lu == "residential":
        return "res"
    if lu in ("commercial", "retail"):
        return "com"
    if lu in ("industrial", "brownfield", "construction"):
        return "ind"
    if lu == "railway":
        return "rail"
    if lu == "garages":
        return "garages"
    if lu == "allotments":
        return "allot"
    if lu == "cemetery":
        return "cem"
    return None


ROAD = {  # class code, width m
    "motorway": ("pri", 16), "trunk": ("pri", 15), "primary": ("pri", 14), "secondary": ("sec", 11),
    "tertiary": ("ter", 9), "residential": ("res", 7), "unclassified": ("res", 6.5), "living_street": ("res", 5.5),
    "pedestrian": ("ped", 7), "service": ("svc", 4.2), "track": ("trk", 3.6), "footway": ("foot", 2.2), "path": ("path", 1.6),
}
RAIL = {"rail": "rail", "light_rail": "lrt", "subway": "lrt", "tram": "tram", "narrow_gauge": "rail"}
RIVER_W = {"river": 14, "canal": 6, "stream": 3, "ditch": 1.5}

BKIND = {
    "apartments": "apt", "residential": "apt", "dormitory": "apt",
    "house": "house", "detached": "house", "semidetached_house": "house", "bungalow": "house", "terrace": "house", "farm": "house",
    "allotment_house": "dacha", "hut": "dacha", "cabin": "dacha", "shed": "shed", "greenhouse": "shed",
    "garages": "garage", "garage": "garage", "carport": "garage",
    "industrial": "ind", "warehouse": "ind", "factory": "ind", "manufacture": "ind", "hangar": "ind", "storage_tank": "tank", "silo": "tank",
    "retail": "com", "commercial": "com", "supermarket": "com", "kiosk": "kiosk", "office": "com", "train_station": "com", "hotel": "com",
    "school": "school", "kindergarten": "school", "university": "school", "college": "school",
    "hospital": "hosp", "clinic": "hosp",
    "church": "church", "cathedral": "church", "chapel": "church", "temple": "church", "mosque": "church", "synagogue": "church",
    "roof": "roof", "ruins": "ruin", "service": "svc", "transformer_tower": "svc", "public": "com", "civic": "com", "government": "com",
}
KINDS = ["apt", "house", "dacha", "shed", "garage", "ind", "tank", "com", "kiosk", "school", "hosp", "church", "roof", "ruin", "svc"]


# ---------------------------------------------------------------- geometry helpers
def ring_xy(ring):
    return [proj(lon, lat) for lon, lat in ring]


def to_poly(rings):
    polys = []
    for r in rings:
        if len(r["outer"]) < 4:
            continue
        try:
            p = Polygon(ring_xy(r["outer"]), [ring_xy(h) for h in r["holes"] if len(h) >= 4])
            if not p.is_valid:
                p = p.buffer(0)
            if not p.is_empty:
                polys.append(p)
        except Exception:
            pass
    if not polys:
        return None
    return unary_union(polys) if len(polys) > 1 else polys[0]


def polys_of(g):
    if g is None or g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, "geoms", []) if isinstance(p, Polygon)]


def lines_of(g):
    if g is None or g.is_empty:
        return []
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, MultiLineString):
        return list(g.geoms)
    return [l for l in getattr(g, "geoms", []) if isinstance(l, LineString)]


def enc(coords, ox, oy, closed=False):
    pts = list(coords)
    if closed and len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    out, px, py = [], 0, 0
    for i, (x, y) in enumerate(pts):
        qx, qy = round((x - ox) * Q), round((y - oy) * Q)
        if i and qx == px and qy == py:
            continue
        out += [qx - px, qy - py] if i else [qx, qy]
        px, py = qx, qy
    return out


def tile_of(x, y):
    return int(x // TS), int(y // TS)


def tile_box(i, j, m=0):
    return box(i * TS - m, j * TS - m, (i + 1) * TS + m, (j + 1) * TS + m)


def tiles_for_bounds(b, m=0):
    i0, j0 = max(0, int((b[0] - m) // TS)), max(0, int((b[1] - m) // TS))
    i1, j1 = min(NX - 1, int((b[2] + m) // TS)), min(NY - 1, int((b[3] + m) // TS))
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            yield i, j


# ---------------------------------------------------------------- main
def main(src, out):
    raw = json.load(open(src, encoding="utf-8"))
    tiles = defaultdict(lambda: {"a": [], "r": [], "l": [], "w": [], "b": [], "p": [], "n": []})
    names = defaultdict(dict)

    def name_id(key, name):
        d = names[key]
        if name not in d:
            d[name] = len(d)
            tiles[key]["n"].append(name)
        return d[name]

    # ---- areas
    area_geoms, area_cls = [], []
    for a in raw["areas"]:
        cls = area_class(a["tags"])
        if not cls:
            continue
        g = to_poly(a["rings"])
        if g is None or g.area < 30:
            continue
        tol = 2.0 if g.area > 2e5 else 0.6
        g = g.simplify(tol, preserve_topology=True)
        area_geoms.append(g)
        area_cls.append(cls)
    print("areas", len(area_geoms))
    big = []
    for g, cls in zip(area_geoms, area_cls):
        z = AREA_Z.index(cls)
        if cls in ("water", "quarry", "tail", "rock") and g.area > 40000:
            # large pits, ponds and tailings stay whole, so their shores have no seams at tile edges
            for p in polys_of(g.simplify(1.5, preserve_topology=True)):
                rings = [enc(p.exterior.coords, 0, 0, True)] + [enc(h.coords, 0, 0, True) for h in p.interiors if Polygon(h).area > 50]
                big.append([z, round(p.area)] + rings)
            continue
        for i, j in tiles_for_bounds(g.bounds):
            tb = tile_box(i, j, 2)
            c = g.intersection(tb) if not tb.contains(g) else g
            for p in polys_of(c):
                if p.area < 4:
                    continue
                ox, oy = i * TS, j * TS
                rings = [enc(p.exterior.coords, ox, oy, True)] + [enc(h.coords, ox, oy, True) for h in p.interiors if Polygon(h).area > 8]
                tiles[(i, j)]["a"].append([z, round(p.area)] + rings)

    land_tree = STRtree(area_geoms)

    def landuse_at(pt):
        best = None
        for k in land_tree.query(pt):
            if area_geoms[k].contains(pt):
                c = area_cls[k]
                if c in ("res", "ind", "allot", "garages", "rail", "quarry", "com", "school", "cem", "farm"):
                    if best is None or area_geoms[k].area < best[1]:
                        best = (c, area_geoms[k].area)
        return best[0] if best else None

    # ---- rivers (lines)
    for r in raw["rivers"]:
        ww = r["tags"].get("waterway")
        if r["tags"].get("tunnel"):
            continue
        ln = LineString([proj(*p) for p in r["pts"]]).simplify(1.0)
        for i, j in tiles_for_bounds(ln.bounds, 10):
            for part in lines_of(ln.intersection(tile_box(i, j, 4))):
                tiles[(i, j)]["w"].append([RIVER_W.get(ww, 3)] + enc(part.coords, i * TS, j * TS))

    # ---- roads
    road_lines, road_meta = [], []
    for r in raw["roads"]:
        t = r["tags"]
        cls, wid = ROAD[t["highway"]]
        if t.get("tunnel") in ("yes", "building_passage") and cls in ("foot", "path", "svc"):
            continue
        if t.get("highway") == "service" and t.get("service") in ("parking_aisle", "drive-through"):
            wid = 3.6
        if t.get("lanes"):
            try:
                wid = max(wid, int(t["lanes"]) * 3.3)
            except ValueError:
                pass
        ln = LineString([proj(*p) for p in r["pts"]]).simplify(0.4)
        if ln.length < 1:
            continue
        name = t.get("name") or t.get("name:uk")
        flags = (1 if t.get("bridge") else 0) | (2 if t.get("tunnel") else 0)
        if cls in ("pri", "sec", "ter", "res") and name:
            road_lines.append(ln)
            road_meta.append((cls, name))
        for i, j in tiles_for_bounds(ln.bounds, 10):
            for part in lines_of(ln.intersection(tile_box(i, j, 3))):
                nid = name_id((i, j), name) if name and cls in ("pri", "sec", "ter", "res", "ped") else -1
                tiles[(i, j)]["r"].append([["pri", "sec", "ter", "res", "ped", "svc", "trk", "foot", "path"].index(cls), round(wid * 2), flags, nid] + enc(part.coords, i * TS, j * TS))
    road_tree = STRtree(road_lines)
    all_road_geoms = []
    for r in raw["roads"]:
        cls, wid = ROAD[r["tags"]["highway"]]
        if cls in ("pri", "sec", "ter", "res", "svc", "ped"):
            all_road_geoms.append(LineString([proj(*p) for p in r["pts"]]).buffer(wid / 2 + 1.5, cap_style=2))
    print("roads", len(raw["roads"]))

    # ---- rails
    for r in raw["rails"]:
        t = r["tags"]
        cls = RAIL.get(t.get("railway"))
        if not cls:
            continue
        ln = LineString([proj(*p) for p in r["pts"]]).simplify(0.4)
        flags = (1 if t.get("bridge") else 0) | (2 if t.get("tunnel") else 0)
        for i, j in tiles_for_bounds(ln.bounds, 10):
            for part in lines_of(ln.intersection(tile_box(i, j, 3))):
                tiles[(i, j)]["l"].append([["rail", "lrt", "tram"].index(cls), flags] + enc(part.coords, i * TS, j * TS))

    # ---- buildings
    blds = []
    for b in raw["buildings"]:
        t = b["tags"]
        g = to_poly(b["rings"])
        if g is None:
            continue
        for p in polys_of(g):
            if p.area < 5:
                continue
            blds.append((p.simplify(0.25, preserve_topology=True), t))
    print("buildings", len(blds))

    homes_cand = []
    bld_geoms = []
    tile_bld_count = defaultdict(int)
    for idx, (p, t) in enumerate(blds):
        rp = p.representative_point()
        lu = landuse_at(rp)
        bt = t.get("building", "yes")
        kind = BKIND.get(bt)
        am = t.get("amenity")
        if am in ("school", "kindergarten", "university", "college"):
            kind = "school"
        elif am in ("hospital", "clinic", "doctors"):
            kind = "hosp"
        elif am == "place_of_worship" or t.get("religion"):
            kind = "church"
        a = p.area
        mrr = p.minimum_rotated_rectangle
        e = list(mrr.exterior.coords)
        s1 = math.dist(e[0], e[1]); s2 = math.dist(e[1], e[2])
        long_side, short_side = max(s1, s2), max(0.1, min(s1, s2))
        rect = a / max(1, mrr.area)
        if kind is None:  # building=yes: guess from size and land use
            if lu == "allot":
                kind = "dacha" if a < 120 else "house"
            elif lu == "garages":
                kind = "garage"
            elif lu in ("ind", "quarry", "rail"):
                kind = "ind" if a > 60 else "svc"
            elif lu in ("com",):
                kind = "com"
            elif lu == "school":
                kind = "school" if a > 300 else "svc"
            elif a < 22:
                kind = "shed"
            elif long_side / short_side > 3.2 and short_side < 7.5 and a < 600:
                kind = "garage"
            elif a < 260:
                kind = "house"
            elif a < 420 and lu != "res":
                kind = "house"
            else:
                kind = "apt" if lu in ("res", None) and short_side < 22 else "com"
        lv = t.get("building:levels") or t.get("levels")
        try:
            levels = max(1, min(30, int(float(str(lv).split(";")[0])))) if lv else None
        except ValueError:
            levels = None
        if levels is None:
            r = rnd("lv", idx)
            if kind == "apt":
                if a > 1500:
                    levels = 9 if r < 0.7 else (5 if r < 0.9 else 12)
                elif a > 350:
                    levels = 5 if r < 0.8 else (9 if r < 0.92 else 4)
                else:
                    levels = 3 if r < 0.5 else 2
            elif kind == "house":
                levels = 1 if r < 0.78 else 2
            elif kind in ("school",):
                levels = 3 if r < 0.7 else 2
            elif kind == "hosp":
                levels = 4 if r < 0.5 else 5
            elif kind == "com":
                levels = 1 if a < 300 else (2 if r < 0.5 else 3)
            elif kind == "ind":
                levels = 2 if a < 1500 else 3
            else:
                levels = 1
        if kind == "apt" and levels <= 2 and a < 300:
            kind = "house"
        # height in decimetres
        if kind == "ind":
            hgt = round((levels * 4.5 + 2) * 10)
        elif kind in ("garage", "shed", "kiosk", "svc", "roof"):
            hgt = 28 if kind != "roof" else 40
        elif kind == "tank":
            hgt = round(max(8, min(25, math.sqrt(a) * 0.8)) * 10)
        elif kind == "church":
            hgt = 120
        else:
            hgt = round((levels * 3 + (0.8 if kind != "house" else 1.6)) * 10)
        roof = 1 if kind in ("house", "dacha", "shed") and rect > 0.8 and short_side < 14 else 0
        variant = h32("v", idx) % 8
        flags = roof
        i, j = tile_of(rp.x, rp.y)
        if not (0 <= i < NX and 0 <= j < NY):
            continue
        ox, oy = i * TS, j * TS
        rings = [enc(p.exterior.coords, ox, oy, True)] + [enc(hh.coords, ox, oy, True) for hh in p.interiors if Polygon(hh).area > 6]
        bi = tile_bld_count[(i, j)]
        tile_bld_count[(i, j)] += 1
        tiles[(i, j)]["b"].append([KINDS.index(kind), levels, hgt, variant, flags] + rings)
        bld_geoms.append(p)
        if kind in ("apt", "house") and a > 40:
            homes_cand.append((idx, p, kind, levels, (i, j), bi, t.get("addr:street")))
    bld_tree = STRtree(bld_geoms)
    print("homes candidates", len(homes_cand))

    # ---- points of interest
    PT = ["bench", "play", "chimney", "tram_stop", "bus_stop", "shop", "pharmacy", "cafe", "bins", "mast", "church", "fuel",
          "tree", "yard_tree", "snowman", "swing", "slide", "rack", "kids", "car", "lamp", "grannies", "dog", "skater", "xmas", "garage_row"]
    xmas = None
    for poi in raw["pois"]:
        t = poi["tags"]
        x, y = proj(poi["lon"], poi["lat"])
        kind = None
        am = t.get("amenity")
        if am == "bench":
            kind = "bench"
        elif t.get("leisure") == "playground":
            kind = "play"
        elif t.get("man_made") == "chimney":
            kind = "chimney"
        elif t.get("railway") == "tram_stop":
            kind = "tram_stop"
        elif t.get("public_transport") == "platform" or t.get("highway") == "bus_stop":
            kind = "bus_stop"
        elif am == "pharmacy":
            kind = "pharmacy"
        elif am in ("cafe", "restaurant", "fast_food", "bar", "pub"):
            kind = "cafe"
        elif am in ("waste_disposal", "recycling"):
            kind = "bins"
        elif t.get("man_made") in ("mast", "tower"):
            kind = "mast"
        elif am == "fuel":
            kind = "fuel"
        elif "shop" in t:
            kind = "shop"
        if not kind:
            continue
        i, j = tile_of(x, y)
        if 0 <= i < NX and 0 <= j < NY:
            hgt = 0
            if kind == "chimney":
                try:
                    hgt = int(float(t.get("height", "0").split()[0]))
                except ValueError:
                    hgt = 0
                hgt = hgt or (60 + h32("ch", x, y) % 120)
            tiles[(i, j)]["p"].append([PT.index(kind), round((x - i * TS) * Q), round((y - j * TS) * Q), hgt])

    # ---- courtyards: sample points among apartment blocks
    print("courtyards...")
    apt_geoms = [p for (_, p, k, lv, *_r) in homes_cand if k == "apt" and lv >= 4]
    apt_tree = STRtree(apt_geoms)
    road_buf_tree = STRtree(all_road_geoms)
    res_polys = [g for g, c in zip(area_geoms, area_cls) if c == "res"]
    step = 9.0
    n_yard = 0
    for rp in res_polys:
        if rp.area > 4e6:
            continue
        b0 = rp.bounds
        xs = np.arange(b0[0] + step / 2, b0[2], step)
        ys = np.arange(b0[1] + step / 2, b0[3], step)
        for x in xs:
            for y in ys:
                jx = x + (rnd("jx", x, y) - 0.5) * step * 0.8
                jy = y + (rnd("jy", x, y) - 0.5) * step * 0.8
                pt = Point(jx, jy)
                near = apt_tree.query(pt.buffer(38))
                if len(near) == 0:
                    continue
                if not rp.contains(pt):
                    continue
                if any(bld_geoms[k].distance(pt) < 3.5 for k in bld_tree.query(pt.buffer(3.5))):
                    continue
                if any(all_road_geoms[k].contains(pt) for k in road_buf_tree.query(pt)):
                    continue
                dmin = min(apt_geoms[k].distance(pt) for k in near)
                if dmin > 38:
                    continue
                r = rnd("yard", jx, jy)
                if dmin < 7:
                    kind = "yard_tree" if r < 0.55 else ("bench" if r < 0.62 else ("car" if r < 0.8 else None))
                else:
                    kind = ("yard_tree" if r < 0.42 else "snowman" if r < 0.47 else "kids" if r < 0.52 else "swing" if r < 0.56 else
                            "slide" if r < 0.6 else "rack" if r < 0.63 else "car" if r < 0.73 else "grannies" if r < 0.76 else
                            "dog" if r < 0.78 else "bench" if r < 0.82 else None)
                if not kind:
                    continue
                i, j = tile_of(jx, jy)
                if 0 <= i < NX and 0 <= j < NY:
                    tiles[(i, j)]["p"].append([PT.index(kind), round((jx - i * TS) * Q), round((jy - j * TS) * Q), h32("s", jx, jy) % 256])
                    n_yard += 1
    print("yard points", n_yard)

    # ---- trees along avenues
    n_tree = 0
    for r in raw["roads"]:
        cls, wid = ROAD[r["tags"]["highway"]]
        if cls not in ("pri", "sec", "ter"):
            continue
        ln = LineString([proj(*p) for p in r["pts"]])
        if ln.length < 20:
            continue
        for side in (-1, 1):
            try:
                off = ln.offset_curve(side * (wid / 2 + 3.2))
            except Exception:
                continue
            for part in lines_of(off):
                d = 6.0
                while d < part.length:
                    pt = part.interpolate(d)
                    d += 11 + rnd("tr", d, pt.x) * 6
                    if landuse_at(pt) in ("ind", "quarry", "farm", "rail"):
                        continue
                    if any(bld_geoms[k].distance(pt) < 3 for k in bld_tree.query(pt.buffer(3))):
                        continue
                    if any(all_road_geoms[k].contains(pt) for k in road_buf_tree.query(pt)):
                        continue
                    i, j = tile_of(pt.x, pt.y)
                    if 0 <= i < NX and 0 <= j < NY:
                        tiles[(i, j)]["p"].append([PT.index("tree"), round((pt.x - i * TS) * Q), round((pt.y - j * TS) * Q), h32("t", pt.x) % 256])
                        n_tree += 1
    print("street trees", n_tree)

    # ---- homes: apartments ordered from the centre outwards
    cx, cy = proj(*CENTER)
    places = []
    for poi in raw["pois"]:
        t = poi["tags"]
        if t.get("place") in ("suburb", "quarter", "neighbourhood", "town", "village"):
            x, y = proj(poi["lon"], poi["lat"])
            places.append((x, y, t.get("name", ""), t.get("place"), t.get("name:ru") or t.get("name", "")))
    pl_xy = np.array([(p[0], p[1]) for p in places])

    def district(x, y):
        d = np.hypot(pl_xy[:, 0] - x, pl_xy[:, 1] - y)
        return places[int(d.argmin())][2]

    def street(p, addr):
        if addr:
            return addr
        best, bd = None, 90
        for k in road_tree.query(p.buffer(90)):
            dd = road_lines[k].distance(p)
            if dd < bd:
                best, bd = road_meta[k][1], dd
        return best or ""

    homes_cand.sort(key=lambda h: math.hypot(h[1].centroid.x - cx, h[1].centroid.y - cy))
    homes_cand = homes_cand[:40000]
    info = []
    for idx, p, kind, levels, (i, j), bi, addr in homes_cand:
        # facade: longest wall whose outward normal faces the viewer (south, +y)
        ext = list(p.exterior.coords)
        best, bl = None, 0
        for k in range(len(ext) - 1):
            (x1, y1), (x2, y2) = ext[k], ext[k + 1]
            L = math.dist((x1, y1), (x2, y2))
            if L < 4:
                continue
            nx, ny = -(y2 - y1) / L, (x2 - x1) / L
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            if p.contains(Point(mx + nx * 0.6, my + ny * 0.6)):
                nx, ny = -nx, -ny          # make the normal point outwards
            if ny > 0.35 and L * ny > bl:   # wall faces the viewer (south, +y)
                # and nothing (this building's other wing, a neighbour) stands in front of it
                ray = LineString([(mx + nx * 0.4, my + ny * 0.4), (mx + nx * 0.4, my + ny * 0.4 + 6 + levels * 2.4)])
                if any(bld_geoms[q].intersects(ray) for q in bld_tree.query(ray)):
                    continue
                best, bl = k, L * ny
        if best is None:
            continue
        (x1, y1), (x2, y2) = ext[best], ext[best + 1]
        L = math.dist((x1, y1), (x2, y2))
        bays = max(1, int(L // 6.2))
        cap = bays * levels if kind == "apt" else 1
        info.append(dict(i=i, j=j, b=bi, e=[round(x1 - i * TS, 1), round(y1 - j * TS, 1), round(x2 - i * TS, 1), round(y2 - j * TS, 1)],
                         bays=bays, lv=levels if kind == "apt" else 1, cap=cap,
                         st=street(p, addr), d=district(p.centroid.x, p.centroid.y), apt=kind == "apt"))
    homes = []
    rounds = 0
    while len(homes) < 60000 and rounds < 400:
        added = 0
        for k, h in enumerate(info):
            if rounds < h["cap"]:
                slot = (rounds * 7 + h32("slot", k)) % h["cap"]
                homes.append([h["i"], h["j"], h["b"], slot % h["bays"], slot // h["bays"], k])
                added += 1
        rounds += 1
        if not added:
            break
        if rounds == 1:
            # first round: one flat per building, nearest first, then fill the rest
            pass
    homes = homes[:60000]
    os.makedirs(os.path.join(out, "t"), exist_ok=True)
    os.makedirs(os.path.join(out, "homes"), exist_ok=True)
    PAGE = 1000
    bdefs = [[h["e"], h["bays"], h["lv"], h["st"], h["d"]] for h in info]
    for pg in range(0, len(homes), PAGE):
        chunk = homes[pg:pg + PAGE]
        used = sorted({c[5] for c in chunk})
        remap = {k: n for n, k in enumerate(used)}
        page = {"b": [[info[k]["i"], info[k]["j"], info[k]["b"]] + bdefs[k] for k in used],
                "h": [[remap[c[5]], c[3], c[4]] for c in chunk]}
        with open(os.path.join(out, "homes", f"{pg // PAGE}.json"), "w", encoding="utf-8") as f:
            json.dump(page, f, ensure_ascii=False, separators=(",", ":"))

    # ---- write tiles
    total = 0
    tile_index = []
    for (i, j), t in tiles.items():
        if not any(t[k] for k in "arlwbp"):
            continue
        t["a"].sort(key=lambda a: (a[0], -a[1]))
        s = json.dumps(t, ensure_ascii=False, separators=(",", ":"))
        total += len(s)
        tile_index.append([i, j, len(t["b"])])
        with open(os.path.join(out, "t", f"{i}_{j}.json"), "w", encoding="utf-8") as f:
            f.write(s)
    labels = [[round(p[0]), round(p[1]), p[2], {"town": 3, "suburb": 2, "village": 2, "quarter": 1}.get(p[3], 1)] for p in places]
    meta = {"bbox": BBOX, "kx": KX, "ky": KY, "ts": TS, "q": Q, "nx": NX, "ny": NY, "w": round(W), "h": round(H),
            "center": [round(cx), round(cy)], "kinds": KINDS, "areas": AREA_Z, "pts": PT,
            "roads": ["pri", "sec", "ter", "res", "ped", "svc", "trk", "foot", "path"], "rails": ["rail", "lrt", "tram"],
            "tiles": tile_index, "labels": labels, "homes": len(homes), "homePage": PAGE,
            "attribution": "© OpenStreetMap contributors", "v": int(__import__("time").time())}
    with open(os.path.join(out, "big.json"), "w", encoding="utf-8") as f:
        json.dump(big, f, separators=(",", ":"))
    with open(os.path.join(out, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    print("tiles", len(tile_index), "bytes", total, "homes", len(homes), "home buildings", len(info))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
