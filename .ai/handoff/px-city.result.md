# px-city · результат

**PX=1** собирает 99 модулей при 16 пикселях на метр. Размер lossless WebP **2048 × 1569 px, 1173 КиБ** (1 201 390 байт). Индекс `tex.json` занимает 2992 байта.

## Изменения

- `city/assets/gen/px/` содержит 34 PNG. Встроенным ImageGen перерисованы все 20 исходных фасадов, 7 поверхностей земли, 5 крыш и обе цельные витрины АТБ из `v2`. Включил `roof_flat`, которую старый сборщик пропускал.
- Подготовил PNG на целевой пиксельной сетке. Выровнял границы этажей, сохранил входы, выбрал стыки в кладке и по осям колонн. Для `panel9_white`, `panel9_beige`, `modern` и `stalinka_yellow` до нужной этажности повторил типовые ряды из той же генерации. При подготовке использовал nearest и кластеризацию цветов (до 112 на фасад, 32 на поверхность). Для стыков плиток подбирал период и линию разреза в перекрытии без смешивания пикселей.
- `city/tools/build_textures.py` при `PX=1` читает PNG. Режет этажи по 48 px снизу вверх, остаток сверху идёт на карниз. У магазинов берёт нижние 48 px, у цехов, гаражей и АТБ всю стену. Поверхности 256 × 256 px. Повторной квантизации цвета и сглаживания нет. В масках света отделил стекло от синих теней и окрашенных деталей.
- [Все модули ×2](../mock/px_city_tex.png) включают маски света. [Шесть фасадов в сборке](../mock/px_city_facades.png) показывают пять этажей и два горизонтальных повтора каждого фасада.

## Проверки

Из корня проекта для сборки используется `PX=1 python3 city/tools/build_textures.py`. Результат пишется в `city/build/map/tex/{atlas.webp,tex.json}`. В этом worktree `city/build` указывает на общую рабочую копию. Проверял идентичную копию сборщика с теми же исходниками в изолированном дереве `/tmp/px/city`, общий атлас не перезаписывал.

- Проверил индекс и декодированный WebP. Все 22 фасада и 12 поверхностей присутствуют. Прямоугольники не выходят за атлас и не пересекаются. Маски непусты и совпадают по размеру с соответствующими модулями. Цветные модули попиксельно совпадают с соответствующими областями исходных PNG.
- Визуально проверил склейку 2×2 всех 12 поверхностей, горизонтальные стыки и повторение этажей. Для всех поверхностей по обеим осям и для полос `g`, `f`, `s`, `w` средний перепад RGB на границе не выше среднего между соседними пикселями внутри. Карнизы `t` проверил визуально вместе с типовым этажом, на части стыков проходят контуры колонн и панелей. Рисунок бордюра и колей направленный, в большой заливке виден период.
- Без `PX` сборки до и после изменения совпали побайтово по обоим файлам (2048 × 890, 94 модуля, 8 px/m). `git diff --check` прошёл.

## Рендер и вопросы к Claude

Код рендера не менял. В `city/public/kr/draw.js:89–93` читается `meta.ppm`. Земля (176), фасады и свет (501, 534, 561, 605), скатные крыши (1072) используют `TEX.ppm`. **В строке 1160** `drawGround` включает сглаживание через `s > 8` с комментарием про 8 px/m. В строках 1181 и 1398 порог уже зависит от `TEX.ppm`. В `kr/facade.js` процедурные фасады рисуются без атласа, там проверки `s >= 8` переключают детализацию.

- Для интеграции стоит проверить замену порога в строке 1160 и решить, нужна ли `roof_flat` для плоских крыш. Сейчас рендер её не запрашивает.
- Проверял модули из атласа. В Mini App на устройстве не проверял. Для ревью в игре важны ночная подсветка и поведение направленных текстур на поворотах улиц. В `draw.js:176` паттерн масштабируется в мировых координатах без поворота вдоль дороги.

<details>
<summary>Промпты встроенного ImageGen для финальных PNG</summary>

Для каждого имени использовал соответствующий исходник в первом слоте и уменьшенную копию `mk_city.png` во втором. Для АТБ взял `v2/atb_*_c.png`. Для финального снега использовал только макет. В таблицах имя дано без `raw_` и `.png`. В шаблонах `{subject}` заменяется текстом из соответствующей строки.

**Фасады**

