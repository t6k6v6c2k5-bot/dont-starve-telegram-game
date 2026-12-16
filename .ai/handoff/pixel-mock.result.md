# pixel-mock — макеты Mini KR

## Инструменты

Доступны встроенный ImageGen (создание, перерисовка по исходному PNG и прозрачный фон) и навык `imagegen`. Локально есть ImageMagick 6, Node.js, Pillow 13, NumPy 2.5, SciPy 1.18, scikit-learn 1.10. Использовал встроенный ImageGen для двух фонов и двух наборов поз, ImageMagick и Node.js для привязки к сетке, общей палитры, ручной правки кластеров и сборки PNG. Pillow, NumPy и SciPy использованы для проверок. CLI с ключом не запускал. Условие для запасного `tools/pixelart.py` не наступило.

## Что передаю

| Файл | PNG | Содержание |
| --- | --- | --- |
| [mk_city.png](../mock/mk_city.png) | 780×1200 | Зимний двор, кирпичная пятиэтажка, дорога, дорожки и две кнопки. Вручную добавлены участки шахматного дизеринга снега и асфальта, уточнены иконки. |
| [mk_home.png](../mock/mk_home.png) | 780×1020 | Исходная планировка. В проходе стоит героиня из второй строки листа, спиной к зрителю, рост 40 арт-пикселей. |
| [mk_chars.png](../mock/mk_chars.png) | 640×416 | Прозрачный лист 8×4. Слева женщина, справа мужчина. В каждом блоке столбцы идут в порядке «стоит, шаг A, шаг Б, сидит». Строки сверху вниз — вниз, вверх, влево, вправо. |
| [mk_home_76.png](../mock/mk_home_76.png) | 780×1020 | Дополнительная примерка. Героиня повёрнута к зрителю, рост 76 арт-пикселей ближе к ~155 экранным пикселям исходника. |

Ячейка листа 80×104 экранных пикселя (40×52 арт-пикселя), точка под ногами (40, 92) от верхнего левого угла в PNG. Лица, одежда и смена ведущей руки в профиле доработаны на конечной сетке. Лист демонстрационный. Для подключения в `kr/avatar3d.js` нужно переставить строки в порядок down, left, right, up, подготовить недостающие фазы и отдельный якорь сидения.

Обе сцены повторяют расположение крупных объектов и границы исходных кадров. Генеративная перерисовка изменила мелкие детали, в частности появились ваза на столе, узор ковра и вид за окнами. `cur_player.png` использован только для ориентира. Исходники и код игры не менял. Коммитов, пуша и деплоя не было.

## Проверки

- Сопоставил кадры с исходниками и просмотрел увеличенные позы. В PNG каждый блок 2×2 одноцветный по всем четырём каналам. Палитра общая, 98 уникальных видимых RGB на весь комплект (город 97, квартиры по 98, лист 53).
- По маске альфа только 0 и 255. На листе 32 отдельные связные фигуры и 32 разных кадра. Границы ячеек свободны. Рост стоя и в движении 40 арт-пикселей (24 кадра), сидя 32 для женщины и 34 для мужчины. Низ всех фигур на строке 45 внутри ячейки при отсчёте от нуля.
- Побайтно сравнил непрозрачные пиксели героини в `mk_home.png` с соответствующим кадром листа. Совпали. В альтернативе изменилась только область героини с тенью. После проверки края стены сдвинул крупную фигуру на 3 арт-пикселя влево и повторил тесты.
- Проверки изображений прошли локально. Для быстрой проверки сетки можно сравнить PNG с копией после `-sample 50% -sample 200%` в ImageMagick. В клиенте макеты не подключались, Playwright и замеры FPS не проводились.

## Как перевести игру

