"""Public transport lines of Kryvyi Rih from an OSM extract (route relations), for kr/transit.js.

  python3 city/tools/transit_extract.py region.osm.pbf city/build/map/transit.json

Every route=trolleybus / bus / share_taxi / minibus relation that lies inside the map box becomes one line
(one direction): its member ways chained into a polyline (map metres, the projection of kr_build.py) and its
stops in order (stop positions or platforms, with their names) as distances along that polyline.
Output: { lines: [ { id, t: 'trolley'|'bus'|'mini', ref, name, from, to, pts: [x0, y0, dx, dy, ...] (0.5 m),
          stops: [[s, name], ...] (s: metres along the line) } ] }
Map data © OpenStreetMap contributors, ODbL.
"""
import json
import math
import sys

import osmium

BBOX = (33.20, 47.74, 33.58, 48.12)
LON0, LAT0 = BBOX[0], BBOX[3]
KX = 111320 * math.cos(math.radians(47.93))
KY = 110574


def proj(lon, lat):
    return ((lon - LON0) * KX, (LAT0 - lat) * KY)


def inside(lon, lat):
    return BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]


KINDS = {'trolleybus': 'trolley', 'bus': 'bus', 'share_taxi': 'mini', 'minibus': 'mini'}


class Rels(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.rels = []

    def relation(self, r):
        t = r.tags
        if t.get('type') == 'route' and t.get('route') in KINDS:
            self.rels.append(dict(id=r.id, route=t.get('route'), ref=t.get('ref'), name=t.get('name'), frm=t.get('from'), to=t.get('to'),
                                  m=[(m.type, m.ref, m.role) for m in r.members]))


class Geo(osmium.SimpleHandler):
    def __init__(self, wids, nids):
        super().__init__()
        self.wids, self.nids, self.ways, self.nodes = wids, nids, {}, {}

    def node(self, n):
        if n.id in self.nids and n.location.valid():
            self.nodes[n.id] = (n.location.lon, n.location.lat, n.tags.get('name'))

    def way(self, w):
        if w.id in self.wids:
            try:
                self.ways[w.id] = ([(n.lon, n.lat) for n in w.nodes], w.tags.get('name'))
            except osmium.InvalidLocationError:
                pass


def chain(parts):
    """member ways in relation order -> one polyline (each way flipped to continue the previous one)"""
    out = []
    for k, p in enumerate(parts):
        if not out:
            if k + 1 < len(parts):  # orient the first way toward the second
                nx = parts[k + 1]
                d0 = min(math.dist(p[-1], nx[0]), math.dist(p[-1], nx[-1]))
                d1 = min(math.dist(p[0], nx[0]), math.dist(p[0], nx[-1]))
                if d1 < d0:
                    p = p[::-1]
            out = list(p)
            continue
        e = out[-1]
        if math.dist(e, p[-1]) < math.dist(e, p[0]):
            p = p[::-1]
        if math.dist(e, p[0]) > 60:  # a gap in the relation: still join it (the vehicle drives the streets anyway)
            pass
        out.extend(p[1:] if math.dist(e, p[0]) < 0.5 else p)
    return out


def project_s(pl, cum, x, y, s0=None):
    """distance along the line of the point nearest (x, y); with s0: the first pass within 30 m at or after s0"""
    best, bs = 1e18, 0
    if s0 is not None:
        for i in range(1, len(pl)):
            if cum[i] < s0:
                continue
            ax, ay = pl[i - 1]; bx, by = pl[i]; ex, ey = bx - ax, by - ay; L2 = ex * ex + ey * ey or 1e-9
            t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / L2)); d = math.hypot(ax + ex * t - x, ay + ey * t - y)
            if d < 30 and cum[i - 1] + t * math.sqrt(L2) >= s0:
                # the local minimum of this pass
                j, bd, bss = i, d, cum[i - 1] + t * math.sqrt(L2)
                while j + 1 < len(pl):
                    ax, ay = pl[j]; bx, by = pl[j + 1]; ex, ey = bx - ax, by - ay; L2 = ex * ex + ey * ey or 1e-9
                    t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / L2)); d2 = math.hypot(ax + ex * t - x, ay + ey * t - y)
                    if d2 > bd + 0.01:
                        break
                    bd, bss, j = d2, cum[j] + t * math.sqrt(L2), j + 1
                return bss, bd
        return None, 1e9
    for i in range(1, len(pl)):
        ax, ay = pl[i - 1]; bx, by = pl[i]; ex, ey = bx - ax, by - ay; L2 = ex * ex + ey * ey or 1e-9
        t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / L2)); px, py = ax + ex * t - x, ay + ey * t - y; d = px * px + py * py
        if d < best:
            best, bs = d, cum[i - 1] + t * math.sqrt(L2)
    return bs, math.sqrt(best)


