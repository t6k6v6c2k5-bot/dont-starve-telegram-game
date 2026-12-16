// Mini KR: life in the flat (kr/home.js). What tapping a piece of furniture does: the character walks over, sits,
// lies down, stands in the shower, brews coffee and carries the cup to the kitchen table, cooks, reads, plays,
// watches TV (real-looking channels). Poses are drawn from the standing sprite: clipped at the seat, under a
// blanket, behind the shower curtain. Coordinates: cells of 0.5 m; a figure's feet are at ((x+0.5)*S, (y+0.8)*S).
import { CATALOG, furnSpot, furnPic } from './interior.js';
import { drawAvatar } from './avatar.js';
import { drawHomeAvatar } from './avatar3d.js';

export const S = 14;
const UPM = 28, ZK = UPM * 0.8;                 // the scene's art px per metre on the floor / per metre up
const LEG = 11;                                   // hips to feet of the 12.5-scale figure, hidden when it sits
export const sizeOf = it => { const c = CATALOG[it[0]]; return it[3] % 2 ? [c.h, c.w] : [c.w, c.h]; };
const centre = it => { const [w, h] = sizeOf(it); return [(it[1] + w / 2) * S, (it[2] + h / 2) * S]; };
const dirTo = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
const toAv = (px, py) => ({ x: px / S - 0.5, y: py / S - 0.8 });

export const CHANNELS = [
  { n: 'Футбол: «Кривбас» — «Шахтар» ⚽', k: 'ball' },
  { n: 'Новини Кривого Рогу 📰', k: 'news' },
  { n: 'Мультики 🐻', k: 'toon' },
  { n: 'Погода: Кривий Ріг ❄', k: 'meteo' },
  { n: 'Вечірній серіал 🎬', k: 'soap' },
];

// a seat turned sideways (rot 1 at a left wall faces right, rot 3 at a right wall faces left): the hips on the seat,
// the feet on the floor just past its front edge
const side = (it, X, Y, w, h, f) => it[3] === 3 ? { px: X + 4, py: Y + h * S * f + 6, dir: 'left', pose: 'sit' } : { px: X + w * S - 4, py: Y + h * S * f + 6, dir: 'right', pose: 'sit' };
// the places to sit or lie on a piece: [{ px, py, dir, pose }] (feet point of the figure)
export function seatsOf(it) {
  const [w, h] = sizeOf(it), X = it[1] * S, Y = it[2] * S, code = it[0];
  // sitting as people do: the hips on the seat, the feet on the floor just in front of the piece (the sit frames lift
  // the hips seatHeight art pixels over the feet, about the 0.4 m of a real seat)
  if (code === 'sofa') return w >= h ? [0.3, 0.7].map(f => ({ px: X + w * S * f, py: Y + h * S - 3, dir: 'down', pose: 'sit' }))
    : [0.3, 0.7].map(f => side(it, X, Y, w, h, f)); // along a side wall: sideways, facing across the room
  if (code === 'chair') return it[3] === 1 || it[3] === 3 ? [side(it, X, Y, w, h, 0.5)] : [{ px: X + w * S / 2, py: Y + h * S - 3, dir: 'down', pose: 'sit' }];
  if (code === 'stool') return [{ px: X + S / 2, py: Y + S * 0.85, dir: 'down', pose: 'sit' }];
  if (code === 'bed') return h >= w ? [{ px: X + w * S / 2, py: Y + 44, dir: 'down', pose: 'lie' }] // the head on the pillows: up, left (turned), right (turned the other way, rot 3)
    : it[3] === 3 ? [{ px: X + w * S - 44, py: Y + h * S / 2, dir: 'down', pose: 'lie', side: -1 }] : [{ px: X + 44, py: Y + h * S / 2, dir: 'down', pose: 'lie', side: 1 }];
  if (code === 'bath') return [{ px: X + w * S / 2, py: Y + h * S * 0.75, dir: 'down', pose: 'shower' }];
  return [];
}