1. **Масштаб.** Для ближнего плана предлагаю 28 арт-пикселей на метр по земле. При K = 0,8 вертикальный метр займёт 22,4 пикселя, человек 1,78 м — около 40, этаж 3 м — 67. Округлять итоговые экранные координаты от общей базы, чтобы ошибка не накапливалась по этажам. Сейчас в квартире 12 пикселей на полметра и UPM = 24. Согласованно перейти на 14 и 28 в отрисовке интерьера, мебели и фигур, пересчитать высоту стен и привязки. Для удалённой карты готовить уровни 14 и 7 пикселей на метр для всего мира вместе. Уровни масштабировать целиком без сглаживания, HUD оставить отдельным слоем. В макетах сохранены разные исходные приближения камер.
2. **Аватары.** В `city/tools/build_avatar_mh.py` сохранить rig, одежду и направления. Рендерить при 2–4× целевого разрешения, сохраняя глубину и маски материалов. В `pack_avatar.py` сводить покрытие по силуэту с порогом, оставлять глубину видимого материала и подбирать 3–5 тонов на материал с холодными тенями. Альфа деталей уже кодирует тип окраски, её нельзя усреднять как прозрачность. Контур в 1 пиксель и правки лица делать после проверки глубины при сборке кэшированного листа в `avatar3d.js`. Проверить ноги, глаза и ремни на всех фазах. В кадре только рисовать из кэша.
3. **Город.** Сохранить геометрию и разбиение по этажам из `kr/facade.js`. В `city/tools/build_textures.py` сейчас PPM = 8. Начать с одного набора кирпича, простенка, окон с рамами и снегом, балконов и карниза. Подготовить модули под выбранные уровни, варианты окна выбирать по существующему seed. Свет в окнах хранить отдельной маской. Для `kr/draw.js` и `kr/yard.js` подготовить зацикленные плитки снега, асфальта, колеи и кромки бордюра. Дизеринг закрепить в мировых координатах. Кэшировать статические участки и привязывать камеру к сетке при выводе без чтения canvas в цикле.
4. **Проверка перед расширением.** Собрать один двор и квартиру с тем же персонажем. На телефоне проверить переход между масштабами, дрожание рам и ног при движении, позу на стуле, память атласов и время кадра относительно текущего клиента.

## Вопрос к Claude

Какой масштаб показать игроку первым? Я бы начал с `mk_home_76.png` рядом с исходной квартирой, поскольку мебель осталась прежнего размера. `mk_home.png` показывает, почему для фигуры в 40 арт-пикселей потребуется согласовать масштаб мебели и камеры.

<details>
<summary>Финальные запросы встроенному ImageGen до привязки к сетке</summary>

Город, вход `src_city.png`

Use case: style-transfer. Edit the single attached Mini KR screenshot into a finely crafted, premium hand-pixelled life sim game screenshot of Kryvyi Rih, Ukraine. LOCK geometry, cropping, object counts, sizes, empty space, camera angle and placement of the original, like tracing over the reference. Render the exact same scene edge to edge. Strict square pixel art at 2x nearest neighbor zoom, surprisingly intricate tiny clusters and 1 pixel details. Clear stepped edges, selective one-pixel dark aubergine contours, clean flat color clusters, deliberate checkerboard dithering only on textured surfaces, limited palette with blue-violet hue shifted shadows, soft golden lit edges, muted terracotta, pine teal and ice blue. Realistic proportions. Strong clear values, exquisite details without noise. No smooth fills, gradients, blur, vector, 3D, vignette, text, borders or watermark. Portrait 13:20 (390x600 art pixels). Preserve this very specific almost straight top-down oblique winter map view, no horizon, NO change to isometric diagonal perspective. Keep the very large open snowy spaces. Winter daylight, sparse small snowflakes, long delicate periwinkle tree shadows to upper right. At far RIGHT edge only, cropped red brick five-story apartment block, snow on its roof, five stacked iron balconies with snow, tiny white framed windows, reflections and occasional amber window. Snowy deep-green spruce at 40% across 21% down, small bare trees behind it. Same narrow tiled walking paths across snowy open yards and same short green picket fence. Wet dark bluish asphalt road crosses slightly downhill from left y=58% to right y=67% exactly as in reference with a narrow vertical street sliver on extreme left. Preserve yellow-black striped speed bump, slate metal curved lamps and tiny pedestrian sign. Snowbanks on curb, slush tire tracks, pixel-dithered asphalt. Lower snowy park with the same small fir and bare trees, tiled paths. Preserve two circular navy floating buttons at lower right, pixel smartphone and white outlined chat bubble. No vehicles, no people, no new buildings or props.

Квартира, вход `src_home.png`