```text
Style transfer. Repaint image 1 as an actual pixel art wall texture for a winter Ukrainian city game. Image 2 is only pixel style and color guidance. {subject} Full bleed, straight-on flat orthographic elevation of the WALL ONLY, horizontal seamless repeat. Keep total row count exactly, each floor same height with generous wall between window rows. Leave a little plain wall on the left and right for tiling, NO cut windows. Wall fills canvas to all four edges. No perspective, sky, rooftop, sidewalk, people, vehicles, lettering, border or snowfall. Beautiful handmade 16-bit pixel art, chunky square pixels, restrained distinct tones, sharp dark indigo outlines, blue violet shadows, icy white snowy sills, defined frames with crossbars and blue reflections, just a couple amber windows. Clear readable clusters at 48 pixels per floor, sparse dithering only on materials. No smooth shading or photorealism.
```

| Имя | subject |
|---|---|
| `fac_khrush_red` | Wide 2:1. Exactly FIVE complete rows of windows, five storeys of red brick Khrushchev block. Clearly delineated little terracotta bricks, three stacks of projecting snowy iron balconies as shown. |
| `fac_khrush_panel` | Wide 2:1. Five complete rows of windows, FIVE storeys of pale grey concrete panels, varied brown and blue enclosed balconies, external AC units. |
| `fac_khrush_silicate` | Wide 2:1. Five complete rows of windows, FIVE storeys. Off-white silicate bricks, one central stack of enclosed brown and white balconies, AC units. |
| `fac_khrush_sand` | Wide 2:1. FIVE complete rows of windows on mustard sand yellow brick, three stacks of wide loggias and glazed balconies. |
| `fac_panel9_white` | Wide 2:1. NINE complete rows of windows, nine equally tall storeys of Soviet prefabricated off-white concrete panels, visible seams and alternating stack of narrow glass balconies with AC units. |
| `fac_panel9_beige` | Wide 2:1. NINE complete rows of windows, eight typical storeys plus ground level with arched entrance. Buff beige concrete panels, central stack of long red balcony railings. |
| `fac_tower16` | Portrait 2:3. SIXTEEN complete rows of windows. Narrow grey and deep purple concrete sixteen-storey tower with vertical bands of glazed loggias. |
| `fac_modern` | Wide 2:1. TEN complete rows of windows. Modern tan and pale orange panels, broad stacks of dark inset glazed loggias. |
| `fac_stalinka_yellow` | Wide 2:1. Exactly FIVE complete rows of windows, four typical storeys above one entrance storey. Neoclassical pale buttery yellow, cream cornices and pilasters between ornate tall windows. Brown front door. |
| `fac_stalinka_pink` | Wide 2:1. FOUR complete rows of windows, three equal upper rows plus entrance level. Neoclassical pink stucco, white mouldings and arched windows, ornate central brown entrance. |
| `fac_house_white` | Panoramic 3:1. ONE storey white plaster cottage. Blue painted carved wooden details, four windows and one centered blue door with snowy awning. |
| `fac_house_brick` | Panoramic 3:1. ONE storey small red brick house. Three windows, white front door slightly right of center and dark plinth. |
| `fac_house_siding` | Panoramic 3:1. TWO complete rows of windows. Cream horizontal siding and dark stained wood window frames. Central wood door with snowy canopy. |
| `fac_shops` | Panoramic 3:1. Row of little street shops with warm glowing display windows, snowy awnings, various muted colors, no letters. Keep one row of brick apartment windows above the shops. Shopfronts occupy lower 58 percent. |
| `fac_school` | Wide 2:1. THREE complete rows of windows. Classical yellow school, white surrounds and pilasters, central double door portico. |
| `fac_kindergarten` | Panoramic 3:1. TWO complete rows of windows. Orange brick kindergarten, green cornice, white frames and white double doors in center, rain pipes. |
| `fac_hospital` | Wide 2:1. FIVE complete rows of windows, four typical floors and one grey ground floor with central hospital entry. Pale white stone with classic trim. |
| `fac_office` | Wide 2:1. FOUR complete rows of windows, three upper storeys plus dark entrance level. Grey stone civic office, tall pilasters in relief, central glass doorway with canopy. |
| `fac_industrial` | Wide 2:1. One tall factory hall of dark red brick. Three horizontal rows of tall black gridded industrial glazing, vertical brick piers and large central gates. |
| `fac_garages` | Panoramic 3:1. One continuous row of FIVE low garages. Brick piers, faded blue grey, cream and rusty red metal gates, small high strip windows, snow on lintels. |
| `fac_atb_dark` | Panorama 3:1. One supermarket shopfront as pictured. Dark graphite grey square cladding tiles, a perfectly blank white rectangular sign, wide glazed storefront with central doors. |
| `fac_atb_blue` | Panorama 3:1. One supermarket shopfront as pictured. Long blue ribbed metal fascia across the top, cream pillars, glazed storefront with yellow blank poster rectangles and blue sliding entrance doors. |

