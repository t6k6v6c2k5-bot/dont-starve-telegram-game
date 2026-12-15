# QA report: pixel Kryvyi Rih (winter)

Date: 2026-12-15. Build served from `http://127.0.0.1:8790`, viewport 900x600, `hq=1`. I surveyed 34 views (zooms 1/3/6/12/24, 6 at night).
Screenshots are in `/tmp/claude-0/s/459813259929/scratchpad/qa/NN_name.png` (the batch script is `qa/batch.cjs`).
Performance: fps stayed between 300 and 400 everywhere. I saw no fps drops and no JS exceptions.

## P1: obviously broken

1. **Market stalls cover roads, and cars drive through them.** The stall grid fills the whole OSM market polygon, so stalls also sit on roads. Cars drive over the stall rows. The whole market is one repeated grid of identical double rows, with no aisles following the roads and no entrances. The same happens at night.
   - Views: 11400,24150 z6 and z12, day and night. Shots: `13_market_z6.png`, `14_market_z12.png`, `26_market_night_z12.png`.
   - Likely cause: `kr/scenery.js marketStalls()`. The `ok()` callback built in `public/app.js` around line 656 excludes buildings only. It should also reject points within road half-width plus about 2 m of a road and of service ways. It should also break the rows at the cross aisles, where the roads are.
2. **Trees grow on a paved road beside ATB, and a car stands among them.** Spruces and birches are scattered over the asphalt road west/south-west of the ATB. A red car is parked diagonally between the tree trunks, off any lane.
   - Views: 6650,25905 z12 and z24, day and night. Shots: `09_atb_z12.png`, `10_atb_z24.png`, `28_atb_night_z24.png`.
   - Likely cause: tree placement in `kr/draw.js` (the area-tree generator around line 1288, `trees.push`) and the yard-tree points. They do not test road or parking polygons. The parked-car spot (`kr/life.js` parking / `drawParkedCar`) also ignores trees.
3. **A grey translucent box under a parked car.** A semi-transparent grey rectangle (about 4x3 m) sits in the yard driveway, and a green car and a lamp are drawn over it. It looks like a placeholder or vector fallback for a missing prop, possibly a kiosk or garage-box sprite.
   - View: yard 14329,24305 z12 and z24 (also at night). Shots: `04_yard_z12.png`, `05_yard_z24.png`, `11_yard_night_z12.png`.
   - Likely cause: the prop / kiosk / shed drawer in `kr/draw.js` or `kr/scenery.js`.
4. **A ghost building is drawn as a flat translucent blue rectangle.** There are no walls or texture. Next to it is a building that is only a white roof slab with an orange outline.
   - View: 20000,20000 z6, bottom right. Shot: `24_east_z6.png`.
   - Likely cause: a vector fallback in `kr/draw.js` building bake (`prism` / roof), when a kind or texture is missing.
5. **A white column runs down from a porch across the road.** At the centre the entrance canopy of the brick block draws a white vertical strip down over the sidewalk and road. Hedge cubes float on the curb line, and faint window rows show through the low roof in front on the right.
   - View: 14470,23705 z24. Shot: `27_center_z24.png`.
   - Likely cause: the porch/canopy height in `kr/facade.js`, and the roof/facade draw order in `kr/draw.js`.

## P2: looks wrong

6. **Tree shadows float as separate grey discs.** `treeShadow` puts the ellipse about 2.9 R from the trunk, but the trunk stroke reaches only 0.5 H. Every tree therefore has a large grey disc floating away from it, and many discs look like shadows of missing trees. This is very visible on open snow and on the pink ground.
   - Views: everywhere. Shots: `23_south_z6.png`, `08_memorial_z12.png`, `07_play2_z24.png`, `02_center_z3.png`.
   - Likely cause: `kr/draw.js treeShadow()` at line 233. Pull the ellipse in to about 0.5–0.6 H, make it roughly the crown size, and connect it to the trunk.
   - Building shadows (to the upper-left on screen) also look inconsistent with tree shadows (`SUN.sx>0`). Check that both use `SUN`.
7. **Cars are too wide for the road.** On a two-lane road one car fills almost the whole carriageway, and oncoming cars overlap at the centre line. Cars are also big next to the graves (about 55 px car vs about 20 px plot at z12).
   - View: 20950,19150 z12. Shot: `25_cem_z12.png`.
   - Likely cause: car scale in `kr/cars.js` / `kr/traffic.js`, or the lane offset.
8. **People are too small next to doors.** At z24 an entrance door is about 80 px tall, while people and benches are about 20–25 px. Doors read as about 3x a person.
   - Shots: `27_center_z24.png` vs `05_yard_z24.png`.
   - Likely cause: the `drawPerson` scale in `kr/avatar.js` / `kr/life.js` vs the door size in `kr/facade.js`.