Use case: style-transfer. Edit the single attached Mini KR screenshot into a finely crafted, premium hand-pixelled life sim game screenshot of Kryvyi Rih, Ukraine. LOCK geometry, cropping, object counts, sizes, empty space, camera angle and placement of the original, like tracing over the reference. Render the exact same scene edge to edge. Strict square pixel art at 2x nearest neighbor zoom, surprisingly intricate tiny clusters and 1 pixel details. Clear stepped edges, selective one-pixel dark aubergine contours, clean flat color clusters, deliberate checkerboard dithering only on textured surfaces, limited palette with blue-violet hue shifted shadows, soft golden lit edges, muted terracotta, pine teal and ice blue. Realistic proportions. Strong clear values, exquisite details without noise. No smooth fills, gradients, blur, vector, 3D, vignette, text, borders or watermark. Portrait 13:17 (390x510 art pixels). Fixed orthographic dollhouse view, straight horizontal and vertical walls exactly as supplied. This is a background layer, remove only the woman and her shadow, leave her spot as empty corridor floor for sprite overlay. Preserve the walls, openings and every item. Cozy winter daylight through two partially cropped white windows on outer edges, blue view of snowy flats outside. Sage striped wallpaper with tiny pattern, dark plum wall cross-sections. Upper left kitchen with ochre patterned linoleum, cream enamel gas stove with oven and adjacent small sink, square wood dining table, three wooden stools, kettle on red stand, fridge edge. Lower left tiny pale aqua tiled bathroom, white bathtub with chrome tap, sink, washer. Narrow golden central passage to bottom entry. Right living room with warm parquet planks, narrow tall dark wooden bookcase against partition, large detailed traditional crimson patterned Ukrainian woven rug HANGING ON WALL in same place, burnt orange upholstered armchair at middle right, teal two-seat sofa with mustard cushion at bottom right. Rich material detail at pixel scale, lived-in, warm bounce light, slim contact shadows. No new props, no people, no layout change.

Женщина, прозрачный фон

Use case: stylized-concept. Mini KR game pixel art SPRITE SHEET, transparent background, portrait 4:5. EXACTLY 16 isolated full body sprites, perfectly regular 4 columns by 4 rows, all same adult person in same clothes. One adult woman, chestnut brown bob, camel brown belted knee-length winter coat with tan highlights, dark petrol blue scarf, compact very dark navy backpack, dark tights and light cream ankle boots. Modern Ukrainian life sim, realistic slender proportions, about six heads tall, tiny detailed readable face. Beautiful precise hand-drawn low-resolution pixel art for a 40-pixel-tall sprite scaled up by nearest neighbor. Crisp square chunky pixels and clean stepped edges, selective one pixel deep plum outlines, muted rich limited palette, blue-violet hue-shifted shadows and warm cream highlights from above. Slight overhead RPG game view.
ROW ONE all face camera DOWN, full frontal.
ROW TWO all face away UP, full back views.
ROW THREE all in profile facing LEFT.
ROW FOUR all in profile facing RIGHT.
Each row has these FOUR poses repeated in the same direction: column 1 standing still with feet together, column 2 walking with LEFT leg forward and opposite arm forward, column 3 walking with RIGHT leg forward and opposite arm forward, column 4 SITTING with knees bent at 90 degrees, hands resting on knees, on an invisible stool. Keep all 16 aligned to the same baseline in each row. Plenty of transparent padding between each. No stool or furniture, no background, no labels, no shadows under feet, no boxes, no borders, no anti-alias, no 3D, no chibi.

Мужчина, прозрачный фон

Use case: stylized-concept. Mini KR game pixel art SPRITE SHEET, transparent background, portrait 4:5. EXACTLY 16 isolated full body sprites, perfectly regular 4 columns by 4 rows, all same adult person in same clothes. One adult man, short dark hair, brick-red ribbed beanie, dark petrol teal padded winter parka with high collar, ochre scarf, slate blue jeans and brown lace-up boots. Modern Ukrainian life sim, realistic slender proportions, about six heads tall, tiny detailed readable face. Beautiful precise hand-drawn low-resolution pixel art for a 40-pixel-tall sprite scaled up by nearest neighbor. Crisp square chunky pixels and clean stepped edges, selective one pixel deep plum outlines, muted rich limited palette, blue-violet hue-shifted shadows and warm cream highlights from above. Slight overhead RPG game view.
ROW ONE all face camera DOWN, full frontal.
ROW TWO all face away UP, full back views.
ROW THREE all in profile facing LEFT.
ROW FOUR all in profile facing RIGHT.
Each row has these FOUR poses repeated in the same direction: column 1 standing still with feet together, column 2 walking with LEFT leg forward and opposite arm forward, column 3 walking with RIGHT leg forward and opposite arm forward, column 4 SITTING with knees bent at 90 degrees, hands resting on knees, on an invisible stool. Keep all 16 aligned to the same baseline in each row. Plenty of transparent padding between each. No stool or furniture, no background, no labels, no shadows under feet, no boxes, no borders, no anti-alias, no 3D, no chibi.

</details>
