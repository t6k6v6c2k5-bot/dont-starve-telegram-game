# Промты: Кривой Рог, зима

Каждый блок копируй целиком. Negative prompt (если есть поле) — общий, внизу файла.
Для одинакового стиля загружай `02_houses.jpg` как style reference.
Готовые файлы клади в `city/assets/raw/` с именем из заголовка.

> **Порядок генерации (важно):** дома на карте строятся по реальным контурам из OpenStreetMap и рисуются кодом,
> поэтому наборы 12–15 (здания) — необязательные, как референс. Самое полезное сначала:
> **21 (люди), 22 (интерьеры), 18 (двор), 19 (деревья), 20 (транспорт), 23 (Новый год), 16 (промышленность), 24 (символы города), 17 (тайлы)**.

## 12_khrushchevka.png — пятиэтажки
```
Cozy 16-bit pixel art sprite sheet for a top-down 3/4 view city builder, 3 Soviet five-story apartment blocks (khrushchyovka) in one row with equal empty space between them, all same scale and same baseline: 1 grey concrete panel block with 4 entrances and small balconies, 2 sand-colored brick block with 3 entrances and glazed balconies of different colors, 3 white silicate brick block with 2 entrances and satellite dishes. Each entrance has a small concrete canopy and a bench, flat roofs covered with snow, warm lit windows here and there, snow on window sills, light snow on the ground strip at the base. Clean 1px dark outlines, limited 32-color palette, soft daylight from top-left, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 13_highrise.png — девятиэтажки и высотка
```
Cozy 16-bit pixel art sprite sheet for a top-down 3/4 view city builder, 3 Soviet residential high-rise buildings in one row, same scale, same baseline, equal empty space between them: 1 long nine-story grey-blue panel building with 3 entrances and loggias, 2 nine-story building with yellow and white panels and mixed glazed balconies, 3 sixteen-story tower with vertical stripe of stairwell windows and a rooftop elevator room. Flat roofs covered with snow, some warm lit windows, air conditioners, laundry on a few balconies. Clean 1px dark outlines, limited 32-color palette, soft daylight from top-left, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 14_private_houses.png — частный сектор
```
Cozy 16-bit pixel art sprite sheet for a top-down 3/4 view city builder, 6 Ukrainian private-sector houses in a strict 3x2 grid, same scale, equal empty space between them, each house with its own small yard and fence: 1 small whitewashed house with grey slate roof and blue window frames and a picket fence, 2 red brick house with metal roof and green metal gate, 3 two-story modern cottage with brown roof and tall corrugated fence, 4 old house with a summer kitchen and a woodpile, 5 house with a glass veranda and a vine arbor, 6 tiny dacha house with a garden and a shed. Winter: snow on roofs and yards, smoke from chimneys, a dog house. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 15_city_buildings.png — городские здания
```
Cozy 16-bit pixel art sprite sheet for a top-down 3/4 view city builder, 8 public buildings of a Ukrainian industrial city in a strict 4x2 grid, same scale, equal empty space between them: 1 Orthodox church with white walls and golden onion domes, 2 typical three-story Soviet school with a stadium corner, 3 polyclinic with an ambulance bay, 4 Palace of Culture with columns and wide stairs, 5 modern grocery supermarket with a big glass front and a parking lot, 6 row of small street kiosks, 7 indoor market hall with stalls outside, 8 post office with a blue door. Winter, snow on roofs, warm lit windows, no readable text and no logos on signs. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, solid flat #FF00FF magenta background
```

## 16_industry.png — металлургия и шахты
```
Cozy 16-bit pixel art sprite sheet for a top-down 3/4 view city builder, 8 heavy industry structures of an iron-ore mining city in a strict 4x2 grid, same scale, equal empty space between them: 1 huge blast furnace with pipes and a glowing tap hole, 2 red and white mine headframe tower with big wheels, 3 long covered conveyor gallery on legs, 4 pair of tall red and white striped factory chimneys with smoke, 5 ore crushing and processing plant, 6 rusty steel mill hall with skylights, 7 gas holder tank, 8 railway ore loading station. Rusty red iron dust on the ground, snow on roofs, steam and smoke. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 17_tiles_winter.png — тайлы земли (зима)
```
Cozy 16-bit pixel art sprite sheet of seamless square ground tiles for a top-down city builder, strict 4x4 grid with equal spacing, each tile exactly square and tileable, winter season: 1 fresh snow, 2 snow with footprints, 3 slippery blue ice, 4 packed snow road with wheel ruts, 5 wet asphalt with slush, 6 grey concrete paving slabs with snow in the joints, 7 tram tracks in asphalt, 8 rusty red iron ore soil, 9 open pit quarry terrace step (red and brown rock ledge), 10 quarry bottom with puddle, 11 grey tailings sand, 12 frozen river ice with cracks, 13 dark open river water, 14 snowy steppe with dry yellow grass, 15 snowy garden beds, 16 cobblestone. Clean 1px outlines where needed, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background between tiles
```

