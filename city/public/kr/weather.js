// Real weather in Kryvyi Rih for the city (GET /api/weather on the worker, Open-Meteo behind it,
// cached there for 10 min). Dependency-free: no imports, safe to load before anything else.
//
// HOW TO WIRE IT IN (app.js / draw.js; not done here on purpose):
//   import { loadWeather, WEATHER, weatherLabel } from './kr/weather.js';
//   loadWeather();                       // once at start-up; it refreshes itself every 10 min.
//                                        // Never await it before the first frame: WEATHER already
//                                        // holds defaults and is updated in place.
//   - Falling snow: in the frame loop, instead of the constant SNOW, use
//       const snowK = SNOW_FORCED ?? WEATHER.snowRate;   // keep the ?snow= URL override if any
//       snowfall.wind = WEATHER.windX / 6;               // Snowfall drifts by wind*25 px/s, so 6 m/s ≈ 25 px/s
//       if (snowK > 0) snowfall.draw(ctx, W, H, dt, ..., snowK, night);
//     (rain is not drawn yet; WEATHER.kind === 'rain' / 'storm' is there when someone does it.)
//   - Tree / laundry sway: windAt() in draw.js returns a small angle; scale it by
//       WEATHER.sway  (0.4 in calm air .. ~3 in a gale; 1 = today's look at ~4 m/s)
//     e.g. export a setter from draw.js (`let windK = 1; export const setWind = k => windK = k;`)
//     and multiply inside windAt, then call setWind(WEATHER.sway) after each loadWeather().
//   - Overcast: darken the day a little: after the night tint, fill the screen with
//       `rgba(40,48,60,${WEATHER.overcast * 0.22 * (1 - night)})` (multiply would be nicer),
//     and/or use nightAmount() + WEATHER.overcast * 0.15 so lamps come on earlier on grey days.
//   - Fog: a flat `rgba(200,205,212,${WEATHER.fog * 0.45})` veil over the world, under the UI.
//   - UI: weatherLabel() -> "−3°, сніг" next to the clock; WEATHER.isDay can be ignored
//     (the game has its own Kyiv clock).
//   - onWeather(fn): called after every refresh, for setWind() and the label.

const REFRESH_MS = 10 * 60 * 1000;

// raw values from the worker + derived render parameters (mutated in place, keep a reference)
export const WEATHER = {
  t: -2, code: 71, wind: 3, windDir: 270, snow: 0.1, rain: 0, cloud: 80, isDay: 1, kind: 'snow',
  snowRate: 0.5, windX: 2.1, sway: 0.75, overcast: 0.6, fog: 0, rainRate: 0,
  loaded: false, updated: 0,
};

const LABELS = { // [uk, ru]
  clear: ['ясно', 'ясно'], cloudy: ['хмарно', 'облачно'], snow: ['сніг', 'снег'],
  rain: ['дощ', 'дождь'], fog: ['туман', 'туман'], storm: ['гроза', 'гроза'],
};
const clamp01 = v => Math.max(0, Math.min(1, v));

// fill the derived fields from the raw ones; exported for tests and for a ?weather= debug override
export function deriveWeather(w) {
  const kind = Array.isArray(LABELS[w.kind]) ? w.kind : 'cloudy';
  w.kind = kind;
  // snow density: by the code (light 71/85 .. heavy 75/86) and by the measured snowfall (cm/h)
  const byCode = { 71: 0.35, 73: 0.65, 75: 1, 77: 0.25, 85: 0.5, 86: 0.9 }[w.code] ?? (kind === 'snow' ? 0.5 : 0);
  w.snowRate = kind === 'snow' ? clamp01(Math.max(byCode, (w.snow || 0) / 1.5)) : 0;
  w.rainRate = kind === 'rain' || kind === 'storm' ? clamp01(Math.max(kind === 'storm' ? 0.8 : 0.35, (w.rain || 0) / 4)) : 0;
  // wind along screen x (the map is north-up): direction is where it blows FROM, so a west wind pushes east (+x)
  const rad = (w.windDir || 0) * Math.PI / 180;
  w.windX = Math.round(-Math.sin(rad) * (w.wind || 0) * 10) / 10;
  w.sway = Math.round(Math.max(0.4, Math.min(3, (w.wind || 0) / 4)) * 100) / 100;
  w.overcast = Math.round(100 * clamp01(((w.cloud || 0) / 100) * 0.7 + (kind === 'storm' ? 0.4 : kind === 'rain' ? 0.25 : kind === 'fog' ? 0.2 : kind === 'snow' ? 0.15 : 0))) / 100;
  w.fog = kind === 'fog' ? (w.code === 48 ? 0.85 : 0.65) : kind === 'snow' && w.snowRate > 0.8 ? 0.2 : 0;
  return w;
}
deriveWeather(WEATHER);

const listeners = new Set();
export function onWeather(fn) { listeners.add(fn); return () => listeners.delete(fn); }

let timer = 0, pending = null;
export function loadWeather() {
  if (!timer && typeof setInterval === 'function') timer = setInterval(() => { if (typeof document === 'undefined' || !document.hidden) loadWeather(); }, REFRESH_MS);
  if (!pending) pending = refreshWeather().finally(() => { pending = null; });
  return pending;
}
async function refreshWeather() {
  try {
    const r = await fetch('/api/weather', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    const fields = ['t', 'code', 'wind', 'windDir', 'snow', 'rain', 'cloud', 'isDay'];
    if (d?.fallback || !Array.isArray(LABELS[d?.kind]) || !fields.every(k => Number.isFinite(d[k]))) throw new Error('Weather unavailable');
    for (const k of fields) WEATHER[k] = d[k];
    WEATHER.kind = d.kind;
    WEATHER.updated = Date.now();
    WEATHER.loaded = true;
  } catch (e) {
    console.warn('weather: keeping previous values', e); // keep the last good values (or the snowy defaults)
  }
  deriveWeather(WEATHER);
  for (const fn of listeners) try { fn(WEATHER); } catch (e) { console.error(e); }
  return WEATHER;
}

// "−3°, сніг" (Ukrainian by default, 'ru' for Russian)
export function weatherLabel(lang = 'uk') {
  const t = Math.round(WEATHER.t);
  const temp = (t < 0 ? '−' + -t : String(t)) + '°';
  const l = LABELS[WEATHER.kind] || LABELS.cloudy;
  return `${temp}, ${l[lang === 'ru' ? 1 : 0]}`;
}

// the season gates for winter play (sleds, slips on ice, snowballs, shovels): snow or frost on the ground, in the cold months
export function snowy() { const m = new Date().getUTCMonth(); return (m >= 10 || m <= 2) && (WEATHER.kind === 'snow' || WEATHER.t <= 0); }
export function icy() { return snowy() && WEATHER.t <= 1; }