// a figure: { x, y, dir, step, pose, look, ... } drawn into g (scene art pixels)
// the table a sitter's legs go under: its top hides them (the figures are drawn after the furniture)
export function tableOf(f, items) {
  if (f.pose !== 'sit' || f.dir === 'up') return null; // facing up, the sitter is in front of the table
  const fx = f.x + 0.5, fy = f.y + 0.8;
  for (const it of items) {
    if (it[0] !== 'table' && it[0] !== 'desk') continue;
    const [a, b] = sizeOf(it);
    if (fx > it[1] - 1 && fx < it[1] + a + 1 && fy > it[2] - 0.6 && fy < it[2] + b + 1.2) return it;
  }
  return null;
}
export function drawFigure(g, f, look, t, opt = {}) {
  if (opt.under) { // everything but the table top and the floor under it
    const it = opt.under, [a, b] = sizeOf(it), z = Math.round(CATALOG[it[0]].height * S * 2 * 0.8);
    g.save(); g.beginPath(); g.rect(-1e4, -1e4, 2e4, 2e4);
    g.rect(it[1] * S + 1, it[2] * S + 1 - z, a * S - 2, b * S + z + 3); g.clip('evenodd');
    drawFigure(g, f, look, t, Object.assign({}, opt, { under: null }));
    g.restore(); return;
  }
  const x = (f.x + 0.5) * S, y = (f.y + 0.8) * S, pose = f.pose || 'stand';
  if (pose !== 'shower' && fig3d(g, f, look, x, y, pose, t, opt)) { /* the rendered figure */ }
  else if (pose === 'sit') {
    g.save(); g.beginPath(); g.rect(x - 30, y - 80, 60, 81); g.clip();
    drawAvatar(g, x, y + LEG, look, f.dir, 0, 12.5);
    g.restore();
    if (f.seatCol) { g.fillStyle = f.seatCol; g.fillRect(Math.round(x - 7), Math.round(y - 1), 14, 3); }
  } else if (pose === 'lie') {
    g.save();
    if (f.side) { g.translate(x, y); g.rotate(-Math.PI / 2); g.translate(-x, -y); }
    drawAvatar(g, x, y, look, 'down', 0, 12.5);
    const bw = 30, top = y - 27; // the blanket from the chest down
    g.fillStyle = f.blanket || '#688bb3'; g.fillRect(Math.round(x - bw / 2), Math.round(top), bw, 29);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(Math.round(x - bw / 2), Math.round(top), bw, 3);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 8; i < 28; i += 7) g.fillRect(Math.round(x - bw / 2 + 2), Math.round(top + i), bw - 4, 1);
    g.restore();
    const hx = f.side ? x - 30 : x + 6, hy = f.side ? y - 6 : y - 36; // above the head on the pillow
    if (opt.zzz) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.fillStyle = '#e9f0ff'; g.font = `bold ${7 + i * 2}px system-ui`; g.fillText('z', hx + k * 10 + i * 3, hy - k * 18 - i * 4); g.globalAlpha = 1; }
  } else if (pose === 'shower') {
    const nb = opt.bath && opt.bath[3] % 2, hw = nb ? 11 : 17, rw = nb ? 7 : 17; // a bath along the wall: a ring rail round it, as narrow as the bath allows
    if (!drawHomeAvatar(g, x, y, look, f.dir, 'stand', 0, UPM)) drawAvatar(g, x, y, look, f.dir, 0, 12.5);
    g.fillStyle = '#def4f3'; g.fillRect(Math.round(x - rw), Math.round(y - 9), 2 * rw, 14); g.fillStyle = '#9fc3c6'; g.fillRect(Math.round(x - rw), Math.round(y - 9), 2 * rw, 2); // the bath's rim over the legs
    g.fillStyle = '#5d6b78'; g.fillRect(Math.round(x + 9), Math.round(y - 50), 2, 8); g.fillRect(Math.round(x + 3), Math.round(y - 50), 8, 2); // the shower head
    g.fillStyle = 'rgba(160,215,240,.85)'; for (let i = 0; i < 9; i++) { const k = (t * 2.2 + i * 0.37) % 1; g.fillRect(Math.round(x - 1 + ((i * 5) % 11) - 4), Math.round(y - 46 + k * 34), 1, 3); }
    // a real curtain: nobody showers in a coat, so it hides everything below the chin; only the head shows over the rod
    const ct = Math.round(y - 30);
    g.fillStyle = '#d4e9f0'; g.fillRect(Math.round(x - hw), ct, 2 * hw, Math.round(y - 9) - ct);
    g.fillStyle = '#a9cfdc'; for (let i = 2; i < 2 * hw; i += 5) g.fillRect(Math.round(x - hw + i), ct + 1, 2, Math.round(y - 9) - ct - 1); // the folds
    g.fillStyle = '#e7a6b4'; for (let i = 4; i < 2 * hw - 2; i += 10) for (let j = 5; j < 19; j += 8) g.fillRect(Math.round(x - hw + i + (j % 2) * 3), ct + j, 2, 2); // a print
    g.fillStyle = '#8a96a3'; g.fillRect(Math.round(x - hw - 1), ct - 1, 2 * hw + 2, 2); for (let i = 0; i < 2 * hw; i += 5) g.fillRect(Math.round(x - hw + i), ct - 2, 1, 2); // the rod and rings
    for (let i = 0; i < 3; i++) { const k = (t * 0.4 + i / 3) % 1; g.globalAlpha = 0.5 * (1 - k); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - 8 + i * 8, y - 50 - k * 14, 3 + k * 5, 0, 7); g.fill(); g.globalAlpha = 1; }
  } else drawAvatar(g, x, y, look, f.dir, f.step, 12.5);
  if (f.carry && pose !== 'lie' && pose !== 'shower') {
    const sip = f._fr === 's4', side = f.dir === 'left' ? -1 : f.dir === 'right' ? 1 : f.dir === 'up' ? -1 : 1;
    holding(g, f.carry, x + side * (sip ? 3 : 6), y - (sip ? 21 : pose === 'sit' ? (f._fr ? 7 : 9) : f._fr ? 16 : 19), t);
  }
}
// the figure pre-rendered from the 3D human (kr/avatar3d.js); false while its parts load (the old figure stands in)
// what a figure does while it sits or stands about: a new pose every few seconds, by what it holds and who is around
const SIT_IDLE = ['sit', 's1', 's2', 's6', 'sit', 's1', 's3', 's2', 's6', 's1'], SIT_TV = ['s1', 's1', 's2', 's1', 'sit', 's1', 's2', 's6', 's1', 's2'];
const SIT_TALK = ['s5', 'sit', 's6', 's5', 's1', 's5', 's2', 'sit', 's6', 's5'], STAND = ['stand', 'i1', 'stand', 'i4', 'stand', 'i2', 'i1', 'stand', 'i4', 'stand', 'i2', 'stand', 'i1', 'i3'];
const pick = (L, f, t, sec) => { const k = Math.floor((t + f._sd) / sec); return L[((k * 7919) ^ (f._sd * 31 | 0)) % L.length]; };
function animOf(f, pose, t, opt) {
  if (f._sd == null) f._sd = Math.random() * 97;
  if (f._p !== pose) { f._p = pose; f._pt = t; }
  if (f.step > 0) f._mv = t;
  if (pose === 'sit') {
    if (t - f._pt < 0.28) return 'sd'; // sitting down
    const act = f.act || '';
    if (f.carry === 'cup') { const k = (t + f._sd) % 7.5; return k < 1.4 ? 's4' : k < 4.5 ? 's1' : 'sit'; }
    if (f.carry === 'book' || f.carry === 'pad' || /компьют|Читаю/.test(act)) return 's3';
    if (f.carry) return 'sit';
    if (opt.company) return pick(SIT_TALK, f, t, 3.2);
    if (/телевиз|📺/i.test(act)) return pick(SIT_TV, f, t, 7);
    return pick(SIT_IDLE, f, t, 6);
  }
  if (f.carry || t - (f._mv ?? -9) < 2.5) return 'stand';
  return pick(STAND, f, t, 4.5);
}
function fig3d(g, f, look, x, y, pose, t, opt) {
  if (pose === 'sit') {
    const an = f._fr = animOf(f, pose, t, opt); // the hips just behind the seat's point, a seat 0.45 m high
    if (f.chair) { // the desk chair: the seat and its post under the sitter, the back over it when it shows
      g.fillStyle = '#25282e'; g.fillRect(Math.round(x - 6), Math.round(y), 12, 2); g.fillRect(Math.round(x - 1), Math.round(y - 9), 2, 9);
      g.fillStyle = f.seatCol || '#3a3f48'; g.fillRect(Math.round(x - 7), Math.round(y - 12), 14, 4);
    }
    if (!drawHomeAvatar(g, x, y - 1, look, f.dir, an, 0, UPM)) return false;
    if (f.chair && f.dir === 'up') { g.fillStyle = f.seatCol || '#3a3f48'; g.fillRect(Math.round(x - 5), Math.round(y - 17), 10, 7); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(Math.round(x - 5), Math.round(y - 17), 10, 1); }
    return true;
  }
  if (pose === 'lie' && f.side === -1) { // the head to the right: the same picture in a mirror (the bed's own picture unmirrored)
    g.save(); g.translate(2 * Math.round(x), 0); g.scale(-1, 1);
    const P = opt.bed && furnPic(opt.bed), ok = fig3d(g, Object.assign({}, f, { side: 1 }), look, x, y, pose, t, Object.assign({}, opt, { zzz: false, bedPic: P ? Object.assign({}, P, { flip: !P.flip, x: 2 * Math.round(x) - P.x - P.w }) : null }));
    g.restore();
    if (ok && opt.zzz) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.fillStyle = '#e9f0ff'; g.font = `bold ${7 + i * 2}px system-ui`; g.fillText('z', x + 30 + k * 10 + i * 3, y - 10 - k * 18 - i * 4); g.globalAlpha = 1; }
    return ok;
  }
  if (pose === 'lie') {
    // on the mattress: the hips a metre from the pillow, the blanket from the chest down
    const hx = f.side ? x - 17 : x, hy = f.side ? y - 4 : y - 20;
    if (!drawHomeAvatar(g, hx, hy, look, f.side ? 'left' : 'down', 'lie', 0, UPM)) return false;
    g.fillStyle = f.blanket || '#688bb3'; // to the foot of the bed
    // turned, the figure lies from hx - 16 (the head) to hx + 24 (the feet): the blanket from the chest to the bed's foot
    const foot = opt.bed ? (opt.bed[1] + sizeOf(opt.bed)[0]) * S - 4 : hx + 30;
    const B = f.side ? [hx - 2, hy - 11, Math.max(foot, hx + 26) - (hx - 2), 22] : [hx - 13, hy - 11, 26, y + 2 - (hy - 11)];
    const P = opt.bedPic !== undefined ? opt.bedPic : opt.bed && furnPic(opt.bed);
    if (P) { // the drawn bed's own blanket over the sleeper
      g.save(); g.beginPath(); g.rect(Math.round(B[0]), Math.round(B[1]), B[2], B[3]); g.clip();
      if (P.flip) { g.translate(P.x * 2 + P.w, 0); g.scale(-1, 1); }
      g.drawImage(P.pic, P.x, P.y); g.restore();
      g.fillStyle = 'rgba(255,255,255,.25)'; f.side ? g.fillRect(Math.round(B[0]), Math.round(B[1]), 1, B[3]) : g.fillRect(Math.round(B[0]), Math.round(B[1]), B[2], 1);
    } else {
      g.fillRect(Math.round(B[0]), Math.round(B[1]), B[2], B[3]);
      g.fillStyle = 'rgba(255,255,255,.35)'; f.side ? g.fillRect(Math.round(B[0]), Math.round(B[1]), 3, B[3]) : g.fillRect(Math.round(B[0]), Math.round(B[1]), B[2], 3);
    }
    const zx = f.side ? x - 30 : x + 6, zy = f.side ? y - 10 : y - 40;
    if (opt.zzz) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.fillStyle = '#e9f0ff'; g.font = `bold ${7 + i * 2}px system-ui`; g.fillText('z', zx + k * 10 + i * 3, zy - k * 18 - i * 4); g.globalAlpha = 1; }
    return true;
  }
  const walk = f.step > 0, an = f._fr = walk ? 'walk' : animOf(f, pose, t, opt);
  return drawHomeAvatar(g, x, y, look, f.dir, an, f.walked != null ? f.walked / 3 : t * 1.4, UPM);
}
function holding(g, what, x, y, t) {
  x = Math.round(x); y = Math.round(y);
  if (what === 'cup') { mug(g, x, y, t, 1); return; }
  if (what === 'plate') { g.fillStyle = '#f3f1ea'; g.fillRect(x - 4, y, 8, 2); g.fillStyle = '#e8a33c'; g.fillRect(x - 2, y - 1, 4, 2); return; }
  if (what === 'book') { g.fillStyle = '#9c3d3a'; g.fillRect(x - 3, y - 2, 6, 5); g.fillStyle = '#f3ead2'; g.fillRect(x - 2, y - 1, 4, 3); return; }
  if (what === 'pad') { g.fillStyle = '#2b2f36'; g.fillRect(x - 4, y - 1, 8, 4); g.fillStyle = '#e24a4a'; g.fillRect(x - 3, y, 1, 1); g.fillStyle = '#4ab0e2'; g.fillRect(x + 2, y, 1, 1); }
}
export function mug(g, x, y, t, fresh) {
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = '#392e38'; g.fillRect(x - 2, y - 3, 5, 5); g.fillStyle = '#f6f2e8'; g.fillRect(x - 1, y - 2, 3, 3); g.fillStyle = '#6b3d22'; g.fillRect(x - 1, y - 2, 3, 1);
  g.fillStyle = '#f6f2e8'; g.fillRect(x + 3, y - 2, 1, 2);
  if (fresh > 0) for (let i = 0; i < 2; i++) { const k = (t * 0.8 + i * 0.5) % 1; g.globalAlpha = fresh * 0.8 * (1 - k); g.fillStyle = '#fff7e3'; g.fillRect(x + Math.round(Math.sin(k * 6 + i) * 1.5), y - 5 - Math.round(k * 9), 1, 2); g.globalAlpha = 1; }
}