## 18_yard_props.png — двор
```
Cozy 16-bit pixel art sprite sheet of courtyard objects of a Soviet apartment block yard, top-down 3/4 view, strict 6x3 grid with equal empty space between objects, same scale: metal playground slide, swing set, spinning carousel, sandbox with lid, horizontal bar and wall bars, carpet beating rack, clothesline with laundry, bench with two grandmothers in headscarves, empty wooden bench, two green trash containers, row of three metal garages, pigeon coop, snowman with a bucket hat, sled, parked old white Soviet sedan covered in snow, small kiosk, street lamp with warm light, bird feeder on a pole. Winter, snow on top of objects. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 19_trees_winter.png — деревья зимой
```
Cozy 16-bit pixel art sprite sheet of 8 winter trees for a top-down 3/4 view city builder, one row, same scale, equal empty space between them: bare tall poplar, bare acacia, bare chestnut tree, birch with white bark, snowy spruce, snowy pine, bare apple tree in a garden, snowy bush. Snow on branches, soft shadows. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 20_vehicles_ua.png — транспорт
```
Cozy 16-bit pixel art sprite sheet of vehicles of a Ukrainian city, top-down 3/4 view, strict grid of 5 rows and 4 columns, each row is one vehicle in 4 directions (facing down, facing left, facing right, facing up): row 1 boxy red and cream city tram, row 2 yellow minibus taxi, row 3 old white compact Soviet sedan, row 4 blue trolleybus with poles, row 5 giant yellow mining dump truck. Snow on roofs, all same scale where possible, equal spacing, no logos, no text. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, solid flat #FF00FF magenta background
```

## 21_people_actions.png — жители: действия
```
16-bit pixel art character sprite sheet for a top-down 3/4 view game, one tiny chibi townsperson in a winter jacket, hat and scarf, all clothes plain light grey so colors can be replaced later, strict grid of 6 rows and 6 columns, every cell the same size: row 1 walking to the right (6 frames), row 2 slipping on ice and falling on the back then getting up (6 frames), row 3 making and throwing a snowball to the right (6 frames), row 4 sitting on a sofa seen from the side, watching TV to the right, idle breathing and blinking (6 frames), row 5 sitting on a bench (6 frames), row 6 riding a sled down to the right (6 frames). Consistent proportions in every frame, clean 1px dark outline, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 22_interiors.png — квартиры в разрезе
```
Cozy 16-bit pixel art sprite sheet of 6 small apartment rooms shown as a front cutaway (dollhouse view: back wall, floor and side walls visible, front wall removed), strict 3x2 grid, each room exactly the same size and shape, no people: 1 Soviet-style living room with a sofa on the left facing right to a TV on a cabinet on the right, a patterned carpet on the wall, a floor lamp, 2 kitchen with a small table, fridge, gas stove, kettle and window with lace curtain, 3 bedroom with a bed, wardrobe and a cat on the bed, 4 kids room with bunk bed, desk and posters without text, 5 modern living room with a big flat TV on the right and a grey sofa on the left, plants, 6 balcony glazed with jars of pickles and a bicycle. Warm evening light from lamps, winter window with snow outside. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 23_new_year.png — Новый год
```
Cozy 16-bit pixel art sprite sheet of New Year city decorations for a top-down 3/4 view city builder, strict 4x2 grid, same scale, equal empty space between them: 1 huge decorated city New Year fir tree with colorful baubles, garlands and a gold star, 2 outdoor ice rink with a low white fence, 3 wooden Christmas market stall with lights, 4 big illuminated gift box decoration, 5 sleigh with a bearded winter wizard in a blue and white coat pulled by three white horses, 6 snow slide for kids, 7 carousel of lights, 8 snow fort with snowballs. Snow on top, warm glowing lights. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, no text, solid flat #FF00FF magenta background
```

## 24_landmarks.png — Кривой Рог
```
Cozy 16-bit pixel art sprite sheet of landmarks of the Ukrainian iron-ore city Kryvyi Rih for a top-down 3/4 view city builder, strict 4x2 grid, same scale, equal empty space between them: 1 underground express tram station entrance with a canopy, 2 large football stadium with floodlights, 3 central city square with a monument on a tall pedestal, 4 railway station building with a clock, 5 tall red and white TV tower, 6 big concert hall of the steel workers with a glass front, 7 river embankment with a bridge and lamps, 8 observation deck over a giant open-pit iron ore quarry with red terraces. Winter, snow, no readable text, no logos. Clean 1px dark outlines, limited 32-color palette, crisp hard pixels, solid flat #FF00FF magenta background
```

## Negative (для всех)
```
realistic, 3d render, photo, blurry, noise, text, letters, logos, watermark, signature, isometric, perspective distortion, cropped objects, overlapping objects, gradient background, transparent checkerboard pattern
```
