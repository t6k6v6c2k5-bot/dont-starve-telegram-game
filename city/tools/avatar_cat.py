"""The player avatar catalogue (tools/build_avatar_mh.py renders it in Blender, tools/pack_avatar.py packs it for the game).

Every part is a MakeHuman asset (static.makehumancommunity.org: system assets and community assets, CC0 or CC-BY, see
CREDITS below and public/assets/avatar/CREDITS.txt), worn by a MakeHuman body of either sex and rendered alone in the same
poses, so the game can stack any combination with a per-pixel depth test and recolour it.
"""
# category -> (key in the saved look, colour key or None, Russian name, [(id, Russian name, asset dir or None)])
CAT = {
    'body': ('bd', None, 'Тело', [('m', 'Мужское', None), ('f', 'Женское', None)]),
    'hair': ('hr', 'hc', 'Волосы', [
        ('short', 'Короткая', 'short02'), ('side', 'Пробор', 'short03'), ('crop', 'Ёжик', 'short04'), ('classic', 'Классика', 'short01'),
        ('afro', 'Кудри', 'afro01'), ('bob', 'Каре', 'bob01'), ('bob2', 'Каре длинное', 'bob02'), ('long', 'Длинные', 'long01'),
        ('pony', 'Хвост', 'ponytail01'), ('braid', 'Коса', 'braid01'), ('bald', 'Лысый', None)]),
    'top': ('tp', 'tc', 'Верх', [
        ('puffer', 'Пуховик', 'elvs_puffer_jacket_2'), ('coat', 'Пальто', 'coat'), ('duffle', 'Дафлкот', 'f_coat_duffle'),
        ('trench', 'Плащ', 'mens_trench_coat_elv1'), ('parka', 'Парка', 'Vietnam_Military_Jacket'), ('jacket', 'Футболка', 'Jacket_T01'),
        ('flight', 'Лётная куртка', 'canadian_airforce_jacket'), ('leather', 'Кожанка', 'motorcyclejacket'),
        ('denim', 'Джинсовка', 'denim_jacket'), ('hoodie', 'Худи', 'ladieshoodiedown1'), ('sweater', 'Свитер', 'knitted_sweater_01')]),
    'bottom': ('bt', 'bc', 'Низ', [
        ('jeans', 'Джинсы', 'male-classic-jeans'), ('slim', 'Узкие джинсы', 'tightjeans'), ('slacks', 'Брюки', 'm_trousers_01'),
        ('slacks2', 'Брюки женские', 'f_trousers_01'), ('casual', 'Штаны', 'Casual_Pants'), ('cargo', 'Карго', 'cargo_pants'),
        ('track', 'Спортивки', 'Jogging_Pants_2'), ('snow', 'Зимние штаны', 'Elvs_winter_puffpant_l2')]),
    'shoes': ('sh', 'sc', 'Обувь', [
        ('winter', 'Зимние ботинки', 'winterboots'), ('ugg', 'Угги', 'ugg_boots'), ('boots', 'Ботинки', 'male_boots'),
        ('ankle', 'Полусапожки', 'boots_ankle'), ('chelsea', 'Челси', 'boots_ankle_male'), ('sneak', 'Кроссовки', 'sneakers')]),
    'hat': ('ht', 'htc', 'Шапка', [
        ('none', 'Без шапки', None), ('ushanka', 'Ушанка', 'ushanka'), ('sherpa', 'Шапка с ушами', 'sherpa_hat'),
        ('beanie', 'Шапка', 'elvs_slouchy_beanie1'), ('knit', 'Вязаная', 'mindfront_knitted_hat_01'),
        ('cap', 'Кепка', 'Snapback_Cap'), ('flat', 'Кепи', 'elvs_male_flat_cap1')]),
    'scarf': ('sf', 'sfc', 'Шарф', [('none', 'Без шарфа', None), ('scarf', 'Шарф', 'scarf'), ('wrap', 'Длинный шарф', 'Elv_Scarf1_ladies_oc')]),
}
# open tops get a plain sweater under them (drawn as part of the top, not tinted)
UNDER = {'trench': 'knitted_sweater_01', 'denim': 'knitted_sweater_01'}
SKINS = {'m': 'young_caucasian_male', 'f': 'young_caucasian_female'}
BROWS = {'m': 'eyebrow001', 'f': 'eyebrow010'}

