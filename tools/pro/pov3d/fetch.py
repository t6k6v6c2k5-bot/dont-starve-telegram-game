import json,os,urllib.request as u
from concurrent.futures import ThreadPoolExecutor as T
def g(url):return u.urlopen(u.Request(url,headers={'User-Agent':'asset-fetch/1.0'}),timeout=90).read()
J=[]
def f(a):return json.loads(g('https://api.polyhaven.com/files/'+a))
M='grass_medium_01 fern_02 pachira_aquatica_01 jacaranda_tree shrub_04 calathea_orbifolia_01 weed_plant_02 rock_moss_set_01 rock_moss_set_02 periwinkle_plant dandelion_01 nettle_plant dead_tree_trunk'.split()
H='lakeside_sunrise spruit_sunrise meadow_2 qwantani_sunset_puresky satara_night_no_lamps kiara_1_dawn rogland_clear_night'.split()
X='brown_mud_leaves_01 river_small_rocks coast_sand_01 mud_forest'.split()
for a in M:
    d=f(a)['blend'];r=d.get('2k') or d['1k'];r=r['blend'];b=f'as/{a}/';J.append((r['url'],b+a+'.blend'))
    J+=[(v['url'],b+k) for k,v in r['include'].items()]
for a in H:J.append((f(a)['hdri']['4k']['hdr']['url'],f'as/hdri/{a}.hdr'))
for a in X:
    d=f(a)
    for k,n in(('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp')):
        if k in d:J.append((d[k]['2k']['jpg']['url'],f'as/tex/{a}_{n}.jpg'))
def dl(j):
    if '..' in j[1]:return
    os.makedirs(os.path.dirname(j[1]),exist_ok=True)
    if not os.path.exists(j[1]):open(j[1],'wb').write(g(j[0]))
with T(12) as e:list(e.map(dl,J))