// the TV picture: channel k on the screen of tv item it (the screen rect follows interior.js furniture())
export function tvScreen(g, it, ch, t) {
  const [a, b] = sizeOf(it), w = a * S - 2, h = b * S - 2, z = Math.round(CATALOG.tv.height * S * 2 * 0.8);
  const sp = furnSpot(it, 'screen');
  const X = sp ? sp.x : it[1] * S + 3, Y = sp ? sp.y : it[2] * S + 1 + h - z + 2, W = sp ? sp.w : w - 4, H = sp ? sp.h : z - 5;
  g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
  const k = CHANNELS[ch % CHANNELS.length].k, R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(X + x), Math.round(Y + y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  if (k === 'ball') {
    R(0, 0, W, H, '#3f9a45'); for (let i = 0; i < W; i += 4) R(i, 0, 2, H, '#47a74d'); R(W / 2, 0, 1, H, '#e9f5e3');
    const bx = W / 2 + Math.sin(t * 1.3) * W * 0.4, by = H / 2 + Math.sin(t * 2.1) * H * 0.3;
    for (let i = 0; i < 4; i++) R(bx - 5 + i * 3 + Math.sin(t * 3 + i) * 2, by - 3 + (i % 2) * 5, 1, 2, i % 2 ? '#f4d000' : '#e23b3b');
    R(bx, by, 1, 1, '#ffffff'); R(1, 1, 7, 2, 'rgba(0,0,0,.5)'); R(2, 1, 1, 1, '#f4d000'); R(5, 1, 1, 1, '#ffffff');
  } else if (k === 'news') {
    R(0, 0, W, H, '#1d3f7a'); R(W / 2 - 3, 3, 6, 5, '#e7b48e'); R(W / 2 - 3, 2, 6, 2, '#4a2f23'); R(W / 2 - 4, 8, 8, H - 8, '#2b2f3a'); R(W / 2 - 1, 8, 2, 3, '#e0e4ea');
    R(0, H - 3, W, 3, '#c8222a'); for (let i = 0; i < 6; i++) R((i * 6 - t * 10) % (W + 6) + W - 6 - ((i * 6 - t * 10) % (W + 6) > 0 ? W + 6 : 0), H - 2, 3, 1, '#ffffff');
  } else if (k === 'toon') {
    const hue = (t * 40) % 360; g.fillStyle = `hsl(${hue},70%,62%)`; g.fillRect(X, Y, W, H);
    const bx = W / 2 + Math.sin(t * 2) * 5, by = H - 4 - Math.abs(Math.sin(t * 4)) * 6;
    R(bx - 3, by - 3, 6, 6, '#a0602a'); R(bx - 3, by - 4, 2, 2, '#a0602a'); R(bx + 1, by - 4, 2, 2, '#a0602a'); R(bx - 1, by - 1, 1, 1, '#000'); R(bx + 1, by - 1, 1, 1, '#000');
  } else if (k === 'meteo') {
    R(0, 0, W, H, '#5d93c9'); R(2, 3, 8, 7, '#7fb27a'); R(9, 5, 5, 6, '#7fb27a'); R(4, 5, 4, 1, '#3b6fa8');
    R(12, 1, 5, 4, '#ffffff'); R(13, 2, 3, 2, '#5d93c9'); if ((t | 0) % 2) R(14, 3, 1, 1, '#ffffff');
  } else {
    R(0, 0, W, H, '#5a3b34'); R(0, 0, W, 3, '#3b2723');
    const sp = (t / 2.5 | 0) % 2; R(3, 4, 5, 5, '#e2b391'); R(3, 3, 5, 2, sp ? '#2b1b16' : '#c9952e'); R(W - 8, 4, 5, 5, '#d9a88a'); R(W - 8, 3, 5, 2, '#5b3a22');
    R(sp ? 4 : W - 7, 8, 3, 1, '#8b2c2c'); R(2, 10, 7, H, '#6a5bb0'); R(W - 9, 10, 7, H, '#3f6d6a');
  }
  g.globalAlpha = 0.12 + 0.06 * Math.sin(t * 9); R(0, 0, W, H, '#ffffff'); g.globalAlpha = 1;
  g.restore();
}
// the computer screen while playing, and the pan on the stove
export function deskScreen(g, it, t) {
  const [a] = sizeOf(it), w = a * S - 2, z = Math.round(CATALOG.desk.height * S * 2 * 0.8), m = w >> 1;
  const sp = furnSpot(it, 'screen');
  const X = sp ? sp.x + 1 : it[1] * S + 1 + m - 4, Y = sp ? sp.y + 1 : it[2] * S + 1 - z - 4;
  g.fillStyle = `hsl(${(t * 60) % 360},60%,45%)`; g.fillRect(X, Y, sp ? sp.w - 2 : 9, sp ? sp.h - 2 : 6);
  g.fillStyle = '#ffe14a'; g.fillRect(X + 1 + Math.round((Math.sin(t * 3) + 1) * 3), Y + 3, 1, 1);
}
export function panOn(g, it, t) {
  const [a, b] = sizeOf(it), z = Math.round(CATALOG.stove.height * S * 2 * 0.8), sp = furnSpot(it, 'burner');
  const X = sp ? sp.x : it[1] * S + 1 + (a * S - 2) / 4, Y = sp ? sp.y : it[2] * S + 1 + (b * S - 2) / 4 - z;
  g.fillStyle = '#2d2a2a'; g.fillRect(Math.round(X - 4), Math.round(Y - 2), 8, 4); g.fillRect(Math.round(X + 4), Math.round(Y - 1), 5, 1);
  g.fillStyle = '#f6e7b0'; g.fillRect(Math.round(X - 2), Math.round(Y - 1), 4, 2); g.fillStyle = '#f2a33a'; g.fillRect(Math.round(X - 1), Math.round(Y - 1), 2, 1);
  for (let i = 0; i < 3; i++) { const k = (t * 0.9 + i / 3) % 1; g.globalAlpha = 0.6 * (1 - k); g.fillStyle = '#ffffff'; g.fillRect(Math.round(X - 3 + i * 3), Math.round(Y - 4 - k * 12), 1, 2); g.globalAlpha = 1; }
}
export { centre, dirTo, toAv };