def main(src, dst):
    R = Rels(); R.apply_file(src)
    wids = {m[1] for r in R.rels for m in r['m'] if m[0] == 'w'}
    nids = {m[1] for r in R.rels for m in r['m'] if m[0] == 'n'}
    G = Geo(wids, nids); G.apply_file(src, locations=True)
    lines = []
    for r in R.rels:
        parts = [G.ways[m[1]][0] for m in r['m'] if m[0] == 'w' and m[2] in ('', 'forward', 'backward', 'route') and m[1] in G.ways]
        if not parts:
            continue
        allp = [q for p in parts for q in p]
        if sum(inside(*q) for q in allp) < 0.5 * len(allp):  # the city runs 60 km north-south: lines may leave the map box
            continue
        ch = chain(parts)
        ins = [i for i, q in enumerate(ch) if inside(*q)]
        pl = [proj(*q) for q in ch[ins[0]:ins[-1] + 1]]  # cut to the map box
        # thin to ~2 m steps and keep it compact
        thin = [pl[0]]
        for q in pl[1:]:
            if math.dist(q, thin[-1]) > 2:
                thin.append(q)
        pl = thin
        cum = [0]
        for i in range(1, len(pl)):
            cum.append(cum[-1] + math.dist(pl[i - 1], pl[i]))
        if cum[-1] < 800:
            continue
        raw = []
        for typ, ref, role in r['m']:
            if not role.startswith('stop') and not role.startswith('platform'):
                continue
            if typ == 'n' and ref in G.nodes:
                lon, lat, nm = G.nodes[ref]
            elif typ == 'w' and ref in G.ways:
                pts, nm = G.ways[ref]; lon = sum(p[0] for p in pts) / len(pts); lat = sum(p[1] for p in pts) / len(pts)
            else:
                continue
            raw.append((*proj(lon, lat), nm or ''))
        # the chained polyline may run backwards: orient it by the order of the stops
        ss = [project_s(pl, cum, x, y)[0] for x, y, _ in raw]
        up = sum(1 for a, b in zip(ss, ss[1:]) if b > a); dn = sum(1 for a, b in zip(ss, ss[1:]) if b < a)
        if dn > up:
            pl = pl[::-1]
            cum = [0]
            for i in range(1, len(pl)):
                cum.append(cum[-1] + math.dist(pl[i - 1], pl[i]))
        stops, s0 = [], 0
        for x, y, nm in raw:
            sv, d = project_s(pl, cum, x, y, max(0, s0 - 30))
            if sv is None:
                continue
            if stops and abs(sv - stops[-1][0]) < 60:  # the stop position and its platform: one stop
                if nm and not stops[-1][1]:
                    stops[-1][1] = nm
                continue
            stops.append([round(sv), nm]); s0 = sv
        if len(stops) < 2:
            continue
        kind = KINDS[r['route']]
        ref = (r['ref'] or '').strip()
        if kind == 'bus' and ref and ref[:1].isdigit() and int(''.join(c for c in ref if c.isdigit()) or 0) >= 100:
            kind = 'mini'  # the city's numbered minibus taxis run as route=bus in OSM
        enc, px, py = [], 0, 0
        for x, y in pl:
            qx, qy = round(x * 2), round(y * 2); enc += [qx - px, qy - py]; px, py = qx, qy
        lines.append(dict(id=r['id'], t=kind, ref=ref, name=r['name'] or '', frm=r['frm'] or '', to=r['to'] or '', len=round(cum[-1]), pts=enc, stops=stops))
    lines.sort(key=lambda l: (l['t'], len(l['ref']), l['ref'], l['id']))
    json.dump({'lines': lines, 'src': 'OpenStreetMap contributors, ODbL'}, open(dst, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(lines), 'lines', {k: sum(1 for l in lines if l['t'] == k) for k in ('trolley', 'bus', 'mini')})


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
