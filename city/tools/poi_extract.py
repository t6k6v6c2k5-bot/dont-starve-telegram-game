# poi_extract.py raw.json out.json : the places people recognise by their look (car washes, garages, cafes...) as [x, y, cat, name, isBuilding]
import json, sys
d = json.load(open(sys.argv[1]))
X = lambda lon: round((lon - 33.2) * 74588.6334, 1); Y = lambda lat: round((48.12 - lat) * 110574, 1)
def cat(t):
    a, s = t.get('amenity'), t.get('shop')
    if a == 'car_wash' or t.get('service:vehicle:car_wash') == 'yes': return 'wash'
    if s in ('car_repair', 'tyres') or a == 'car_repair': return 'sto'
    if a in ('cafe', 'ice_cream') or s in ('coffee',): return 'cafe'
    if a in ('restaurant', 'bar', 'pub', 'biergarten'): return 'rest'
    if a == 'fast_food': return 'fast'
    if s in ('bakery', 'pastry', 'confectionery'): return 'bake'
    if s == 'florist': return 'flower'
    return None
out = []
for e in d['pois']:
    t = e.get('tags') or {}; c = cat(t)
    if c: out.append([X(e['lon']), Y(e['lat']), c, (t.get('name') or '')[:28], 0])
for coll in ('buildings', 'areas'):
    for e in d[coll]:
        t = e.get('tags') or {}; c = cat(t)
        if not c: continue
        r = e['rings'][0]['outer']; lon = sum(p[0] for p in r) / len(r); lat = sum(p[1] for p in r) / len(r)
        out.append([X(lon), Y(lat), c, (t.get('name') or '')[:28], 1 if coll == 'buildings' else 2])
json.dump({'v': 1, 'p': out, 'attribution': '© OpenStreetMap contributors, ODbL'}, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
import collections; print(len(out), collections.Counter(p[2] for p in out))
