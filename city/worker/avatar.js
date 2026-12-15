// A saved look: the old keys (at most 12 short strings) plus look.av, the 3D parts (public/kr/avatar3d.js): every key
// of av must be on the allow-list the asset build writes (worker/avatar_parts.js) and hold a whole number in range.
import { AV_ALLOW } from './avatar_parts.js';

export function cleanAv(av) {
  if (!av || typeof av !== 'object' || Array.isArray(av)) return null;
  const out = { v: 1 };
  for (const [k, n] of Object.entries(AV_ALLOW)) {
    const v = av[k];
    if (v === undefined) continue;
    if (!Number.isInteger(v) || v < 0 || v >= n) return null;
    out[k] = v;
  }
  for (const k of Object.keys(av)) if (k !== 'v' && !Object.hasOwn(AV_ALLOW, k)) return null;
  return out;
}
// the stored JSON of a look from the request body, or null if it is not an object (a bad av is dropped, not fatal)
export function lookJson(look) {
  if (!look || typeof look !== 'object' || Array.isArray(look)) return null;
  const o = Object.fromEntries(Object.entries(look).filter(([k, v]) => k !== 'av' && (v === null || typeof v !== 'object')).slice(0, 12).map(([k, v]) => [String(k).slice(0, 12), String(v).slice(0, 12)]));
  const av = cleanAv(look.av);
  if (av) o.av = av;
  return JSON.stringify(o);
}
