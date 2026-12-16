# px-rooms — отделка квартиры

Готовы 15 PNG и [meta.json](../../city/public/assets/px/room/meta.json) в `city/public/assets/px/room/`. Каждый пиксель файла соответствует одному арт-пикселю. В метаданных `S = 14`, а `files` сопоставляет имя с расширением и пару `[ширина, высота]` в пикселях.

| Файлы | Размер | Рисунок |
| --- | --- | --- |
| `floor0.png`, `floor1.png`, `floor2.png` | 56×56 | Дубовые доски со смещёнными стыками, охристый линолеум с розетками, мятный кафель |
| `paper0.png` … `paper5.png` | 56×52 | Веточки, полоски с цветами, ромбы, веера, звёзды, букеты. Внизу у всех общий плинтус с тенью |
| `window.png`, `window_n.png` | 30×35 | Зимний вид с шахтным копром, панельными домами и заснеженными ветвями. Ночью в домах горит свет |
| `wall_h.png`, `wall_v.png` | 14×6, 4×18 | Тёмный срез с тонкой светлой кромкой |
| `door_h.png`, `door_v.png` | 14×3, 4×14 | Деревянные пороги |

[Превью ×2](../mock/px_rooms.png) собрано отдельно по кадру `src_home.png` из новых плиток, готовой мебели `px/furn` и кадра `idle/up` из `px/chars/f_coat.png`. При 14 px на клетку видимая ширина в 13 клеток даёт 182 арт-пикселя. Размер кадра до увеличения 182×238, после 364×476. Вручную разместил предметы и тени, оставил видимыми границы проёма рядом с героиней. На обеих стенах использовал `paper1`, как в макете. В этом кадре проёмы горизонтальные, вертикальный порог проверил отдельно.

Для рисунка использовал встроенный ImageGen. Два исходных листа привязал к сетке через Node.js и ImageMagick. Уточнил повторы, подогнал палитры, вручную восстановил мелкие орнаменты и детали окон на конечной сетке. Исходные листы и временные проверки остались вне проекта.

## Проверка

- Сверил набор файлов, размеры, метаданные и альфа-каналы через Pillow и NumPy. У окон совпадает маска, прозрачность только 0 и 255. Остальные 13 спрайтов непрозрачны.
- Собрал и просмотрел повторы 3×3 в ImageMagick. У полов проверял обе оси, у обоев горизонталь, у перегородок и порогов продольную ось. Для полов и обоев дополнительно сравнил среднюю абсолютную разницу RGB через шов с разницей на аналогичных внутренних границах. Внешний шов нигде не превысил внутренний максимум.
- Средние RGB полов при округлении равны `#bf8658`, `#cfab77`, `#a1bdba`. У обоев строки 2–46 без верхней кромки и плинтуса совпали по среднему RGB со всеми шестью цветами `papers`. Проверил нижние 29 строк каждого варианта в трёх соседних копиях.
- Проверил каждый блок 2×2 превью на точное совпадение пикселей. Сглаживания нет.
- Код игры не менял. В браузере не проверял, спрайты ещё не подключены. Коммитов, пуша и деплоя не было. Оба исходных PNG в `.ai/mock/` уже лежали в рабочем дереве как неотслеживаемые файлы, я их не менял.

## Для подключения

Координаты даны от начала клетки `(X, Y)` в пикселях, для перегородок и порогов от точки соответствующего ребра в `partition()`.

- Пол повторять с обрезкой по границам комнаты. Обои ставить в `(X, Y−52)`, для входа брать прямоугольник `(0, 23, 56, 29)` и ставить в `(X, Y−29)`.
- Оба окна ставить в `(X−3, Y−45)`. Проём 24×28 начинается в локальной точке `(3, 3)`. Ночной вариант содержит собственную раму и огни. При подключении стоит заменить старую процедурную заливку окна в `dusk`, чтобы не закрасить переплёт и не продублировать огни.
- Срезы стены ставить в `(X, Y−5)` и `(X−2, Y−4)`, пороги в `(X, Y−2)` и `(X−2, Y−2)`. Первые четыре строки вертикального среза совпадают с последними четырьмя для нахлёста при шаге 14.