PAL = {
    'sk': ['#f6d7bd', '#efc3a0', '#e0a87e', '#c68a5e', '#a86e46', '#8d5a3b', '#6b4330'],
    'hc': ['#1c1a1d', '#3a2a20', '#5e3f28', '#8a5f38', '#b98c55', '#e0c48a', '#f0e2b8', '#a8432e', '#c9c6c0', '#7a7a80', '#d86fa0', '#4a6fb5'],
    'tc': ['#23272f', '#3b4250', '#1f3450', '#2f5d8a', '#1d4f58', '#2e5b3c', '#556b2f', '#6a2b2b', '#a33a3a', '#c75b2a',
           '#d9a441', '#e8d9b8', '#f2f0ea', '#80848a', '#5b3f6e', '#c79aa2', '#7b5a3f', '#3a2a22'],
    'bc': ['#1f2228', '#2f3f63', '#466089', '#3b3a36', '#57493a', '#5d6470', '#2e3b2e', '#6a2b2b', '#b8b2a6', '#141418'],
    'sc': ['#2a1f19', '#5a3a26', '#1c1c20', '#8a6a4a', '#e9e6df', '#a33a3a', '#2f5d8a', '#6f6a70'],
    'htc': ['#b8463d', '#2c3340', '#e9e2cf', '#3a6ea5', '#d9a441', '#4f7a4c', '#6b4a33', '#d86fa0', '#1c1c1f', '#80848a', '#e8772e', '#5b3f6e'],
    'sfc': ['#b8463d', '#d9a441', '#3a6ea5', '#e9e2cf', '#4f7a4c', '#d86fa0', '#2c3340', '#7a2f4a', '#e8772e', '#80848a'],
}
G0 = 0.62  # base grey of recolourable cloth and hair: the game multiplies the chosen colour by pixel / G0
CODES = {'fix': 255, 'c': 254, 'skin': 253, 'hair': 252}
UPPER = ('body', 'top_', 'scarf_')  # parts that move when waving (the editor)

# cameras: pixels per metre, how the figure is seen, the cell (half width, height above the feet, below the feet; metres),
# depth steps per metre
CAMS = {
    'p': {'ppm': 208, 'el': 10, 'box': (0.62, 2.0, 0.12)},            # the editor's turntable, 8 turns
    'm': {'ppm': 36, 'ob': (0.4, 0.8), 'box': (0.62, 2.0, 0.45)},     # the map: the street people's camera
    'h': {'ppm': 72, 'ob': (1.0, 0.8), 'box': (1.05, 2.3, 1.1)},      # at home, the flat's projection: walking, sitting, lying
}
DZ = 2000  # depth steps per metre (16-bit depth)
DIRS = [('down', 0.0), ('left', -90.0), ('right', 90.0), ('up', 180.0)]
WALK = 8
WAVE = 3


def parts():
    """-> [(part key, category, asset dir)]; hair also comes cut for under a hat (~cap)"""
    out = [('body', 'body', None)]
    for c, (_, _, _, items) in CAT.items():
        if c == 'body': continue
        for pid, _, asset in items:
            if not asset: continue
            out.append((f'{c}_{pid}', c, asset))
            if c == 'hair': out.append((f'{c}_{pid}~cap', c, asset))
    return out


def frames(cam, key):
    """-> [(frame name, pose, turn index, heading degrees)] a part is rendered in; the frame index is turn * nf + fi"""
    out = []
    if cam == 'p':
        for t in range(8):
            out.append(('idle', ('idle',), t, t * 45.0))
            if key.startswith(UPPER):
                for k in range(WAVE): out.append((f'v{k}', ('wave', k), t, t * 45.0))
    else:
        for di, (_, hd) in enumerate(DIRS):
            out.append(('idle', ('idle',), di, hd))
            for k in range(WALK): out.append((f'w{k}', ('walk', k / WALK), di, hd))
            if cam == 'h':
                out.append(('sit', ('sit',), di, hd))
                out.append(('lie', ('lie', di), di, 0.0))  # lying: on the back, the head to the top (down), left, right; face down (up)
                for v in HX:
                    out.append((v, ('lie', di, 1) if v == 'l1' else ('sit', v) if v[0] == 's' else ('stand', v), di, 0.0 if v == 'l1' else hd))
    return out


# the home's extra frames: sitting (leaning back, legs crossed, phone, a sip, talking, looking round, halfway down),
# standing (looking round, phone, a stretch, arms folded), lying with a knee up
HX = ['s1', 's2', 's3', 's4', 's5', 's6', 'sd', 'i1', 'i2', 'i3', 'i4', 'l1']


def nframes(cam):
    return 1 + WAVE if cam == 'p' else 1 + WALK + (2 + len(HX) if cam == 'h' else 0)


def frame_index(cam, name):
    if name == 'idle': return 0
    if name[0] in 'vw': return 1 + int(name[1:])
    if name in HX: return 3 + WALK + HX.index(name)
    return 1 + WALK + (0 if name == 'sit' else 1)


CREDITS = """Player characters are built from MakeHuman assets (www.makehumancommunity.org): the base body, skins, eyes,
eyebrows, eyelashes and hair from the MakeHuman system assets (CC0), clothes from the MakeHuman community asset
repository. CC0 assets need no attribution; the CC-BY ones are by:"""
