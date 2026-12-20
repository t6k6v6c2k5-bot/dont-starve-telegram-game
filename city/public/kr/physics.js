// Vehicle body physics, for the picture only (the driving logic never sees it): see bodyPhysics.
// The body turns with a steering limit (a tractrix: the rear axle towed a wheelbase behind the front one) and sits on
// springs: it squats under acceleration, dives under braking, leans out of a turn, bounces over speed bumps.
// c.sbx/c.sby: the body pushed off its wheels on the ground (m), c.sbz: lifted (m); drawVeh (kr/vehicles.js) draws it there.
// per kind: [spring rate (rad/s), damping ratio, body travel per m/s² (m)]; heavier and taller sway slower and further
export const PHYS = { car: [10, 0.32, 0.045], police: [10, 0.32, 0.045], bus: [6.5, 0.28, 0.06], trolley: [5.5, 0.26, 0.07], truck: [7, 0.3, 0.05], tram: [6, 0.4, 0.025], belaz: [3.8, 0.3, 0.06], train: [5, 0.45, 0.015] };
// o.steer === false: the caller turns the body itself (the player's car, a rail vehicle, the rally on its path): springs only.
// o.kind / o.len override the type and the length (c.len is used when set)
export function bodyPhysics(c, dt, o, bumpsOf, lenOf) {
  if (!(dt > 0)) return;
  const elapsed = dt;
  dt = Math.min(dt, 0.05);
  const [w, zeta, gain] = PHYS[o && o.kind || c.type] || PHYS.car, L = o && o.len || c.len || (lenOf ? lenOf(c) : 4.5);
  // heading: turn toward the lane's direction no faster than the wheels allow (bicycle model, ~32° lock)
  // the front axle rides the lane a half wheelbase ahead of the centre; the rear axle is towed behind it, a wheelbase back
  // (a tractrix): the body points from the rear axle to the front one, so it swings round only as fast as it rolls,
  // the tail cuts inside a bend like a real car's, and a standing car never turns on the spot
  const wb = L * 0.6, fx = c.x + c.dx * wb / 2, fy = c.y + c.dy * wb / 2;
  if (o && o.steer === false) { c.hdx = c.dx; c.hdy = c.dy; }
  else if (c.hdx === undefined || c.rax === undefined) { c.hdx = c.dx; c.hdy = c.dy; c.rax = fx - c.dx * wb; c.ray = fy - c.dy * wb; c.yaw = 0; }
  else {
    let ex = fx - c.rax, ey = fy - c.ray, e = Math.hypot(ex, ey);
    if (e < wb * 0.4 || e > wb * 1.8 || ex * c.dx + ey * c.dy < e * 0.35) { ex = c.dx * wb; ey = c.dy * wb; e = wb; } // a jump, a new road far off or a U-turn: set it down straight
    c.rax = fx - ex / e * wb; c.ray = fy - ey / e * wb;
    const have = Math.atan2(c.hdy, c.hdx), a = Math.atan2(ey, ex); let da = a - have; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    c.hdx = ex / e; c.hdy = ey / e; c.yaw = da / elapsed;
  }
  c.dx = c.hdx; c.dy = c.hdy; // drawn turned this way
  // acceleration of the wheels on the ground (world m/s²), from the change of velocity; jumps between roads are ignored
  const vx = (c.v || 0) * c.hdx, vy = (c.v || 0) * c.hdy;
  let ax = 0, ay = 0;
  if (c.pvx !== undefined) { ax = (vx - c.pvx) / elapsed; ay = (vy - c.pvy) / elapsed; const m = Math.hypot(ax, ay); if (m > 9) { ax *= 9 / m; ay *= 9 / m; } }
  c.pvx = vx; c.pvy = vy;
  // the body lags behind the wheels: a damped spring pulled by -a (inertia), per axis; and a vertical spring
  c.sbx = c.sbx || 0; c.sby = c.sby || 0; c.sbz = c.sbz || 0; c.svx = c.svx || 0; c.svy = c.svy || 0; c.svz = c.svz || 0;
  const tx = -ax * gain, ty = -ay * gain;
  c.svx += (w * w * (tx - c.sbx) - 2 * zeta * w * c.svx) * dt; c.sbx += c.svx * dt;
  c.svy += (w * w * (ty - c.sby) - 2 * zeta * w * c.svy) * dt; c.sby += c.svy * dt;
  // over a speed bump: a kick up as the axles cross it; a little road roughness at speed
  if (bumpsOf && c.r && !c.bz && c.v > 0.4) for (const bd of bumpsOf(c.r)) { const u = (bd - c.d) * c.dirn; if (Math.abs(u) < c.v * dt * 1.5 + 0.05 || Math.abs(u + L * 0.6) < c.v * dt * 1.5 + 0.05) c.svz += 0.5 + c.v * 0.18; }
  if (c.v > 6 && Math.random() < dt * 2) c.svz += (Math.random() - 0.5) * 0.08;
  c.svz += (w * w * (0 - c.sbz) - 2 * 0.22 * w * c.svz) * dt; c.sbz += c.svz * dt;
  const lim = 0.28; c.sbx = Math.max(-lim, Math.min(lim, c.sbx)); c.sby = Math.max(-lim, Math.min(lim, c.sby)); c.sbz = Math.max(-0.12, Math.min(0.25, c.sbz));
}
