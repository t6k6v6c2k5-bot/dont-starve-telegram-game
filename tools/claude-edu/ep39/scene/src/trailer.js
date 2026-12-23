// Ep39 reel: three shots cut to the score (excerpt 18.3-35.9 s of the example's music-a: the drop lands at 2.25 s,
// the second hit at 10.25 s, the climax swells at 16.3 s). Vertical 9:16, all cameras pure functions of reel time.
import { OAK } from './terrain.js';
export const LENGTH = 17.6;
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => u * u * (3 - 2 * u);
const rack = (u, u0, u1, f0, f1) => { const k = ease(Math.min(1, Math.max(0, (u - u0) / (u1 - u0)))); return 1 / lerp(1 / f0, 1 / f1, k); };
const agl = (c, x, z, h) => c.heightAt(x, z) + h;

export const SHOTS = [
  // 1. the hook (0-2.25): on the rise, the steppe falling away to the misty balka, the oak alone on its hill, the sun
  //    just right of it. Low through the feather grass, pushing in.
  { name: 'rise', dur: 2.25, fov: 40, punch: 1.0, dof: [36, 330, 14], vol: 1.1, shaft: [1.6, 1.9], shth: 0.85, tint: [1.0, 0.99, 1.0], hand: 0.35,
    cam: (u, c) => { const x = lerp(-3.0, -2.4, u), z = lerp(40, 33, u); return { pos: [x, agl(c, x, z, 1.55), z], look: [OAK.x + 16, c.oak.y + 7.5, OAK.z] }; } },
  // 2. the drop (2.25-10.25): a long, slow dolly through the grass toward the balka, longer lens; focus held on the near
  //    feather grass, then pulled to the oak; a skein of birds crosses the sun
  { name: 'walk', dur: 8, fov: 32, punch: 1.0, exp: 0.86, dof: [40, 300, 16], vol: 1.2, shaft: [1.7, 2.4], shth: 0.82, hand: 0.45,
    cam: (u, c) => { const e = ease(u), x = lerp(2.5, 4.0, u), z = lerp(-14, -40, u);
      return { pos: [x, agl(c, x, z, lerp(1.1, 7.5, e)), z], look: [OAK.x + 14, c.oak.y + lerp(9, 6, e), OAK.z], dof: [40, rack(u, 0.10, 0.40, 3.0, 270), 16] }; } },
  // 3. the climax (10.25-17.6): on the hill under the oak, rising from the grass up the backlit crown; the sun breaks
  //    through the leaves at the swell, god rays ramp in
  { name: 'oak', dur: 7.35, fov: 40, punch: 0.5, dof: [36, 62, 14], vol: 1.5, shaft: [1.8, 3.1], shth: 0.75, tint: [1.03, 1.0, 0.95], hand: 0.3,
    cam: (u, c) => { const e = ease(u), x = lerp(7, -4.5, e), z = lerp(-212, -217, u);
      return { pos: [x, agl(c, x, z, lerp(0.7, 6.5, e)), z], look: [OAK.x - 1.0, c.oak.y + lerp(8, 12, e), OAK.z], dof: [36, rack(u, 0.0, 0.35, 4, 72), 14] }; } },
];
{ let t = 0; for (const s of SHOTS) { s.t0 = t; t += s.dur; } if (Math.abs(t - LENGTH) > 1e-6) throw new Error('shots must add up to LENGTH'); }

export function shotIndexAt(T) { for (let i = SHOTS.length - 1; i >= 0; i--) if (T >= SHOTS[i].t0) return i; return 0; }
export function shotCamera(s, u, ctx, out) {
  const c = s.cam(u, ctx);
  const floor = ctx.heightAt(c.pos[0], c.pos[2]) + 0.45;
  out.pos[0] = c.pos[0]; out.pos[1] = Math.max(c.pos[1], floor); out.pos[2] = c.pos[2];
  out.look[0] = c.look[0]; out.look[1] = c.look[1]; out.look[2] = c.look[2];
  out.fov = Array.isArray(s.fov) ? lerp(s.fov[0], s.fov[1], u) : s.fov;
  out.roll = c.roll || 0;
  if (s.hand) {   // operator's hand (skill §5): slow unrelated sways plus a little tremor, deterministic in reel time
    const t = s.t0 + u * s.dur, k = s.hand, n = (a, b, c2) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.13 + c2) * 0.3 + Math.sin(t * a * 5.7 + b * 1.7) * 0.1;
    out.pos[0] += 0.05 * k * n(1.1, 0.3, 2.1); out.pos[1] += 0.035 * k * n(1.37, 1.9, 0.4); out.pos[2] += 0.04 * k * n(0.93, 4.1, 3.3);
    const dl = Math.hypot(out.look[0] - out.pos[0], out.look[1] - out.pos[1], out.look[2] - out.pos[2]) * 0.0042 * k;
    out.look[0] += dl * n(0.71, 2.6, 5.1); out.look[1] += dl * n(0.83, 0.7, 1.2); out.look[2] += dl * n(0.67, 3.3, 4.4);
    out.roll += 0.0035 * k * n(0.57, 1.1, 2.9);
  }
  const d = c.dof || s.dof; out.dof[0] = d[0]; out.dof[1] = d[1]; out.dof[2] = d[2];
  out.fov *= 1 - 0.12 / Math.max(d[1], 1.5);   // focus breathing
  return out;
}
export function shotPoses(s, ctx) {
  const r = [];
  for (let i = 0; i <= 4; i++) { const o = shotCamera(s, i / 4, ctx, { pos: [0, 0, 0], look: [0, 0, 0], dof: [0, 0, 0] }); r.push({ pos: o.pos.slice(), look: o.look.slice(), fov: o.fov }); }
  return r;
}
