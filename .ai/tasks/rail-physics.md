# Task rail-physics: realistic motion for trams, BelAZ haul trucks and factory trains

## Goal
The user asked: "физику транспорту дай всему такую в игре" — every vehicle must move like a real one: smooth
acceleration and braking (no instant start/stop), slower in curves, the body turning as the real vehicle does, and the
body on springs (squat on start, dive on braking, lean in curves). Ordinary traffic already has it
(`carPhysics` in `city/public/kr/traffic.js`, read its comment). Bring the same to the three that still move "on rails".

## Files (only these)
- `city/public/kr/life.js` — trams: the loop `for (const t of this.trams)` (~line 345) and `drawTram`.
- `city/public/kr/vehicles.js` — only `drawTramModel` (pass the spring offset through), nothing else.
- `city/public/kr/industry.js` — BelAZ trucks (`stepBelaz`, phase `drive` and `ramp`) and trains (`stepIndustry`, `advance`, `makeTrain`, `placeCars`).
- Do NOT edit traffic.js (it is mine): just `import { carPhysics } from './traffic.js'`.
  `carPhysics(c, dt, { steer: false, kind: 'tram' | 'belaz' | 'train', len })` adds the springs only
  (c.sbx, c.sby, c.sbz) from the change of `c.v` along `c.dx/c.dy`; `drawVeh` in vehicles.js already draws the body
  offset by them. Set `c.v` (m/s) before calling it.

## What to do
1. Trams (Tatra T3, 14 m):
   - speed `t.v` with accel 1.0 m/s², service brake 1.2 m/s²; the target speed is lower ahead of tight curves
     (curvature of the rail 30 m ahead: v ≤ sqrt(1.0 / k), min 3 m/s) and the tram brakes in time to it.
   - stops: every 350–700 m of travel the tram brakes smoothly to a stop and dwells 8–15 s (as at a stop), then pulls away.
   - the body heading = chord between the two bogie points (d ± 3.4 m along the rail), not the tangent at the centre,
     so it cuts across a curve like a real rigid tram.
   - springs via carPhysics kind 'tram'; pass the offsets in drawTramModel (it builds a new `c` object — copy sbx/sby/sbz).
   - brake lights: set `t.brake` while braking if drawTramModel shows lamps (optional).
2. BelAZ (`stepBelaz`):
   - replace the instant `step = min(sp*dt, lim, b.left)` with a speed `b.v` that accelerates 0.5 m/s² (0.3 loaded)
     and brakes ≤ 1.2 m/s² so it stops exactly at `lim` / `b.left` (v ≤ sqrt(2·B·dist)). Never overshoot `lim` or `b.left`.
   - heading on the haul road: tractrix as in carPhysics (rear axle towed a wheelbase 0.6·L behind the front) or the
     chord d ± 2.5 m — your choice, no snapping at polyline corners.
   - springs via carPhysics kind 'belaz' (len 11). Keep the dump phase as it is (it sets b.mv = 2 while turning; v small).
   - Check that the BelAZ drawer uses drawVeh (so sbx applies); if not, offset it the same way.
3. Factory trains (`stepIndustry`): `m.sp` is applied at once. Add `m.v` with 0.25 m/s² accel and 0.5 m/s² braking; a
   shunter that will reverse at the siding end (`m.rev` / advance's end handling) must brake to 0 at the end, not stop dead.
   Each wagon: springs kind 'train' (tiny), heading by its own bogie chord if placeCars uses the tangent.
4. No allocations per frame in the hot loops (no new arrays/objects per vehicle per frame), no NaN when dt = 0.

## Acceptance / how to check
- `node city/tools/check-syntax.mjs` → OK.
- Write `city/tools/rail-physics-check.mjs` (node, no browser): import the pure step functions you touched (export them for
  the test if needed) or replicate a route, run 600 s at dt 1/60 and 1/20, and print: max |accel| for trams/BelAZ/trains
  (≤ 1.3 / 1.3 / 0.6 m/s²), no speed jumps > accel·dt + 1e-6, trams stop and start, BelAZ never passes `lim`, no NaN.
- Playwright screenshot (city served by `cd city && python3 -m http.server 8790`):
  tram line e.g. `?map=/build/map/&hq=1&x=15190&y=20265&z=4` and a quarry (search industry.js for site coordinates)
  — check the tram leans/pitches subtly and does not jitter. Put the PNGs in `.ai/handoff/`.
- Report in `.ai/handoff/rail-physics.result.md`.
