// Mini KR: the city's real car showrooms (OSM shop=car buildings; brands from the dealers' own sites, 2026).
// Each is a one-storey glass box in its brand's dress: the fascia band, the logo, a pylon by the road and a row of
// clean cars on the forecourt. Tapping one opens the car dealer in the phone (kr/phone.js 'cars').
const K = 0.8; // the projection (AGENTS.md)

// x, y: a point inside the building (world metres, see build/map/meta.json)
export const DEALERS = [
  { x: 17341, y: 20632, n: 'Volkswagen', sub: 'Фольксваген Центр · Вечірній бульвар', h: 7.5, wall: '#e9edf1', band: '#001e50', txt: '#ffffff', logo: 'vw', cols: ['#e9edf1', '#1b2a44', '#8a96a3', '#20262d', '#a3262a'] },
  { x: 13363, y: 23688, n: 'Renault', sub: 'Нара-Авто · проспект Миру', h: 6.8, wall: '#d9dcdf', band: '#1c1c1c', txt: '#ffffff', acc: '#efdf00', logo: 'renault', cols: ['#efdf00', '#f0f2f4', '#2a2f35', '#c24a1c', '#5d6873'] },
  { x: 12675, y: 23773, n: 'Toyota', sub: 'Алмаз Сістем · проспект Миру', h: 7.2, wall: '#eef0f2', band: '#ffffff', txt: '#2b2b2b', acc: '#eb0a1e', logo: 'toyota', cols: ['#f4f5f6', '#22262b', '#9aa1a8', '#7d1b1f', '#2c3e57'] },
  { x: 11485, y: 24413, n: 'Škoda · Honda', sub: 'вулиця Глінки', h: 6.5, wall: '#f1f3f2', band: '#0e3a2f', txt: '#ffffff', acc: '#78faae', logo: 'skoda', cols: ['#0e3a2f', '#f2f4f3', '#a9b1b6', '#cc0000', '#2a2d31'] },
  { x: 17493, y: 20023, n: 'Аеліта', sub: 'автосалон', h: 6.2, wall: '#e3e7eb', band: '#0b4da2', txt: '#ffffff', logo: 'text', cols: ['#f4f5f6', '#283240', '#8c949c', '#3f6aa5', '#b0352c'] },
  { x: 17088, y: 19030, n: 'Автостиль', sub: 'автосалон', h: 6.2, wall: '#dfe2e5', band: '#2d3136', txt: '#ffffff', acc: '#e1261c', logo: 'text', cols: ['#f4f5f6', '#202428', '#9aa1a8', '#b0352c', '#41556e'] },
  { x: 17525, y: 17449, n: 'Нара-Авто', sub: 'автосалон', h: 6.4, wall: '#d9dcdf', band: '#1c1c1c', txt: '#ffffff', acc: '#efdf00', logo: 'text', cols: ['#f0f2f4', '#2a2f35', '#efdf00', '#5d6873', '#8a1e22'] },
];

function inRing(r, x, y) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const yi = r[i + 1], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (r[j] - r[i]) * (y - yi) / (yj - yi) + r[i]) c = !c; } return c; }
export function dealerOf(b) {
  for (const d of DEALERS) if (d.x > b.bb[0] && d.x < b.bb[2] && d.y > b.bb[1] && d.y < b.bb[3] && inRing(b.rings[0], d.x, d.y)) return d;
  return null;
}

// the wall that faces the road: its outward normal, 12 m out, lands nearest a street
function frontWall(t, b) {
  const r = b.rings[0], n = r.length / 2; let best = null, bs = 1e9;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 8) continue;
    const nx = (y2 - y1) / L, ny = -(x2 - x1) / L, px = (x1 + x2) / 2 + nx * 12, py = (y1 + y2) / 2 + ny * 12;
    let dmin = 1e9;
    for (const rd of t.roads) {
      if (rd.cls === 'foot' || rd.cls === 'path' || rd.cls === 'ped') continue;
      const p = rd.pts;
      for (let k = 2; k < p.length; k += 2) { const ax = p[k - 2], ay = p[k - 1], dx = p[k] - ax, dy = p[k + 1] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); dmin = Math.min(dmin, Math.hypot(ax + dx * u - px, ay + dy * u - py)); }
    }
    const sc = dmin - L * 0.15;
    if (sc < bs) { bs = sc; best = { x1, y1, x2, y2, L, nx, ny }; }
  }
  return best;
}
// a row of cars nose to the glass on the forecourt; free(x, y) says the spot is clear of houses and lanes
export function dealerLot(t, b, d, free) {
  const w = frontWall(t, b); if (!w) return [];
  b.front = w;
  const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, out = [];
  let k = 0;
  for (let s = 2; s < w.L - 1.5; s += 2.9) {
    const o = 3.4, x = w.x1 + ux * s + w.nx * o, y = w.y1 + uy * s + w.ny * o;
    k++; if (!free(x, y) || !free(x + w.nx * 2, y + w.ny * 2)) continue;
    out.push({ kind: 'car', x, y, dx: -w.nx, dy: -w.ny, n: (b.seed + k * 37) & 255, col: d.cols[k % d.cols.length], clean: 1, real: true });
  }
  return out;
}