9. **Playground equipment is just thin coloured lines.** Swings and slides are drawn as one-pixel red and yellow strokes, which read as floating lines with no volume. The play area is a large blank grey rectangle.
   - Views: 13887,23330 z12 and 14060,23430 z24. Shots: `06_play1_z12.png`, `07_play2_z24.png`.
   - Likely cause: the play / swing points in `kr/scenery.js` or `kr/civic.js`.
10. **Pedestrians walk through tree trunks.** At z12 a pedestrian overlaps a spruce trunk, and pathing ignores trees.
    - View: 12500,27000 z12. Shot: `34_nw_z12.png`.
    - Likely cause: `kr/life.js` walker paths.
11. **The memorial is a generic grey box.** It is a plain grey cube with a brown plaque. The same block appears at 13900,23560 and 12500,27000.
    - Shots: `08_memorial_z12.png`, `34_nw_z12.png`.
    - Likely cause: `kr/landmarks.js`.
12. **The pink "ore dust" ground is noisy at close zoom and empty at mid zoom.** At z24 it is a high-frequency speckle that looks like noise. At z6 there are large pink fields with only roads and lamp posts.
    - Views: 16950,18850 z24; 17000,26000 z6; 9000,32000 z6. Shots: `21_garages2_z24.png`, `32_ne_z6.png`, `23_south_z6.png`.
    - Likely cause: the ground texture in `kr/draw.js` chunk bake (the area classes `tail`, `rock`, `ind`).
13. **A flat brown slab with white lines next to a school.** It looks like an untextured court or pitch fallback.
    - View: 13500,22200 z12. Shot: `19_quarry_z12.png`.
14. **Decorative curlicue lines in the park west of the centre.** At z3 there are dark spiral strokes that look like vector artefacts. They are less visible at z12.
    - View: around 14100,23700 z3, day and night. Shots: `02_center_z3.png`, `12_center_night_z3.png`.
15. **An odd object on a panel facade.** An orange object (probably a person or prop sprite) is drawn on the facade wall at about window height.
    - View: 14330,23950 z12. Shot: `31_road_z12.png`.

## P3: missing detail / realism

16. **No trolleybuses, trams or marshrutkas seen.** I saw none in any of the 34 shots, including the main avenue at 14330,23900 z6 (`30_avenue_z6.png`). The catenary is drawn, but no vehicles run on it. Kryvyi Rih is defined by trolleybuses, the Skorostnoy tram and yellow Bogdan/Etalon marshrutkas.
    - Likely cause: check the spawn rates in `kr/traffic.js` / `kr/vehicles.js`.
17. **Flat roofs have no detail.** ATB, the 9-storey panel blocks and the khrushchevkas are white slabs with at most two dots. They are missing:
    - elevator machine rooms and roof exits on 9- and 16-storey blocks;
    - antennas and satellite dishes;
    - vent stacks and parapet drip lines;
    - HVAC units on supermarkets.

    Shots: `09_atb_z12.png`, `03_yard_z6.png`, `14_market_z12.png`. Likely cause: the roof drawers in `kr/draw.js`.
18. **Yards are missing typical Soviet details.**
    - Metal garage rows ("rakushki" / garage boxes) next to blocks.
    - Bins and containers with a fenced pad.
    - Carpet-beating frames, clothes-drying poles, and a "domino" table with old men.
    - Tyre flowerbeds and stray cats.
    - Glazed balconies in mixed colours with improvised additions, AC units and satellite dishes on facades.
    - Entrance canopies with a bench on each side.
    - Snow piles along the kerbs, and courtyard parking chaos with old Ladas and Lanos.

    Current yards (`03`, `04`, `31`) are clean and sparse.
19. **No street commerce on the avenues.** There are no MAFs or kiosks (Rozetka/Nova Poshta points, "Pivo", "Kvas", "Tsvety"), no bus shelters with advertising, and no billboards. I saw only two small dark kiosks.
20. **Industry and quarries are empty.**
    - Quarry terraces have no BelAZ trucks, excavators or conveyors, and no snow on the benches (`18_quarry_z3.png`).
    - The rail yard has a single train (`22_city_z1_n.png`).
    - I saw no chimneys or smoke plumes in the shots I took.
21. **Large empty snowfields.** These are areas where data is missing, around 13000,25450 and 20000,20000 (`15_market2_z12.png`, `24_east_z6.png`). Consider filling them with paths, scattered trees, crows, ski tracks and dog walkers.
22. **Night lighting is uneven.** Lit windows cluster on parts of a facade. Market stalls, the ATB sign and kiosks are not lit, and there are no car headlights (`11`, `26`, `28`).
23. **Console noise.**
    - `GET /api/state` and `/api/config` return 404 on the static server. They are caught (`public/app.js` lines 158 and 990), but they log errors.
    - Chrome warns about `getImageData` readbacks (`kr/draw.js` lines 105, 135 and 471; `kr/life.js` line 26). Fix by passing `{willReadFrequently:true}` to `getContext('2d')` for those scratch canvases.

Not tested: flicker over time (single frames only), touch / Telegram interactions, and z1 night.