**Поверхности**

```text
Style transfer. Redraw image 1 as a single square seamless 2D video game material tile, 1024x1024. Match the deliberate hand-drawn pixel art, palette and scale of image 2 (style guide only). {subject} Entire frame filled with ONE flat, top down orthographic repeating texture, matching opposite edges, evenly lit, no perspective, no gradients or vignette, no isolated focal point, no objects, border, text or UI. Charming detailed 16-bit pixel art on a clear 256x256 logical pixel grid enlarged four times, distinct square pixel clusters, blue-violet shadows, crisp contour pixels and sparse texture dithering. Limit palette to 16 shades. No photorealism or blur.
```

| Имя | subject |
|---|---|
| `gr_asphalt` | Dark wet winter asphalt road surface #353d56, scattered tiny blue grey pebbles and a few short icy slush flecks. Two subtle broken parallel horizontal dark worn tire ruts with broken bluish wet reflections. Absolutely no lane markings, pavement edges, large cracks or curbs. |
| `gr_sidewalk` | Pale grey concrete sidewalk paving, exactly aligned regular orthogonal grid of equal square slabs 16 across 16 down with fine blue-grey recessed outlines, pale cream bevel and sparse snow along seams, as in the second image. A slim snow bank on curb down leftmost edge only. No perspective, straight grid. |
| `gr_trodden` | Well trodden, slightly dirty compacted blue-white snow. Small scattered blue grey boot scuffs, crushed granular snow, a couple faint parallel vertical tire impressions in a broad expanse of very pale snow. |
| `gr_ice` | Frozen river ice in pale turquoise blue, subtle ivory hairline cracks in an interconnected irregular web, tiny air bubbles, short ice reflections, patches of pale frost. |
| `gr_ore` | Frosty crushed rusty red iron ore gravel peeking through patchy white and blue winter snow, tiny terracotta stones and red dust. Equal proportion of snow and gravel. |
| `gr_quarry` | Layered deep maroon and red iron ore rock, rusty orange ochre highlights on rough strata running across the tile, violet shadowed cracks in open pit quarry, a couple patches of frost. |
| `roof_slate` | Old weathered corrugated grey slate roof sheets, evenly spaced fine vertical ribs, horizontal overlaps. Blue-grey with highlights of snow dust. |
| `roof_flat` | Dark muted indigo patterned diamond roofing shingles tightly spaced with tiny scattered light snow patches. Retain the small scale diamond pattern. |
| `roof_metal_red` | Roof of dark terracotta red stamped metal tiles in tiny even rows and columns, crisp rib highlights, occasional little scattered clumps of white snow as first image. |
| `roof_metal_green` | Roof of dark spruce green and teal stamped metal tiles in even rows and columns with vertical ribs and bright highlights, sparse frost accents. |
| `roof_industrial` | Galvanized industrial roof with closely spaced vertical silver blue corrugated metal ridges, darker weathered seams and rust spots. One small square frosty hatch near center. |

**gr_snow**

```text
Create a seamless 1024 square game texture, a single flat material: outdoor fresh undisturbed powder snow like the empty areas in this reference. Top-down, wall to wall WINTER SNOW ONLY. Handmade pixel art, 256 x 256 pixel grid magnified 4x nearest neighbor. Very subtle irregular windblown snowdrifts, scattered little fractured diagonal wind streaks and sparse dots and orderly dithering at edges of low contrast patches with natural asymmetry. A quiet predominantly pale periwinkle-white snowfield (#dce6ff), tiny areas of white highlight and some delicate cool lilac shadows (#b8caf0). Uniform light. No objects, no tracks, no plants, no snowflakes, no repeating rosettes, no decorative icons, no motifs, no paths or architecture, no vignette. Square hard pixel clusters, no blur.
```

</details>
