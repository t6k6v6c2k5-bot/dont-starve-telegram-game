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
import re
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


LANE, MEDIAN = 3.5, 1.5
SIDEWALK = {"pri": 4, "sec": 3.5, "ter": 3, "res": 2.5}
ROAD = {  # class code, default width without divider, metres
    "motorway": ("pri", 21), "trunk": ("pri", 21), "primary": ("pri", 14), "secondary": ("sec", 14),
    "tertiary": ("ter", 7), "residential": ("res", 7), "unclassified": ("res", 7), "living_street": ("res", 7),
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


def road_width(t):
    """class and carriageway width; one half of a dual carriageway is a one-way of its own lanes, so the median survives"""
    cls, wid = ROAD[t["highway"]]
    if t.get("highway") == "service" and t.get("service") in ("parking_aisle", "drive-through"):
        wid = 3.6
    lanes = None
    try:
        lanes = int(str(t.get("lanes", "")).split(";")[0]) if t.get("lanes") else None
    except ValueError:
        pass
    if cls in SIDEWALK:
        one = t.get("oneway") in ("yes", "1", "true", "-1") or t.get("junction") in ("roundabout", "circular")
        count = (1 if cls == "res" else 2) if one else round(wid / LANE)
        if lanes and 1 <= lanes <= 12:
            count = lanes
        wid = count * LANE
        # An odd two-way lane count leaves a shared turning lane in the middle.
        if not one and cls in ("pri", "sec") and count >= 4 and count % 2 == 0:
            wid += MEDIAN
    elif cls == "svc" and lanes and 1 <= lanes <= 6:
        wid = lanes * LANE
    return cls, wid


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


SAT_BLD = {}
SAT_ROOF = {}


def num(v):
    import re
    m = re.match(r"\s*([0-9]+(?:[.,][0-9]+)?)", v or "")
    return float(m.group(1).replace(",", ".")) if m else 0.0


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
OLDTOWN = [(14400, 24300, 700), (15098, 25033, 450), (13318, 23168, 500), (10696, 23387, 450), (18950, 23000, 1000)]  # + old Dovhyntseve


def main(src, out):
    raw = json.load(open(src, encoding="utf-8"))
    global SAT_BLD
    sat_dir = os.environ.get("SAT_DATA", "")
    SAT_BLD = json.load(open(os.path.join(sat_dir, "sat_bld.json"))) if sat_dir else {}
    SAT_TREES = json.load(open(os.path.join(sat_dir, "trees.json"))) if sat_dir else []
    global SAT_ROOF
    rp_ = os.path.join(sat_dir, "sat_roof.json") if sat_dir else ""
    SAT_ROOF = json.load(open(rp_)) if rp_ and os.path.exists(rp_) else {}
    print("satellite roofs", len(SAT_ROOF))
    print("satellite buildings", len(SAT_BLD), "trees", len(SAT_TREES))
    tiles = defaultdict(lambda: {"a": [], "r": [], "l": [], "w": [], "b": [], "p": [], "n": [], "g": [], "s": [], "f": [], "bx": [], "tr": []})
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

    # ---- trolleybus overhead wires (OSM route=trolleybus members / trolley_wire=yes), matched onto the roads
    trolley_buf = None
    tj = os.environ.get("TROLLEY_JSON")
    if tj and os.path.exists(tj):
        tw = [LineString([proj(*p) for p in w["pts"]]) for w in json.load(open(tj))["ways"]
              if ("trolleybus" in w["routes"] or "trolley_wire" in w["routes"]) and w.get("hw") and len(w["pts"]) > 1]
        trolley_buf = unary_union([l.buffer(3.0) for l in tw]) if tw else None
        print("trolleybus ways", len(tw))
    # ---- buildings
    blds = []
    for ri, b in enumerate(raw["buildings"]):
        t = b["tags"]
        g = to_poly(b["rings"])
        if g is None:
            continue
        for p in polys_of(g):
            if p.area < 5:
                continue
            blds.append((p.simplify(0.25, preserve_topology=True), t, ri))
    print("buildings", len(blds))

    walls = STRtree([p for p, _, _ in blds])

    # ---- roads
    narrowed = tight = 0
    all_road_geoms, axis_lines = [], []
    road_lines, road_meta = [], []
    bay_roads = {}
    carr_lines = []  # every carriageway with its width: nothing may stand in a lane
    # junctions: a node shared by two or more drivable ways (or used twice by one) is a crossing; ways are cut there
    # so every junction is the end of each street piece that meets in it (turns, give way and lights happen at ends)
    DRIVE = {k for k, v in ROAD.items() if v[0] in ("pri", "sec", "ter", "res", "svc")}
    node_use = defaultdict(int)
    for r in raw["roads"]:
        if r["tags"].get("highway") in DRIVE:
            for p_ in {(round(a, 7), round(b, 7)) for a, b in r["pts"]}:
                node_use[p_] += 1
    split_roads = []
    for r in raw["roads"]:
        pts = r["pts"]
        if r["tags"].get("highway") not in DRIVE or len(pts) < 3:
            split_roads.append(r); continue
        cur = [pts[0]]
        for k in range(1, len(pts)):
            cur.append(pts[k])
            if k < len(pts) - 1 and node_use[(round(pts[k][0], 7), round(pts[k][1], 7))] >= 2:
                split_roads.append({"tags": r["tags"], "pts": cur}); cur = [pts[k]]
        split_roads.append({"tags": r["tags"], "pts": cur})
    print("road pieces after junction cuts", len(raw["roads"]), "->", len(split_roads))
    named_lines, named_names = [], []
    for r in raw["roads"]:
        nm_ = r["tags"].get("name") or r["tags"].get("name:uk")
        if nm_ and ROAD[r["tags"]["highway"]][0] in ("pri", "sec", "ter", "res", "svc", "liv", "ped"):
            named_lines.append(LineString([proj(*p) for p in r["pts"]])); named_names.append(nm_)
    named_tree = STRtree(named_lines)
    for r in split_roads:
        t = r["tags"]
        cls, wid = road_width(t)
        if t.get("tunnel") in ("yes", "building_passage") and cls in ("foot", "path", "svc"):
            continue
        ow = t.get("oneway") in ("yes", "1", "true", "-1") or t.get("junction") in ("roundabout", "circular")
        pts_ = r["pts"][::-1] if t.get("oneway") == "-1" else r["pts"]
        ln = LineString([proj(*p) for p in pts_]).simplify(0.4)
        if ln.length < 0.3:
            continue
        name = t.get("name") or t.get("name:uk")
        flags = (1 if t.get("bridge") else 0) | (2 if t.get("tunnel") else 0) | (8 if ow else 0)  # 8: one-way, traffic runs along the points
        if cls in SIDEWALK:
            # Allow for rounding both outlines to half metres. Never move an OSM wall or axis.
            divider = wid % LANE == MEDIAN
            if not flags & 3:
                _, gap = walls.query_nearest(ln, max_distance=wid / 2 + 0.75, return_distance=True)
                if len(gap) and gap[0] < wid / 2 + 0.75:
                    before = wid
                    if divider:
                        wid -= MEDIAN
                        divider = False
                    step = LANE if ow else 2 * LANE
                    while wid > 2 * (gap[0] - 0.75) and wid > step:
                        wid -= LANE if not ow and wid % step else step
                    if wid == 2 * LANE and gap[0] < LANE + 0.75:
                        wid = LANE  # narrow shared street between existing walls
                    narrowed += wid < before
                    tight += wid / 2 > gap[0]
            if divider:
                flags |= 64  # raised median, included in width
            elif not ow and wid >= 3 * LANE and wid % (2 * LANE):
                flags |= 128  # shared centre lane
        if t.get("access") in ("private", "no") or t.get("motor_vehicle") in ("no", "private") or t.get("service") in ("driveway", "parking_aisle", "drive-through", "emergency_access") or t.get("highway") == "living_street" and t.get("access") == "destination":
            flags |= 16  # 16: no through traffic for cars (private, closed, driveways, parking aisles)
        if t.get("junction") in ("roundabout", "circular"):
            flags |= 32  # 32: a roundabout: traffic on the ring has priority
        if trolley_buf is not None and cls in ("pri", "sec", "ter", "res", "svc") and ln.intersection(trolley_buf).length > 0.6 * ln.length:
            flags |= 4  # trolleybus contact wires over this road
        if cls in ("pri", "sec", "ter", "res", "svc") and not (flags & 2):
            if cls in ("pri", "sec", "ter") and not flags & 33 and ln.length >= 50:
                bay_roads[len(carr_lines)] = ow
            carr_lines.append((ln, wid))
            axis_lines.append((ln, wid))
        if (cls in SIDEWALK or cls in ("svc", "ped")) and not flags & 2:
            all_road_geoms.append(ln.buffer(wid / 2 + SIDEWALK.get(cls, 1.5) + 0.5))
        if cls in ("pri", "sec", "ter", "res") and name:
            road_lines.append(ln)
            road_meta.append((cls, name))
        for i, j in tiles_for_bounds(ln.bounds, 10):
            for part in lines_of(ln.intersection(tile_box(i, j, 3))):
                nid = name_id((i, j), name) if name and cls in ("pri", "sec", "ter", "res", "ped") else -1
                tiles[(i, j)]["r"].append([["pri", "sec", "ter", "res", "ped", "svc", "trk", "foot", "path"].index(cls), round(wid * 2), flags, nid] + enc(part.coords, i * TS, j * TS))
    road_tree = STRtree(road_lines)
    print("roads narrowed near walls", narrowed, "tight at minimum lanes", tight)
    carr_tree = STRtree([l for l, _ in carr_lines])

    def in_lane(x, y, margin=0.3):
        q = Point(x, y)
        for k in carr_tree.query(q.buffer(24)):
            ln, w = carr_lines[k]
            if ln.distance(q) < w / 2 + margin:
                return ln, w
        return None

    def to_kerb(x, y, extra=1.8):  # a stop node drawn on the road centreline goes to the pavement beside it
        hit = in_lane(x, y)
        if not hit:
            return x, y
        ln, w = hit
        q = Point(x, y); c = ln.interpolate(ln.project(q))
        dx, dy = x - c.x, y - c.y; d = math.hypot(dx, dy)
        if d < 0.05:
            a = ln.interpolate(min(ln.length, ln.project(q) + 1)); dx, dy = -(a.y - c.y), a.x - c.x; d = math.hypot(dx, dy) or 1
        return c.x + dx / d * (w / 2 + extra), c.y + dy / d * (w / 2 + extra)
    axis_tree = STRtree([a[0] for a in axis_lines])
    road_buf_tree_early = STRtree(all_road_geoms)
    # driveways and paths that run through a building = arches (building passages)
    pass_lines, pass_meta = [], []
    for r in raw["roads"]:
        t = r["tags"]
        cls, wid = ROAD[t["highway"]]
        tagged = t.get("tunnel") in ("building_passage", "yes")
        if cls in ("svc", "foot", "path", "res", "ped", "trk") or tagged:
            pass_lines.append(LineString([proj(*p) for p in r["pts"]]))
            pass_meta.append((3.8 if cls in ("svc", "res", "trk") else 2.8, tagged))
    pass_tree = STRtree(pass_lines)
    print("roads", len(raw["roads"]))

    # ---- rails
    for r in raw["rails"]:
        t = r["tags"]
        cls = RAIL.get(t.get("railway"))
        if not cls:
            continue
        ln = LineString([proj(*p) for p in r["pts"]]).simplify(0.4)
        flags = (1 if t.get("bridge") else 0) | (2 if t.get("tunnel") else 0)
        if t.get("service") in ("spur", "siding", "yard") or t.get("usage") == "industrial":
            flags |= 4  # plant / works track: shunters with hoppers, not passenger trains
        for i, j in tiles_for_bounds(ln.bounds, 10):
            for part in lines_of(ln.intersection(tile_box(i, j, 3))):
                tiles[(i, j)]["l"].append([["rail", "lrt", "tram"].index(cls), flags] + enc(part.coords, i * TS, j * TS))

    # real entrances (OSM entrance=* nodes) with their staircase number
    ent_pts = []
    for poi in raw["pois"]:
        et = poi["tags"]
        if et.get("entrance") in ("staircase", "main", "yes", "home") or (et.get("entrance") and et.get("ref")):
            ex, ey = proj(poi["lon"], poi["lat"])
            ref = str(et.get("ref") or "")[:3]
            ent_pts.append((Point(ex, ey), ref if ref.isdigit() else ""))
    ent_tree = STRtree([q for q, _ in ent_pts]) if ent_pts else None
    addr_idx = defaultdict(list)
    n_ents = [0, 0]
    homes_cand = []
    house_list = []
    bld_geoms = []
    tile_bld_count = defaultdict(int)
    bld_landmarks = []
    n_arches = [0]
    # arches: a driveway or path running through a block; each opening goes to the section whose wall it is in
    sec_tree = STRtree([bp for bp, _, _ in blds])
    arch_for, arch_seen = defaultdict(list), set()
    for k, ln in enumerate(pass_lines):
        aw, tagged = pass_meta[k]
        for m in sec_tree.query(ln):
            p = blds[m][0]
            if p.area < 150 or not ln.intersects(p):
                continue
            e = list(p.minimum_rotated_rectangle.exterior.coords)
            short = max(0.1, min(math.dist(e[0], e[1]), math.dist(e[1], e[2])))
            if ln.intersection(p).length < (1.5 if tagged else max(5.0, short * 0.6)):
                continue  # just touching the wall, not running through
            members = [n for n in sec_tree.query(p.buffer(0.6)) if blds[n][0].distance(p) < 0.6]
            block = unary_union([blds[n][0] for n in members]).buffer(0.4).buffer(-0.4)
            parts = [g for g in polys_of(block) if g.intersects(p)] if not block.is_empty else []
            ext = parts[0].exterior if parts else p.exterior
            xs = ln.intersection(ext)
            qs = list(xs.geoms if hasattr(xs, "geoms") else [xs])
            for c in (ln.coords[0], ln.coords[-1]):  # a driveway that ends on the wall (its node snapped to the facade)
                pt = Point(c)
                if ext.distance(pt) < 1.5 and all(pt.distance(q) > 3 for q in qs if q.geom_type == "Point"):
                    qs.append(ext.interpolate(ext.project(pt)))
            for q in qs:
                if q.geom_type != "Point":
                    continue
                key = (round(q.x), round(q.y))
                if key in arch_seen:
                    continue
                arch_seen.add(key)
                owner = min(members, key=lambda n: blds[n][0].exterior.distance(q))
                if blds[owner][0].exterior.distance(q) < 1.0:
                    arch_for[owner].append((q.x, q.y, aw))
    for idx, (p, t, ri) in enumerate(blds):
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
        if levels is None and t.get("height"):  # OSM height in metres: about 3 m a storey
            hv = num(t.get("height"))
            if hv and hv > 2:
                levels = max(1, min(30, round(hv / 3.0)))
        sat = SAT_BLD.get(str(ri))
        if levels is None and sat and sat[0] is not None:
            v = sat[0]
            if kind == "apt":
                # calibrated on 3,474 buildings with OSM levels: snap to the real housing stock (5 / 9 / 12 / 14 / 16);
                # 3-4 storeys only for deep (stalinka) footprints; low readings are low buildings, never a random 9
                if v < 2.0:
                    kind, levels = ("com" if a > 250 else "house"), 1
                elif v < 3.3:
                    levels = 2
                elif v < 6.3:
                    levels = (3 if v < 3.8 else 4) if short_side >= 13 and v < 4.6 else 5
                else:
                    levels = 9 if v < 11 else 12 if v < 13 else 14 if v < 15 else 16
                sr0 = SAT_ROOF.get(str(ri))
                if levels >= 5 and sr0 is not None and sr0[0] > 22 and (a < 800 or long_side / max(short_side, 1) > 2.5):
                    levels = 2  # a red tin roof on a long low barracks: the shadow lied
            elif kind == "ind":
                levels = max(1, min(6, round(v / 1.6)))
            elif kind in ("house", "dacha"):
                levels = 1 if v < 1.8 else 2
            else:
                levels = max(1, min(12, round(v)))
                if bt not in ("apartments", "office", "hotel") and (a < 600 or not (9 <= short_side <= 16)):
                    levels = min(levels, 3)  # a shadow running over a neighbour's roof made sheds into towers
        if levels is None:
            r = rnd("lv", idx)
            if kind == "apt":  # no measurement: the most common series for the size, never a random tower
                levels = 9 if a > 2500 else 5 if a > 350 else 2
            elif kind == "house":
                levels = 1  # the private sector is one storey unless the satellite says otherwise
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
        # a 4+ storey block with a street address and no shop/office on it is housing, whatever the land use says
        if kind == "com" and levels >= 4 and t.get("addr:housenumber") and not (t.get("shop") or t.get("office") or t.get("amenity")) and bt in ("yes", "residential", None):
            kind = "apt"
        if kind in ("house", "dacha") and a < 60:
            levels = min(levels, 2)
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
            levels = min(levels, 3)  # a nave, not a tower of flats
        else:
            hgt = round((levels * 3 + (0.8 if kind != "house" else 1.6)) * 10)
        roof = 1 if kind in ("house", "dacha", "shed") and rect > 0.8 and short_side < 14 else 0
        rs = t.get("roof:shape")
        if rs == "flat":
            roof = 0
        elif rs in ("hipped", "gabled") and rect > 0.85 and short_side < 18:
            roof = 1 | (4 if rs == "hipped" else 0)
        elif rs == "hipped" and kind in ("apt", "house", "com", "school", "hosp"):
            roof = 1 | 4 | 8  # L/U-shaped or deep: the polygon hip roof
        sr = SAT_ROOF.get(str(ri))
        if not rs and kind in ("apt", "com", "school", "hosp") and levels <= 5:
            if sr is not None:
                # what the satellite sees: a coloured roof (tin, tiles, red slate) or a ridge (two halves lit differently) is pitched;
                # dark or grey bitumen with vent boxes is flat - most of Sotsmisto's khrushchevkas
                if sr[0] > 22 or sr[1] > 15:
                    roof = 1 | 4 | 8 if (rect <= 0.85 or short_side >= 14 or long_side / max(short_side, 1) < 2.2) else 1
                else:
                    roof = 0
            elif kind == "apt" and 2 <= levels <= 5 and any(math.hypot(rp.x - ox_, rp.y - oy_) < r_ for ox_, oy_, r_ in OLDTOWN):
                roof = 1 | 4 | 8  # no picture: the old towns' low blocks are stalinkas under hipped roofs
        if kind in ("house", "dacha") and roof & 1 and not rs and long_side / max(short_side, 1) < 1.6:
            roof |= 4  # the private sector is mostly four-slope (hipped) roofs, gables on long narrow houses
        variant = h32("v", idx) % 8
        flags = roof
        i, j = tile_of(rp.x, rp.y)
        if not (0 <= i < NX and 0 <= j < NY):
            continue
        ox, oy = i * TS, j * TS
        rings = [enc(p.exterior.coords, ox, oy, True)] + [enc(hh.coords, ox, oy, True) for hh in p.interiors if Polygon(hh).area > 6]
        bi = tile_bld_count[(i, j)]
        tile_bld_count[(i, j)] += 1
        # landmarks drawn as their own models, after photos of the real buildings
        nm0 = (t.get("name") or "")
        lmc = None
        if nm0 == "McDonald's":
            lmc = [2] if bt == "construction" else [1]           # 1: Університетський пр. 2 (2023); 2: Спаська (built 2024, opening unconfirmed)
        elif nm0 == "Квітковий годинник":
            lmc = [3]                                             # flower clock, 22 m tilted dial on a round pavilion (2011)
        elif "Victory Plaza" in nm0:
            kx, ky = proj(33.3577, 47.9043)                       # KFC Drive in the former McDonald's unit (opened 22.06.2024)
            lmc = [4, round((kx - ox) * Q), round((ky - oy) * Q)]
        if lmc:
            if lmc[0] in (1, 2, 3):
                kind, levels, hgt, flags = ("com", 1, 50, 0)
            tiles[(i, j)].setdefault("lm", []).append([tile_bld_count[(i, j)] - 1] + lmc)
        tiles[(i, j)]["b"].append([KINDS.index(kind), levels, hgt, variant, flags] + rings)
        entr = -1
        if kind == "apt" and levels >= 3:
            mrr = p.minimum_rotated_rectangle
            cs = list(mrr.exterior.coords)[:4]
            e0 = math.dist(cs[0], cs[1]); e1 = math.dist(cs[1], cs[2])
            ax, ay = (cs[1][0] - cs[0][0], cs[1][1] - cs[0][1]) if e0 >= e1 else (cs[2][0] - cs[1][0], cs[2][1] - cs[1][1])
            L = math.hypot(ax, ay) or 1
            nx, ny = -ay / L, ax / L
            c = p.centroid; half = (min(e0, e1) / 2) + 1
            sides = []
            for sgn in (1, -1):
                q = Point(c.x + nx * half * sgn, c.y + ny * half * sgn)
                dmain = min([road_lines[k].distance(q) for k in road_tree.query(q.buffer(90))] or [999])
                dsvc = min([axis_lines[k][0].distance(q) for k in axis_tree.query(q.buffer(40))] or [999])
                sides.append((dmain, dsvc, sgn))
            (dm1, ds1, s1), (dm2, ds2, s2) = sides
            if min(dm1, dm2) < 80 and abs(dm1 - dm2) > 4:
                sg = s1 if dm1 > dm2 else s2           # entrances turn away from the street
            else:
                sg = s1 if ds1 <= ds2 else s2          # toward the driveway
            entr = int((math.atan2(ny * sg, nx * sg) % (2 * math.pi)) / (2 * math.pi) * 256) % 256
        rc = sat[1] if sat else -1
        arches = []
        if kind in ("apt", "com", "school", "hosp") and levels >= 2:
            for (qx, qy, aw) in arch_for.get(idx, [])[:8]:
                arches += [round((qx - ox) * Q), round((qy - oy) * Q), round(aw * 10)]
            if arches:
                n_arches[0] += 1
        tiles[(i, j)]["bx"].append([rc, entr] + arches)
        bcol = (t.get("building:colour") or "").strip().lower()
        bcol = {"white": "#e8e4da", "yellow": "#e0c878", "beige": "#d8c8a4", "red": "#a8503c", "brown": "#8a5a3c", "grey": "#a8a8a4", "gray": "#a8a8a4",
                "orange": "#d89058", "pink": "#d8a8a0", "blue": "#8aa0c0", "green": "#90a888", "lightgrey": "#c8c8c4", "lightyellow": "#ece0a8"}.get(bcol, bcol)
        mat = t.get("building:material")
        if not (len(bcol) == 7 and bcol[0] == "#") and mat in ("brick",):
            bcol = "#a85a40"
        if len(bcol) == 7 and bcol[0] == "#":
            tiles[(i, j)].setdefault("bc", []).append([bi, bcol])
        hn, hs = (t.get("addr:housenumber") or "")[:10], (t.get("addr:street") or t.get("addr:place") or "")[:40]
        if hn and not hs:  # a number without a street: the nearest named street within 60 m is the one it is on
            best_d = 60
            for m in named_tree.query(rp.buffer(60)):
                dd = named_lines[m].distance(rp)
                if dd < best_d:
                    best_d, hs = dd, named_names[m][:40]
        if hn:
            tiles[(i, j)].setdefault("ad", []).append([bi, hn, hs])
            if hs:
                addr_idx[hs].append([hn, round(rp.x, 1), round(rp.y, 1), i, j, bi])
        if ent_tree is not None and kind in ("apt", "com", "school", "hosp", "house"):
            ext_ring = p.exterior
            for m in ent_tree.query(p.buffer(3)):
                q, ref = ent_pts[m]
                if ext_ring.distance(q) < 3:
                    s_on = ext_ring.interpolate(ext_ring.project(q))
                    tiles[(i, j)].setdefault("be", []).append([bi, round((s_on.x - ox) * Q), round((s_on.y - oy) * Q), int(ref) if ref else -1])
                    n_ents[0] += 1
                    n_ents[1] += 1 if ref else 0
        bld_geoms.append(p)
        nm = t.get("name") or t.get("name:uk")
        if nm and bt not in ("house", "apartments", "garages", "garage", "service", "ruins", "roof", "detached") and kind not in ("shed", "garage", "svc", "church") and a > 150 and not nm.isdigit():
            tiles[(i, j)]["s"].append([round((rp.x - ox) * Q), round((rp.y - oy) * Q), nm[:28], 7])
        if t.get("man_made") == "mineshaft":
            bld_landmarks.append(("headframe", rp.x, rp.y))
        if kind in ("house", "dacha") and a > 25:
            house_list.append((p, kind, i, j))
        if kind in ("apt", "house") and a > 40 and not (t.get("shop") or t.get("office") or t.get("amenity") or bt in ("commercial", "retail", "office", "kiosk", "industrial", "warehouse")):
            homes_cand.append((idx, p, kind, levels, (i, j), bi, t.get("addr:street")))
    bld_tree = STRtree(bld_geoms)
    print("homes candidates", len(homes_cand), "buildings with arches", n_arches[0], "entrances", n_ents, "addressed streets", len(addr_idx))

    # ---- points of interest
    PT = ["bench", "play", "chimney", "tram_stop", "bus_stop", "shop", "pharmacy", "cafe", "bins", "mast", "church", "fuel",
          "tree", "yard_tree", "snowman", "swing", "slide", "rack", "kids", "car", "lamp", "grannies", "dog", "skater", "xmas", "garage_row",
          "gate", "doghouse", "woodpile", "ore_pile", "pipes", "container", "crane", "scrap",
          "crossing", "signal", "memorial", "billboard", "pylon", "pole", "fountain", "urn", "kiosk", "shed", "laundry", "well", "dovecote",
          "headframe", "tvtower", "crossing_sig", "sign_give", "sign_stop", "lift_gate", "aircraft", "florist", "shawarma", "cooling"]
    SIGN_KINDS = ["shop", "food", "cafe", "pharmacy", "bank", "post", "beauty", "other"]
    real_trees = []

    def road_angle(x, y):
        best, bd = None, 25
        pt = Point(x, y)
        for k in axis_tree.query(pt.buffer(25)):
            d = axis_lines[k][0].distance(pt)
            if d < bd:
                best, bd = k, d
        if best is None:
            return None
        ln = axis_lines[best][0]
        d = ln.project(pt)
        a, b = ln.interpolate(max(0, d - 2)), ln.interpolate(min(ln.length, d + 2))
        ang = math.atan2(b.y - a.y, b.x - a.x) % math.pi
        return int(ang / math.pi * 256) % 256, axis_lines[best][1], ln.interpolate(d)
    # A bay is 3.5 m deep with a 16 m berth and tapered ends. The pole is by the front door.
    bays = []
    crossings = STRtree([Point(*proj(p["lon"], p["lat"])) for p in raw["pois"]
                         if p["tags"].get("highway") in ("crossing", "traffic_signals")])

    def stop_bay(x, y):
        pt = Point(x, y)
        k = carr_tree.nearest(pt)
        if k not in bay_roads:
            return x, y, []
        ln, w = carr_lines[k]
        d = ln.project(pt)
        c = ln.interpolate(d)
        if pt.distance(c) > w / 2 + 8:
            return x, y, []
        a, b = ln.interpolate(max(0, d - 1)), ln.interpolate(min(ln.length, d + 1))
        ang = math.atan2(b.y - a.y, b.x - a.x)
        side = 1 if (y - c.y) * math.cos(ang) - (x - c.x) * math.sin(ang) >= 0 else -1
        if side < 0 and bay_roads[k]:
            return x, y, []
        approach = d if side > 0 else ln.length - d
        if approach < 30 or ln.length - approach < 18:
            return x, y, []
        dx, dy = side * math.cos(ang), side * math.sin(ang)

        def pos(u, v):
            return c.x + dx * u - dy * v, c.y + dy * u + dx * v

        if any(ln.interpolate(d + side * u).distance(Point(*pos(u, 0))) > 0.5 for u in range(-26, 16, 4)):
            return x, y, []
        if len(crossings.query(LineString([pos(-26, 0), pos(14, 0)]), predicate="dwithin", distance=4)):
            return x, y, []
        strip = Polygon([pos(u, w / 2 + v) for u, v in [(-26, 0), (-14, 3.5), (2, 3.5), (14, 0)]])
        clear = strip.buffer(3)
        if len(walls.query(clear, predicate="intersects")) or any(clear.intersects(o) for o in bays):
            return x, y, []
        for m in carr_tree.query(clear.buffer(12)):
            if m != k and clear.distance(carr_lines[m][0]) < carr_lines[m][1] / 2:
                return x, y, []
        bays.append(strip)
        all_road_geoms.append(clear)
        return *pos(0, w / 2 + 5.25), [round(math.atan2(dy, dx) * 1000)]

    xmas = None
    for kind, x, y in bld_landmarks:
        i, j = tile_of(x, y)
        tiles[(i, j)]["p"].append([PT.index(kind), round((x - i * TS) * Q), round((y - j * TS) * Q), h32("lm", x, y) % 256])
    chim_xy = [proj(q["lon"], q["lat"]) for q in raw["pois"] if q["tags"].get("man_made") == "chimney" and not q["tags"].get("height")]
    for poi in raw["pois"]:
        t = poi["tags"]
        x, y = proj(poi["lon"], poi["lat"])
        kind = None
        am = t.get("amenity")
        nm = t.get("name") or t.get("name:uk") or t.get("brand")
        if nm and (("shop" in t and t["shop"] not in ("kiosk", "vacant")) or am in ("cafe", "restaurant", "fast_food", "bar", "pub", "pharmacy", "bank", "post_office", "clinic", "dentist")):
            sk = ("pharmacy" if am in ("pharmacy", "clinic", "dentist") or t.get("shop") == "chemist" else "bank" if am == "bank" else "post" if am == "post_office"
                  else "cafe" if am in ("cafe", "restaurant", "fast_food", "bar", "pub") else "food" if t.get("shop") in ("convenience", "supermarket", "butcher", "bakery", "confectionery", "alcohol", "greengrocer")
                  else "beauty" if t.get("shop") in ("hairdresser", "beauty", "cosmetics") else "shop")
            i, j = tile_of(x, y)
            if 0 <= i < NX and 0 <= j < NY:
                tiles[(i, j)]["s"].append([round((x - i * TS) * Q), round((y - j * TS) * Q), nm[:28], SIGN_KINDS.index(sk)])
        hw, nat = t.get("highway"), t.get("natural")
        hgt0 = None
        if t.get("man_made") == "mineshaft":
            kind = "headframe"
        elif t.get("man_made") in ("tower", "mast") and t.get("tower:type") == "communication" and num(t.get("height")) >= 100:
            kind = "tvtower"
        elif nat == "tree":
            if in_lane(x, y, 0.8):
                continue  # mapped in the middle of the carriageway
            real_trees.append((x, y))
            kind, hgt0 = "tree", h32("rt", x, y) % 256
        elif hw == "street_lamp":
            kind = "lamp"
        elif hw == "crossing":
            if t.get("crossing") == "unmarked":
                continue  # no zebra painted there
            ra = road_angle(x, y)
            if ra is None:
                continue
            kind, hgt0 = ("crossing_sig" if t.get("crossing") in ("traffic_signals", "pedestrian_signals") else "crossing"), ra[0]
            x, y = ra[2].x, ra[2].y
        elif hw in ("give_way", "stop"):
            ra = road_angle(x, y)
            if ra is None:
                continue
            kind, hgt0 = ("sign_give" if hw == "give_way" else "sign_stop"), ra[0]
            x, y = ra[2].x, ra[2].y
        elif hw == "traffic_signals":
            kind = "signal"
        elif t.get("barrier") in ("gate", "lift_gate"):
            kind, hgt0 = ("lift_gate" if t.get("barrier") == "lift_gate" else "gate"), (road_angle(x, y) or (h32("g", x, y) % 256,))[0]
        elif t.get("historic") in ("memorial", "monument") or t.get("tourism") == "artwork":
            kind = "memorial"
            # the sprite comes from the tags, never at random: index into PROP_SPR.memorial is n>>>3 (bit 0 = mirror)
            txt = " ".join(t.get(k, "") for k in ("name", "description", "inscription", "memorial", "artwork_type", "subject")).lower()
            if re.search(r"т-34|t-34|танк|tank|ису-|іс-", txt): hgt0 = 7 << 3
            elif re.search(r"вогонь|огонь|flame", txt): hgt0 = 3 << 3
            elif re.search(r"обеліск|обелиск|obelisk", txt): hgt0 = 0
            elif re.search(r"statue|bust|sculpture|пам'ятник|памятник|погруддя|бюст", txt) or t.get("tourism") == "artwork": hgt0 = 2 << 3
            else: hgt0 = 1 << 3  # stele / plaque, the most common memorial
        elif t.get("historic") == "aircraft":
            # museum exhibits: the model comes from the type tag, the heading from the hash (not mapped)
            ty = (t.get("aircraft:type") or t.get("name") or "").lower()
            idx = 0 if t.get("aircraft") == "helicopter" or "mi-8" in ty or "мі-8" in ty else 5 if "114" in ty else 1 if "154" in ty else 2 if "134" in ty or "як-42" in ty else 3 if "ан-12" in ty else 6 if "як-40" in ty else 4
            kind, hgt0 = "aircraft", (idx << 5) | (h32("ac", x, y) % 32)
        elif t.get("advertising") == "billboard":
            kind = "billboard"
        elif t.get("power") == "tower":
            kind = "pylon"
        elif t.get("power") == "pole":
            kind = "pole"
        elif am == "fountain":
            kind = "fountain"
        elif am == "waste_basket":
            kind = "urn"
        elif am == "shelter":
            kind = "bus_stop"
        elif t.get("shop") == "kiosk":
            kind = "kiosk"
        if kind:
            i, j = tile_of(x, y)
            if 0 <= i < NX and 0 <= j < NY:
                tiles[(i, j)]["p"].append([PT.index(kind), round((x - i * TS) * Q), round((y - j * TS) * Q), hgt0 if hgt0 is not None else h32("pp", x, y) % 256])
            continue
        # a staffed street stand where the map has a florist or a shawarma / fast-food place: pushed out of the building onto the pavement
        stand = "florist" if t.get("shop") == "florist" else "shawarma" if am == "fast_food" and not re.search(r"mcdonald|kfc|макдональд", (nm or "").lower()) else None
        if stand:
            pt = Point(x, y); sx, sy, ok = x, y, True
            face = h32("st", x, y) % 256  # the way the counter window looks (towards the street, away from the wall)
            for k in bld_tree.query(pt.buffer(1)):
                g = bld_geoms[k]
                if g.contains(pt):
                    if g.area < 45: ok = False; break  # already a kiosk building of its own
                    e = g.exterior; q0 = e.interpolate(e.project(pt)); dd = math.hypot(q0.x - x, q0.y - y) or 1
                    sx, sy = q0.x + (q0.x - x) / dd * 2.6, q0.y + (q0.y - y) / dd * 2.6
                    face = int((math.atan2(q0.y - y, q0.x - x) % (2 * math.pi)) / (2 * math.pi) * 256) % 256
                    if any(bld_geoms[m].distance(Point(sx, sy)) < 1.2 for m in bld_tree.query(Point(sx, sy).buffer(2))): ok = False
                    break
            if ok and not any(all_road_geoms[m].contains(Point(sx, sy)) for m in road_buf_tree_early.query(Point(sx, sy))):
                i, j = tile_of(sx, sy)
                if 0 <= i < NX and 0 <= j < NY:
                    tiles[(i, j)]["p"].append([PT.index(stand), round((sx - i * TS) * Q), round((sy - j * TS) * Q), face])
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
        bay = []
        if kind in ("bus_stop", "tram_stop"):
            x, y = to_kerb(x, y)
            if kind == "bus_stop":
                x, y, bay = stop_bay(x, y)
        i, j = tile_of(x, y)
        if 0 <= i < NX and 0 <= j < NY:
            hgt = 0
            if kind == "chimney":
                try:
                    hgt = int(float(t.get("height", "0").split()[0]))
                except ValueError:
                    hgt = 0
                if not hgt:
                    # stacks standing together share one height (a hashed cell); a row of five or more is a row of low process stacks
                    lu_c = landuse_at(Point(x, y))
                    cx_, cy_ = int(x // 60), int(y // 60)
                    near = sum(1 for (qx, qy) in chim_xy if abs(qx - x) < 60 and abs(qy - y) < 60)
                    hh = h32("ch", cx_, cy_)
                    hgt = (30 + hh % 15 if near >= 5 else 60 + hh % 60) if lu_c in ("ind", "quarry") else (24 + hh % 12)
            tiles[(i, j)]["p"].append([PT.index(kind), round((x - i * TS) * Q), round((y - j * TS) * Q), hgt] + bay)

    print("bus bays", len(bays))

    # ---- linear details: fences, walls, hedges, tree rows, power lines, pipelines
    LINE_KINDS = ["fence", "wall", "hedge", "power", "pipe", "concrete", "railing", "retaining"]
    n_lines = 0
    for l in raw.get("lines", []):
        t = l["tags"]
        b = t.get("barrier")
        if t.get("natural") == "tree_row":
            ln = LineString([proj(*p) for p in l["pts"]])
            d = 3.0
            while d < ln.length:
                pt = ln.interpolate(d); d += 6.5 + rnd("trw", pt.x, pt.y) * 2
                if in_lane(pt.x, pt.y, 0.8):
                    continue
                real_trees.append((pt.x, pt.y))
                put_xy = tile_of(pt.x, pt.y)
                if 0 <= put_xy[0] < NX and 0 <= put_xy[1] < NY:
                    tiles[put_xy]["p"].append([PT.index("tree"), round((pt.x - put_xy[0] * TS) * Q), round((pt.y - put_xy[1] * TS) * Q), h32("rt", pt.x, pt.y) % 256])
            continue
        if b in ("fence", "guard_rail"):
            ft = t.get("fence_type", "")
            kind = "concrete" if ft in ("concrete", "brick", "stone") else "railing" if ft in ("railing", "metal_bars") or b == "guard_rail" else "fence"
        elif b == "wall":
            kind = "wall"
        elif b == "retaining_wall":
            kind = "retaining"
        elif b == "hedge":
            kind = "hedge"
        elif t.get("power") in ("line", "minor_line"):
            kind = "power"
        elif t.get("man_made") == "pipeline" and t.get("location") != "underground":
            kind = "pipe"
        else:
            continue
        ln = LineString([proj(*p) for p in l["pts"]]).simplify(0.3)
        if ln.length < 2:
            continue
        for i, j in tiles_for_bounds(ln.bounds, 2):
            for part in lines_of(ln.intersection(tile_box(i, j, 1))):
                tiles[(i, j)]["f"].append([LINE_KINDS.index(kind), h32("ln", part.coords[0][0], part.coords[0][1]) % 256] + enc(part.coords, i * TS, j * TS))
                n_lines += 1
    print("real trees", len(real_trees), "line pieces", n_lines)
    real_tree_index = STRtree([Point(x, y) for x, y in real_trees]) if real_trees else None

    # ---- courtyards: sample points among apartment blocks
    print("courtyards...")
    apt_geoms = [p for (_, p, k, lv, *_r) in homes_cand if k == "apt" and lv >= 4]
    apt_tree = STRtree(apt_geoms)
    road_buf_tree = STRtree(all_road_geoms)
    n_yard = 0
    # playground kit only inside the real playgrounds (OSM leisure=playground)
    for g, c in zip(area_geoms, area_cls):
        if c != "play" or g.area > 6000:
            continue
        kit = ["swing", "slide", "play", "play", "swing", "play"]
        b0 = g.bounds; k = 0
        for x in np.arange(b0[0] + 4, b0[2], 7.0):
            for y in np.arange(b0[1] + 3, b0[3], 6.0):
                pt = Point(x, y)
                if not g.buffer(-1.5).contains(pt) or k >= 7:
                    continue
                i, j = tile_of(x, y)
                tiles[(i, j)]["p"].append([PT.index(kit[(k + h32("pk", x) ) % len(kit)]), round((x - i * TS) * Q), round((y - j * TS) * Q), h32("s", x, y) % 256])
                k += 1; n_yard += 1
        if g.area > 150:  # kids play where the playground is
            cc = g.representative_point(); i, j = tile_of(cc.x, cc.y)
            tiles[(i, j)]["p"].append([PT.index("kids"), round((cc.x - i * TS) * Q), round((cc.y - j * TS) * Q), h32("kd", cc.x) % 256])
    print("yard points", n_yard)

    # ---- real trees measured on the imagery (crowns >= 2.4 m), off buildings and carriageways
    n_tree = 0
    if SAT_TREES:
        from shapely import points as shp_points
        arr = np.array([t for t in SAT_TREES if t[2] >= 2.4])
        xy = np.array([proj(lo, la) for lo, la in arr[:, :2]])
        pts_g = shp_points(xy)
        hit_b = set(bld_tree.query(pts_g, predicate="intersects")[0].tolist())
        hit_r = set(road_buf_tree.query(pts_g, predicate="intersects")[0].tolist())
        woods = [g for g, c in zip(area_geoms, area_cls) if c in ("wood", "scrub")]  # parks and cemeteries keep their real crowns (the client fills them only where none were found)
        hit_w = set(STRtree(woods).query(pts_g, predicate="intersects")[0].tolist()) if woods else set()
        for k in range(len(xy)):
            if k in hit_b or k in hit_r or k in hit_w:
                continue
            x, y = xy[k]; i, j = tile_of(x, y)
            if 0 <= i < NX and 0 <= j < NY:
                tiles[(i, j)]["tr"].append((round((x - i * TS) * Q), round((y - j * TS) * Q), int(min(9, arr[k, 2]) * 10)))
                n_tree += 1
    for r in ([] if SAT_TREES else raw["roads"]):
        cls, wid = road_width(r["tags"])
        if cls not in ("pri", "sec", "ter"):
            continue
        ln = LineString([proj(*p) for p in r["pts"]])
        if ln.length < 20:
            continue
        for side in (-1, 1):
            try:
                off = ln.offset_curve(side * (wid / 2 + SIDEWALK[cls] + 1.5))
            except Exception:
                continue
            for part in lines_of(off):
                d = 6.0
                while d < part.length:
                    pt = part.interpolate(d)
                    d += 11 + rnd("tr", d, pt.x) * 6
                    if landuse_at(pt) in ("ind", "quarry", "farm", "rail"):
                        continue
                    if real_tree_index is not None and len(real_tree_index.query(pt.buffer(9))):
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

    def put_pt(kind, x, y, n):
        i, j = tile_of(x, y)
        if 0 <= i < NX and 0 <= j < NY:
            tiles[(i, j)]["p"].append([PT.index(kind), round((x - i * TS) * Q), round((y - j * TS) * Q), int(n) % 256])

    # ---- private plots: split the land between neighbouring houses, keep off the streets
    print("plots...")
    from shapely.ops import voronoi_diagram
    from shapely.geometry import MultiPoint
    n_plot = 0
    # Voronoi cells per tile (one huge diagram trips GEOS), with a margin so cells match across tile edges
    cells = []
    by_tile = defaultdict(list)
    for (p, *_r) in house_list:
        c = p.centroid
        by_tile[tile_of(c.x, c.y)].append((round(c.x, 1), round(c.y, 1)))
    for (ti, tj), own in by_tile.items():
        pts = set(own)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if di or dj:
                    for q in by_tile.get((ti + di, tj + dj), []):
                        if ti * TS - 60 < q[0] < (ti + 1) * TS + 60 and tj * TS - 60 < q[1] < (tj + 1) * TS + 60:
                            pts.add(q)
        if len(pts) < 2:
            continue
        own_set = set(own)
        try:
            vd = voronoi_diagram(MultiPoint(list(pts)), envelope=tile_box(ti, tj, 80), tolerance=0.2)
        except Exception as e:
            print("voronoi skip", ti, tj, e)
            continue
        for cell in vd.geoms:
            if any(cell.contains(Point(q)) for q in own_set if cell.bounds[0] <= q[0] <= cell.bounds[2] and cell.bounds[1] <= q[1] <= cell.bounds[3]):
                cells.append(cell)
    cell_tree = STRtree(cells)
    for hi, (p, kind, i, j) in enumerate(house_list):
        c = p.centroid
        cand = [cells[k] for k in cell_tree.query(c) if cells[k].contains(c)]
        if not cand:
            continue
        R = 13 if kind == "house" else 8
        plot = cand[0].intersection(p.buffer(R, join_style=2))
        near_roads = [all_road_geoms[k] for k in road_buf_tree.query(plot)]
        if near_roads:
            plot = plot.difference(unary_union(near_roads))
        parts = [q for q in polys_of(plot)] if not isinstance(plot, Polygon) else [plot]
        parts = [q for q in parts if q.contains(c) or q.intersects(p)]
        if not parts:
            continue
        plot = max(parts, key=lambda q: q.area).simplify(0.4, preserve_topology=True)
        if plot.area < 70 or not isinstance(plot, Polygon):
            continue
        ox, oy = i * TS, j * TS
        seed = h32("plot", c.x, c.y)
        tiles[(i, j)]["g"].append([0, seed % 256, enc(plot.exterior.coords, ox, oy, True)])
        n_plot += 1
        # the side toward the street: gate there, vegetable beds at the back
        if near_roads:
            ru = unary_union(near_roads)
            from shapely.ops import nearest_points
            gp = nearest_points(plot.exterior, ru)[0]
            vx, vy = c.x - gp.x, c.y - gp.y
            L = math.hypot(vx, vy) or 1
            vx, vy = vx / L, vy / L
            ang = int(((math.atan2(vx, -vy)) % math.pi) / math.pi * 256)  # fence direction at the gate
            put_pt("gate", gp.x, gp.y, ang)
            if rnd("dog", hi) < 0.45:
                put_pt("doghouse", gp.x + vx * 2.2 + vy * 1.8, gp.y + vy * 2.2 - vx * 1.8, seed)
            # beds behind the house
            mrr = p.minimum_rotated_rectangle
            depth = math.sqrt(p.area) / 2
            bx, by = c.x + vx * (depth + 5.5), c.y + vy * (depth + 5.5)
            bed = Polygon([(bx + vy * 4 - vx * 2.5, by - vx * 4 - vy * 2.5), (bx - vy * 4 - vx * 2.5, by + vx * 4 - vy * 2.5),
                           (bx - vy * 4 + vx * 2.5, by + vx * 4 + vy * 2.5), (bx + vy * 4 + vx * 2.5, by - vx * 4 + vy * 2.5)]).intersection(plot.buffer(-0.8))
            if isinstance(bed, Polygon) and bed.area > 12 and not bed.intersects(p):
                tiles[(i, j)]["g"].append([1, seed % 256, enc(bed.exterior.coords, ox, oy, True)])
            if rnd("wood", hi) < 0.5:
                put_pt("woodpile", c.x + vy * (depth + 1.2), c.y - vx * (depth + 1.2), seed >> 8)
            if rnd("ft", hi) < 0.7:
                tx, ty = bx + vy * (rnd("ftx", hi) - 0.5) * 6, by - vx * (rnd("ftx", hi) - 0.5) * 6
                if plot.contains(Point(tx, ty)) and not p.buffer(1.5).contains(Point(tx, ty)):
                    put_pt("yard_tree", tx, ty, seed >> 4)
    print("plots", n_plot)

    # ---- industrial yards: nothing invented any more
    n_ind = 0
    for g, c in ([]):
        if c != "ind" or g.area > 3e6:
            continue
        b0 = g.bounds
        st = 16.0
        for x in np.arange(b0[0] + st / 2, b0[2], st):
            for y in np.arange(b0[1] + st / 2, b0[3], st):
                r = rnd("ind", x, y)
                if r > 0.2:
                    continue
                jx, jy = x + (rnd("ix", x, y) - 0.5) * 8, y + (rnd("iy", x, y) - 0.5) * 8
                pt = Point(jx, jy)
                if not g.contains(pt):
                    continue
                if any(bld_geoms[k].distance(pt) < 5 for k in bld_tree.query(pt.buffer(5))):
                    continue
                if any(all_road_geoms[k].distance(pt) < 2 for k in road_buf_tree.query(pt.buffer(2))):
                    continue
                k = r / 0.2
                kind = "ore_pile" if k < 0.4 else "container" if k < 0.6 else "pipes" if k < 0.75 else "scrap" if k < 0.9 else "crane"
                put_pt(kind, jx, jy, h32("in", jx, jy))
                n_ind += 1
    print("industrial props", n_ind)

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

    with open(os.path.join(out, "addr.json"), "w", encoding="utf-8") as f:
        json.dump(addr_idx, f, ensure_ascii=False, separators=(",", ":"))

    # ---- write tiles
    total = 0
    tile_index = []
    for (i, j), t in tiles.items():
        if not any(t[k] for k in "arlwbp"):
            continue
        t["a"].sort(key=lambda a: (a[0], -a[1]))
        if t.get("tr"):
            tr = sorted(t["tr"], key=lambda v: (v[1], v[0])); flat = []; px = py = 0
            for x, y, r in tr:
                flat += [x - px, y - py, r]; px, py = x, y
            t["tr"] = flat
        s = json.dumps(t, ensure_ascii=False, separators=(",", ":"))
        total += len(s)
        tile_index.append([i, j, len(t["b"])])
        with open(os.path.join(out, "t", f"{i}_{j}.json"), "w", encoding="utf-8") as f:
            f.write(s)
    labels = [[round(p[0]), round(p[1]), p[2], {"town": 3, "suburb": 2, "village": 2, "quarter": 1}.get(p[3], 1)] for p in places]
    meta = {"bbox": BBOX, "kx": KX, "ky": KY, "ts": TS, "q": Q, "nx": NX, "ny": NY, "w": round(W), "h": round(H),
            "center": [round(cx), round(cy)], "kinds": KINDS, "areas": AREA_Z, "pts": PT, "lines": LINE_KINDS, "signs": SIGN_KINDS,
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
