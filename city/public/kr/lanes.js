// Geometry shared by the renderer, traffic and the offline rally route. Width includes the centre strip.
const WALK = { pri: 4, sec: 3.5, ter: 3, res: 2.5 };
export const sidewalk = r => WALK[r.cls] || 0;
export const centreWidth = r => r.flags & 64 ? 1.5 : r.flags & 128 ? 3.5 : 0;
const span = r => r.flags & 8 || r.w < 5 ? r.w : (r.w - centreWidth(r)) / 2;
// New maps use exact 3.5 m multiples. Older tiles have 3.2–3.3 m lanes.
export const lanesOf = r => Math.max(1, Math.floor(span(r) / 3.2));
export const laneWidth = r => span(r) / lanesOf(r);
export function laneOffset(r, k) {
  const n = lanesOf(r);
  return r.w / 2 - (Math.max(0, Math.min(n - 1, k | 0)) + 0.5) * span(r) / n;
}