// ---------------------------------------------------------------- drawing
function onWall(ctx, w, fn) { const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L; ctx.save(); ctx.transform(ux, uy, 0, 1, w.x1, w.y1); fn(); ctx.restore(); }
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const lightOf = w => 0.66 + 0.34 * (-w.nx * 0.55 + w.ny * 0.83);
function fit(ctx, text, max, px, weight = 800) { ctx.font = `${weight} ${px}px "Trebuchet MS", "DejaVu Sans", sans-serif`; const m = ctx.measureText(text).width; if (m > max) ctx.font = `${weight} ${px * max / m}px "Trebuchet MS", "DejaVu Sans", sans-serif`; }

// the brand's mark, centred on x, y, about h tall (in wall space: y already squashed by the caller)
function logo(ctx, d, x, y, h) {
  const r = h / 2;
  if (d.logo === 'vw') {
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#001e50'; ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.13; ctx.lineJoin = 'miter'; ctx.beginPath();
    ctx.moveTo(x - r * 0.42, y - r * 0.62); ctx.lineTo(x - r * 0.16, y - r * 0.02); ctx.lineTo(x, y - r * 0.4); ctx.lineTo(x + r * 0.16, y - r * 0.02); ctx.lineTo(x + r * 0.42, y - r * 0.62); // V
    ctx.moveTo(x - r * 0.62, y - r * 0.08); ctx.lineTo(x - r * 0.28, y + r * 0.66); ctx.lineTo(x, y + r * 0.1); ctx.lineTo(x + r * 0.28, y + r * 0.66); ctx.lineTo(x + r * 0.62, y - r * 0.08); ctx.stroke(); // W
  } else if (d.logo === 'renault') {
    ctx.fillStyle = d.acc; ctx.fillRect(x - r * 1.05, y - r, r * 2.1, r * 2);
    ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.moveTo(x, y - r * 0.85); ctx.lineTo(x + r * 0.55, y); ctx.lineTo(x, y + r * 0.85); ctx.lineTo(x - r * 0.55, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.acc; ctx.beginPath(); ctx.moveTo(x, y - r * 0.5); ctx.lineTo(x + r * 0.3, y); ctx.lineTo(x, y + r * 0.5); ctx.lineTo(x - r * 0.3, y); ctx.closePath(); ctx.fill();
  } else if (d.logo === 'toyota') {
    ctx.strokeStyle = d.acc; ctx.lineWidth = r * 0.14;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.78, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.28, r * 0.72, r * 0.3, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 0.25, r * 0.66, 0, 0, 7); ctx.stroke();
  } else if (d.logo === 'skoda') {
    ctx.fillStyle = d.acc; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = d.band; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 7); ctx.fill();
    ctx.fillStyle = d.acc; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y + r * 0.1); ctx.quadraticCurveTo(x, y - r * 0.7, x + r * 0.55, y - r * 0.2); ctx.lineTo(x + r * 0.1, y - r * 0.05); ctx.lineTo(x - r * 0.1, y + r * 0.35); ctx.closePath(); ctx.fill(); // the winged arrow, roughly
  }
}

