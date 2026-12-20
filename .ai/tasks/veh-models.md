# Task veh-models: detailed 3D models for every non-car vehicle (variant "Codex")

## Goal
The user: "дай кодексу поработать со всем транспортом в игре именно моделями". Today the trolleybus, marshrutka, tram,
trucks, BelAZ and railway models are a few boxes each (see `city/tools/models/{bus_laz,bus_a092,tram_t3,truck_*,belaz,rail_*}.sculta`).
Passenger cars were already redone by a generator, `city/tools/car_models.py` — read it: same level of detail is wanted
(lofted rounded bodies, real window bands with pillars, doors, lamps, bumpers, mirrors, wheels with rims and arches,
roof equipment), recognisable as the real vehicles of Kryvyi Rih. Claude makes his own variant in parallel; the user
will choose, so make yours your best.

## The vehicles (keep every model's length, width, height and footprint: the game draws and collides by them)
- `bus_laz`  — trolleybus LAZ E183 (11.97 × 2.50 × 3.05; two current-collector poles trailing back up to 5.8 m), white/blue.
- `bus_a092` — marshrutka Bogdan A092 on the Isuzu chassis (7.05 × 2.28 × 2.90), the city's yellow, sliding/folding door on the right.
- `tram_t3`  — Tatra T3SU (14.0 × 2.50 × 3.06), cream with the red band, pantograph to 5.9 m, three double doors on the right.
- `truck_plow` (8 m, orange KAMAZ/MAZ gritter with the front plough blade and the sand body), `truck_garbage` (8 m, green/white
  MAZ rear loader), `truck_gazel` (5.5 m GAZelle with a box van; its body paint is tinted: keep `mat("paint…")` on the panels
  that should take the tint), `truck_amb` (5.6 m Ukrainian ambulance van, yellow with red stripe and «+»).
- `belaz` — BelAZ-75131 (11.5 × 6.4 × 5.9): cab on the left deck, canopy over it, ladders, six huge tyres, the dump body (empty: the ore is drawn live).
- `rail_loco` (17 m TGM/TEM2 shunter, green), `rail_emu` + `rail_emu_f` (21.5 m Ukrainian EMU car, middle and head car), `rail_hopper`, `rail_ladle` (9 m hot-metal ladle car; the glowing rim is emissive).
Read the current files for each one's exact size and anything the game relies on (comment line 1 `# dirs: 32` must stay).

## How
- Write `city/tools/veh_models.py` that writes those `.sculta` files into `city/tools/models/` (like car_models.py).
  Coordinates: metres, +x forward, +y left, z up, footprint centred on the origin. Material names matter:
  `paint*` takes the tint, `glass`, `chrome`, `rim` get gloss (see GLOSS in render3d.py), emissive materials are unlit.
- Sculta binary: `SCULTA=/tmp/claude-0/s/459813259929/scratchpad/ext/sculta/target/release/sculta`
  (`$SCULTA eval --strict --scene --out x.glb file.sculta` validates a file).
- Preview: `SCULTA=... python3 city/tools/veh_preview.py bus_laz,bus_a092,tram_t3,truck_plow,truck_garbage,truck_gazel,truck_amb,belaz,rail_loco,rail_emu,rail_emu_f,rail_hopper,rail_ladle .ai/handoff/veh-models.png`
  renders 8 headings of each at the game's pixel size (×3). Look at it and iterate: readable at that size, no floating or
  intersecting parts, wheels on the ground (z=0), nothing sticking outside the old bounding box except poles/pantograph.
- Do NOT run render3d.py over the atlas, upload, or touch the game JS; do not edit car_models.py or the car_* models.

## Acceptance
- `python3 city/tools/veh_models.py` regenerates all 13 files; each passes `sculta eval --strict`.
- `.ai/handoff/veh-models.png` (the contact sheet) and `.ai/handoff/veh-models.result.md` (what each model has now).