Открытых вопросов по ассетам нет.

<details>
<summary>Запросы встроенному ImageGen до привязки к сетке</summary>

### Материалы

```text
Use case: stylized-concept. Create ONE square pixel art texture atlas for Mini KR, a cozy retro Ukrainian apartment game. Exactly 3 columns x 3 rows of equal square texture swatches, edge to edge perfectly aligned at thirds. No gaps, margins, dividers, labels, numbers, text, frames or drop shadows. Straight orthographic surface textures for tiling. Meticulous chunky 16-bit RPG PIXEL ART at 168x168 logical pixels total enlarged by nearest neighbor. Each swatch 56x56 fat square art pixels, limited 6-9 color palette per tile, crisp deliberate one-pixel stepped details and small dither clusters, muted quiet contrast behind furniture. Atmospheric and tactile. No blur, gradients, gloss, lighting effects, perspective or objects.
TOP ROW is three seamless floor textures seen straight down, left to right:
1. warm honey chestnut #bf8658 natural wood parquet. Eight narrow rows of horizontal oak planks with staggered seams, thin warm dark grooves, small golden highlights, short lines of wood grain.
2. faded golden ocher #cfab77 vintage Soviet patterned linoleum. Four by four small square repeats, charming simple geometric diamond star flower shapes, subtle caramel and biscuit colors, alternating faint checks.
3. seafoam #a1bdba bathroom ceramic square tiles. Exactly eight by eight squares varied mint aqua teal, pale ivory thin grout, a few pixel glints.
MIDDLE AND BOTTOM rows: six DIFFERENT vintage Soviet wallpaper patterns in distinct colors. Each panel is a straight on elevation. Delicate low contrast small repeating motifs, tiny period print details, sparse highlights in soft complementary colors. Each has the SAME thin horizontal wooden skirting board running edge to edge at very bottom of swatch, height 8%, consisting of a cream top highlight, brown front edge and dark plum shadow. No other trim or borders. Pattern continues seamless horizontally. 
MIDDLE row from left: dusty terracotta peach #d39880 with tiny leaf sprigs, sage green #94af95 with fine vertical stripes and tiny evenly spaced 3 pixel pink florets, pale straw gold #dec084 with fine ornamental diamonds. 
BOTTOM row from left: eucalyptus #77a5a1 with stylized art deco fan scales, powder blue #9eb6c6 with simple vertical pinstripes and four-point stars, muted old rose #bd98a3 with repeating little damask bouquets. Keep patterns small, about 5 repeats per panel. Flat even colors to the edges.
```

### Окна, перегородки и пороги

```text
Use case: stylized-concept. A single square pixel-art RPG architecture sprite sheet for a cozy Ukrainian apartment game, limited palette, chunky precise square pixels at a VERY LOW native resolution of only 64 x 64 art pixels enlarged. NO text labels or accessories. Front elevation. Background an even flat solid neutral dusty rose. 
Upper two thirds: two equal closed vintage rectangular apartment windows side by side. One on left daytime, one on right nighttime. Each window 30 pixels wide by 35 tall. These two windows must have IDENTICAL geometry and view. Thin dark plum outline. Painted warm cream white wooden frame, raised golden edge, ONE central vertical mullion and ONE horizontal crossbar about one third down from top, projecting white sill. Exactly 4 panes. Windows fill width. Seen through glass a tiny pixel winter view of Kryvyi Rih: clear icy pale blue sky, snow on rooftops of a few blue periwinkle Soviet apartment blocks, a distant thin mining headframe on left, snowy bare tree branches. Right version same geometry at night with indigo sky and many little amber yellow lights in apartment buildings, cool lavender shadow on frame. Crisp, readable with few pixels. 
Lower third: a small kit of level-building trim pieces, long thin horizontal pixel art strips: the cut edge of a dark plum #392e38 partition wall with a narrow bevel of ivory plaster across its top and deep plum shadow underneath, then a thin strip of warm honey oak door threshold with golden glint. Include two matching vertical strips on the far right. No objects or people, no curtains, no extra ornamentation. No perspective, no blur, no smooth shading, no gradients. Flat square pixels.
```

</details>
