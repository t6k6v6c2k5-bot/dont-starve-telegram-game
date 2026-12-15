"""Cut Kryvyi Rih out of an OpenStreetMap extract (.osm.pbf) into a compact JSON with
roads, railways/trams, water, land use, buildings and points of interest.

  pip install osmium
  python3 city/tools/osm_extract.py dnipropetrovsk_oblast-latest.osm.pbf city/map/kr_raw.json

Map data © OpenStreetMap contributors, ODbL.
"""
import json
import sys

import osmium

BBOX = (33.20, 47.74, 33.58, 48.12)  # lon_min, lat_min, lon_max, lat_max

ROADS = {"motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified",
         "living_street", "pedestrian", "service", "track", "footway", "path"}
LANDUSE = {"industrial", "quarry", "residential", "allotments", "farmland", "forest", "grass", "cemetery",
           "garages", "commercial", "retail", "meadow", "railway", "landfill", "brownfield", "construction", "orchard"}
NATURAL = {"wood", "scrub", "grassland", "sand", "bare_rock", "water", "wetland", "heath"}
LEISURE = {"park", "garden", "stadium", "pitch", "playground", "sports_centre"}
POI_KEYS = ("amenity", "man_made", "shop", "railway", "leisure", "tourism", "historic", "public_transport", "natural", "highway",
            "barrier", "playground", "advertising", "memorial", "office", "craft", "emergency", "power", "entrance")
NODE_HW = {"street_lamp", "bus_stop", "crossing", "traffic_signals", "stop"}


def inside(lon, lat):
    return BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]


def r6(v):
    return round(v, 6)


class Handler(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads, self.rails, self.rivers, self.areas, self.buildings, self.pois = [], [], [], [], [], []
        self.lines = []  # fences, walls, hedges, tree rows, power lines

    def node(self, n):
        if not n.location.valid() or not inside(n.location.lon, n.location.lat):
            return
        t = dict(n.tags)
        if "highway" in t and t["highway"] not in NODE_HW and len(t) == 1:
            return
        if t.get("power") not in (None, "tower", "pole", "transformer", "substation") :
            return
        if any(k in t for k in POI_KEYS) or "place" in t:
            self.pois.append({"lon": r6(n.location.lon), "lat": r6(n.location.lat), "tags": t})

    def way(self, w):
        t = dict(w.tags)
        hw, rw, ww = t.get("highway"), t.get("railway"), t.get("waterway")
        if t.get("barrier") or t.get("natural") == "tree_row" or t.get("power") in ("line", "minor_line") or t.get("man_made") == "pipeline":
            try:
                pts = [(r6(nd.lon), r6(nd.lat)) for nd in w.nodes]
            except osmium.InvalidLocationError:
                return
            if any(inside(*p) for p in pts):
                self.lines.append({"pts": pts, "tags": {k: t[k] for k in ("barrier", "natural", "power", "man_made", "fence_type", "material", "height", "location") if k in t}})
            if not hw:
                return
        if not (hw in ROADS or rw in ("rail", "tram", "light_rail", "subway", "narrow_gauge") or ww in ("river", "stream", "canal", "ditch")):
            return
        try:
            pts = [(r6(nd.lon), r6(nd.lat)) for nd in w.nodes]
        except osmium.InvalidLocationError:
            return
        if not any(inside(*p) for p in pts):
            return
        keep = {k: t[k] for k in ("highway", "railway", "waterway", "name", "name:uk", "lanes", "bridge", "tunnel", "layer", "service", "usage", "oneway", "junction", "access", "motor_vehicle") if k in t}
        if hw in ROADS:
            self.roads.append({"pts": pts, "tags": keep})
        elif rw:
            self.rails.append({"pts": pts, "tags": keep})
        else:
            self.rivers.append({"pts": pts, "tags": keep})

    def area(self, a):
        t = dict(a.tags)
        kind = None
        if "building" in t:
            kind = "building"
        elif t.get("landuse") in LANDUSE or t.get("natural") in NATURAL or t.get("leisure") in LEISURE or t.get("amenity") in ("school", "hospital", "university", "kindergarten", "parking", "marketplace") or t.get("water"):
            kind = "area"
        if not kind:
            return
        rings = []
        try:
            for outer in a.outer_rings():
                ring = [(r6(n.lon), r6(n.lat)) for n in outer]
                holes = [[(r6(n.lon), r6(n.lat)) for n in inner] for inner in a.inner_rings(outer)]
                rings.append({"outer": ring, "holes": holes})
        except osmium.InvalidLocationError:
            return
        if not rings or not any(inside(*p) for r in rings for p in r["outer"]):
            return
        keep_keys = ("building", "building:levels", "levels", "name", "name:uk", "amenity", "landuse", "natural", "leisure", "water",
                     "man_made", "shop", "religion", "addr:street", "addr:housenumber", "roof:shape", "roof:colour", "building:colour", "building:material", "start_date", "height", "industrial", "power")
        item = {"rings": rings, "tags": {k: t[k] for k in keep_keys if k in t}}
        (self.buildings if kind == "building" else self.areas).append(item)


if __name__ == "__main__":
    src, out = sys.argv[1], sys.argv[2]
    h = Handler()
    h.apply_file(src, locations=True, idx="flex_mem")
    data = {"bbox": BBOX, "roads": h.roads, "rails": h.rails, "rivers": h.rivers, "areas": h.areas, "buildings": h.buildings, "pois": h.pois, "lines": h.lines}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print({k: len(v) for k, v in data.items() if isinstance(v, list)})