export function drawDealer(ctx, b, walls, s, emi, wallH) {
  const d = b.dealer, hk = wallH * K, gl = wallH - 1.5; // the glass runs up to the fascia
  const vis = walls.filter(w => !w.inner && w.L > 3);
  const front = vis.slice().sort((a, c) => c.L * c.ny - a.L * a.ny)[0];
  if (emi) { // the showroom is lit till late: the glass glows, the band and the logo light up
    for (const w of vis) onWall(ctx, w, () => {
      ctx.fillStyle = 'rgba(255,240,205,.78)'; ctx.fillRect(0.3, -(gl) * K, w.L - 0.6, (gl - 0.25) * K); ctx.fillStyle = 'rgba(40,50,62,.55)'; const nm = Math.max(2, Math.round(w.L / 2.5)); for (let i = 0; i <= nm; i++) ctx.fillRect(0.3 + (w.L - 0.6) * i / nm - 0.06, -gl * K, 0.12, (gl - 0.25) * K);
      if (w === front) { ctx.fillStyle = d.logo === 'text' ? d.band : 'rgba(255,255,255,.9)'; ctx.globalAlpha = 0.8; ctx.fillRect(w.L / 2 - 4, -(wallH - 0.05) * K, 8, 1.3 * K); ctx.globalAlpha = 1; }
    });
    return;
  }
  for (const w of walls) {
    ctx.fillStyle = shade(d.wall, lightOf(w) * (w.inner ? 0.9 : 1));
    ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - hk); ctx.lineTo(w.x1, w.y1 - hk); ctx.closePath(); ctx.fill();
  }
  for (const w of vis) onWall(ctx, w, () => {
    const L = w.L, lt = lightOf(w);
    // floor-to-fascia glass with slim mullions, the sky in it and the cars inside
    ctx.fillStyle = shade('#3b5168', lt); ctx.fillRect(0.3, -gl * K, L - 0.6, (gl - 0.2) * K);
    if (s >= 2) {
      const inside = ['#c8ccd0', '#2a3038', '#a3262a', '#e9ecef', '#3f6aa5'];
      for (let x = 2.2, i = 0; x < L - 2.2; x += 4.6, i++) { // a car seen through the glass
        ctx.fillStyle = shade(inside[(b.seed + i) % inside.length], 0.72);
        ctx.fillRect(x - 1.7, -0.95 * K, 3.4, 0.55 * K); ctx.fillRect(x - 1.0, -1.35 * K, 2.0, 0.42 * K);
      }
      ctx.fillStyle = 'rgba(200,225,245,.28)'; for (let x = 0.8; x < L - 1; x += 3.1) { ctx.beginPath(); ctx.moveTo(x, -0.25 * K); ctx.lineTo(x + 0.9, -0.25 * K); ctx.lineTo(x + 1.8, -gl * K); ctx.lineTo(x + 0.9, -gl * K); ctx.fill(); }
    }
    ctx.fillStyle = '#c9ced4'; const nm = Math.max(2, Math.round(L / 2.5)); for (let i = 0; i <= nm; i++) ctx.fillRect(0.3 + (L - 0.6) * i / nm - 0.05, -gl * K, 0.1, (gl - 0.2) * K);
    ctx.fillRect(0.3, -(gl * 0.55) * K, L - 0.6, 0.06);
    // the fascia band right round, a thin accent line under it
    ctx.fillStyle = shade(d.band, d.band === '#ffffff' ? lt : 1); ctx.fillRect(0, -(wallH) * K, L, 1.35 * K);
    if (d.acc) { ctx.fillStyle = d.acc; ctx.fillRect(0, -(wallH - 1.35) * K, L, 0.14 * K); }
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(0, -(wallH + 0.06) * K, L, 0.2 * K); // snow on the parapet
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(0, -0.3 * K, L, 0.3 * K);
  });
  if (!front) return;
  onWall(ctx, front, () => { // the entrance doors in the middle of the main front
    const L = front.L;
    ctx.fillStyle = '#7f8a96'; ctx.fillRect(L / 2 - 1.2, -2.4 * K, 2.4, 2.1 * K); ctx.fillStyle = 'rgba(190,215,240,.5)'; ctx.fillRect(L / 2 - 1.1, -2.3 * K, 1.05, 2.0 * K); ctx.fillRect(L / 2 + 0.05, -2.3 * K, 1.05, 2.0 * K);
  });
  { // the name and the mark, written left to right whichever way the wall runs
    const ux = (front.x2 - front.x1) / front.L, uy = (front.y2 - front.y1) / front.L, f = ux < 0 ? -1 : 1, L = 0, zc = wallH - 0.67, lg = d.logo !== 'text';
    ctx.save(); ctx.transform(ux * f, uy * f, 0, 1, (front.x1 + front.x2) / 2, (front.y1 + front.y2) / 2);
    ctx.fillStyle = d.txt; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit(ctx, d.n.toUpperCase(), Math.min(front.L * 0.5, 16), 0.95); ctx.fillText(d.n.toUpperCase(), L / 2 + (lg ? 1.1 : 0), -zc * K);
    if (lg) { const tw = ctx.measureText(d.n.toUpperCase()).width; ctx.save(); ctx.translate(0, -zc * K); ctx.scale(1, K); logo(ctx, d, 1.1 - tw / 2 - 1.1, 0, 1.15); ctx.restore(); }
    ctx.restore();
  }
  // the pylon by the road with the mark on top
  const fw = b.front || front;
  if (s >= 2 && fw) {
    const ux = (fw.x2 - fw.x1) / fw.L, uy = (fw.y2 - fw.y1) / fw.L, px = fw.x1 + ux * 1.2 + fw.nx * 8.5, py = fw.y1 + uy * 1.2 + fw.ny * 8.5, H = 7.5;
    ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.fillRect(px - 0.2, py - 0.1, 1.8, 0.4);
    ctx.fillStyle = shade(d.band === '#ffffff' ? '#dfe3e7' : d.band, 0.9); ctx.fillRect(px - 0.7, py - H * K, 1.4, H * K);
    ctx.fillStyle = shade(d.band === '#ffffff' ? '#dfe3e7' : d.band, 1.12); ctx.fillRect(px - 0.7, py - H * K - 0.35, 1.4, 0.35);
    ctx.save(); ctx.translate(px, py - (H - 1.1) * K); ctx.scale(1, K);
    if (d.logo !== 'text') logo(ctx, d, 0, 0, 1.15);
    else { ctx.fillStyle = d.acc || '#ffffff'; ctx.fillRect(-0.55, -0.55, 1.1, 1.1); ctx.fillStyle = d.band; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fit(ctx, d.n[0], 0.9, 0.9, 900); ctx.fillText(d.n[0], 0, 0.05); }
    ctx.restore();
  }
}
