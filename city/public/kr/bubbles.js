// Speech bubbles from every source (the passers-by you tap, players' greetings, chat lines, hangout chatter) are
// collected during the frame and laid out together in screen space at its very end: each one sits above its
// speaker, bubbles that would cover each other are moved up or aside (a thin leader then runs back to the speaker),
// all stay inside the screen, clear of the top bar and of the name labels drawn this frame.
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const Q = [];          // this frame's bubbles
const RES = [];        // rects bubbles keep off this frame (name labels), css px
const LAST = new Map(); // key -> the offset it had last frame (a bubble that found a place keeps it)
let topBar = null, topT = -Infinity, hud = [];

// queue a bubble whose tail points at the world point (x, y); ctx carries the world transform.
// o: { style: 'emoji' | 'text' | 'say', alpha, t (age, s), wiggle, prio (higher is placed first), key }
export function queueBubble(ctx, x, y, text, o = {}) {
  if (!(o.alpha > 0)) return;
  const m = ctx.getTransform();
  Q.push({ dx: m.a * x + m.c * y + m.e, dy: m.b * x + m.d * y + m.f, text: String(text), style: o.style || 'text', alpha: Math.min(1, o.alpha), t: o.t ?? 1, wiggle: !!o.wiggle, prio: o.prio || 0, key: o.key ?? null });
}
// keep bubbles off this rect (css px), e.g. a name label
export function reserveRect(x, y, w, h) { RES.push([x, y, w, h]); }

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
function wrap(ctx, text, maxW, maxLines) {
  const out = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (ctx.measureText(next).width <= maxW) { cur = next; continue; }
    if (cur) out.push(cur);
    cur = '';
    if (out.length === maxLines) break;
    for (const part of segmenter ? segmenter.segment(word) : word) {
      const ch = part.segment || part;
      if (cur && ctx.measureText(cur + ch).width > maxW) {
        out.push(cur); cur = '';
        if (out.length === maxLines) break;
      }
      cur += ch;
    }
    if (out.length === maxLines) break;
  }
  if (out.length === maxLines) {
    let last = out.pop();
    while (last && ctx.measureText(last + '…').width > maxW) {
      last = segmenter ? last.slice(0, segmenter.segment(last).containing(last.length - 1).index) : [...last].slice(0, -1).join('');
    }
    out.push(last + '…');
  } else if (cur) out.push(cur);
  return out;
}
const FONT = { emoji: `15px ${EMOJI_FONT}`, text: `600 12px Inter, system-ui, sans-serif, ${EMOJI_FONT}`, say: `600 12px system-ui, -apple-system, sans-serif, ${EMOJI_FONT}` };
const sizes = new Map();
function measure(ctx, b) {
  const cached = sizes.get(b.text);
  if (cached && cached.style === b.style) { Object.assign(b, cached); return; }
  measureText(ctx, b);
  if (sizes.size >= 128) sizes.clear();
  const { style, lines, w, h, r, lh } = b;
  sizes.set(b.text, { style, lines, w, h, r, lh });
}
function measureText(ctx, b) {
  ctx.font = FONT[b.style];
  if (b.style === 'emoji') { b.lines = [b.text]; b.w = Math.max(28, ctx.measureText(b.text).width + 14); b.h = 26; b.r = 13; return; }
  if (b.style === 'say') { b.lines = wrap(ctx, b.text, 170, 2); b.lh = 15; b.w = Math.max(30, ...b.lines.map(l => ctx.measureText(l).width)) + 14; b.h = b.lines.length * b.lh + 7; b.r = 9; return; }
  b.lines = wrap(ctx, b.text, 150, 2); b.lh = 15; b.w = Math.max(30, ...b.lines.map(l => ctx.measureText(l).width)) + 16; b.h = b.lines.length * b.lh + 10; b.r = 11;
}
const hit = (a, x, y, w, h, pad = 3) => x < a[0] + a[2] + pad && x + w + pad > a[0] && y < a[1] + a[3] + pad && y + h + pad > a[1];

// lay out and draw everything queued this frame; ctx is reset to css px here. W, H in css px.
const HUD = ['top', 'zoom', 'mebtn', 'news', 'chatbtn'];
export function flushBubbles(ctx, dpr, W, H) {
  if (!Q.length) { RES.length = 0; return; }
  const now = performance.now();
  if (now - topT > 500) { // the panels over the map: the bar at the top, the buttons and the news line at the bottom
    topT = now; hud = [];
    for (const id of HUD) { const el = document.getElementById(id); if (!el || el.hidden || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue; const r = el.getBoundingClientRect(); if (r.width && r.height) hud.push([r.left, r.top, r.width, r.height]); }
    const tb = document.getElementById('top'); topBar = tb ? tb.getBoundingClientRect() : null;
  }
  const top = (topBar ? topBar.bottom : 0) + 6, bot = H - 6;
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const b of Q) { b.ax = b.dx / dpr; b.ay = b.dy / dpr; }
  // the speakers far off screen say nothing
  const list = Q.filter(b => b.ax > -40 && b.ax < W + 40 && b.ay > top - 10 && b.ay < H + 60);
  // the more important first, then the older (a bubble already up keeps its place; the newer one moves)
  list.sort((a, b) => b.prio - a.prio || b.t - a.t);
  const placed = [], seen = new Set(), obst = [...RES, ...hud];
  const free = (x, y, w, h) => !placed.some(p => hit(p, x, y, w, h)) && !obst.some(p => hit(p, x, y, w, h, 1));
  for (const b of list) {
    if (b.key != null) { if (seen.has(b.key)) continue; seen.add(b.key); }
    measure(ctx, b);
    const gap = 7, bx0 = b.ax - b.w / 2, by0 = b.ay - gap - b.h;
    const cl = (x, y) => [Math.max(4, Math.min(W - 4 - b.w, x)), Math.max(top, Math.min(bot - b.h, y))];
    let pick = null;
    const prev = b.key != null && LAST.get(b.key);
    if (prev) { const [x, y] = cl(bx0 + prev[0], by0 + prev[1]); if (free(x, y, b.w, b.h) && Math.abs(prev[0]) < b.w + 120 && prev[1] > -160) pick = [x, y]; } // where it was last frame, if still free
    if (!pick) {
      // candidate spots: over the speaker, or beside / above / below anything in the way; the cheapest free one wins
      const xs = [bx0], ys = [by0];
      for (const p of placed.concat(obst)) { xs.push(p[0] - b.w - 4, p[0] + p[2] + 4); ys.push(p[1] - b.h - 4, p[1] + p[3] + 4); }
      let bc = Infinity;
      for (const x0 of xs) for (const y0 of ys) {
        const [x, y] = cl(x0, y0), dx = Math.abs(x - bx0), up = by0 - y, c = dx * 1.2 + Math.abs(up) + (up < 0 ? -up * 3 + 40 : 0); // below the head covers the speaker: only if nothing else
        if (c >= bc || dx > 170 || up > 220 || !free(x, y, b.w, b.h)) continue;
        bc = c; pick = [x, y];
      }
    }
    if (!pick) { if (b.prio < 2) continue; pick = cl(bx0, by0); } // nowhere free: the minor ones wait, the one you tapped still talks
    if (b.key != null) LAST.set(b.key, [pick[0] - bx0, pick[1] - by0]);
    b.x = pick[0]; b.y = pick[1];
    placed.push([b.x, b.y, b.w, b.h]);
  }
  // drawn in reverse so the most important ends up on top where leaders cross
  for (let i = list.length - 1; i >= 0; i--) if (list[i].x !== undefined) drawOne(ctx, list[i]);
  if (LAST.size > 200) LAST.clear();
  ctx.restore();
  Q.length = 0; RES.length = 0;
}

function body(ctx, b) {
  const { x, y, w, h, r } = b;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}
function drawOne(ctx, b) {
  const pop = Math.min(1, b.t / 0.18), s = b.style === 'emoji' ? 0.6 + 0.4 * pop : 0.75 + 0.25 * pop;
  const cx = b.x + b.w / 2, by = b.y + b.h;
  // the tail: straight down when the bubble is over its speaker, otherwise a thin leader back to the speaker
  const tx = Math.max(b.x + b.r, Math.min(b.x + b.w - b.r, b.ax)), direct = Math.abs(tx - b.ax) < 2 && b.ay - by < 16 && b.ay > by;
  ctx.save();
  ctx.globalAlpha = b.alpha;
  ctx.translate(tx, by); ctx.scale(s, s); ctx.translate(-tx, -by);
  const fill = b.style === 'say' ? '#fffdf6' : 'rgba(255,255,255,.97)';
  if (!direct) { // the leader: a hairline with a dot on the speaker
    let lx = tx, ly = by;
    if (b.ay < b.y) ly = b.y; else if (b.ay <= by) { lx = b.ax < b.x ? b.x : b.x + b.w; ly = Math.max(b.y + 4, Math.min(by - 4, b.ay)); }
    ctx.strokeStyle = 'rgba(22,26,48,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(b.ax, b.ay - 2); ctx.stroke();
    ctx.fillStyle = 'rgba(22,26,48,.55)'; ctx.beginPath(); ctx.arc(b.ax, b.ay - 2, 1.8, 0, 7); ctx.fill();
  }
  if (b.style === 'say') { ctx.fillStyle = 'rgba(20,28,40,.25)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x + 1.5, b.y + 2, b.w, b.h, b.r) : ctx.rect(b.x + 1.5, b.y + 2, b.w, b.h); ctx.fill(); }
  ctx.fillStyle = fill; ctx.strokeStyle = b.style === 'say' ? 'rgba(22,26,48,0)' : 'rgba(22,26,48,.2)'; ctx.lineWidth = 1;
  body(ctx, b);
  // a short tail toward the speaker in every case (down to it when right above)
  const tl = direct ? Math.max(4, Math.min(7, b.ay - by)) : 5;
  ctx.moveTo(tx - 5, by - 0.5); ctx.lineTo(direct ? b.ax : tx + (b.ax > tx ? 3 : b.ax < tx ? -3 : 0), by + tl); ctx.lineTo(tx + 5, by - 0.5);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = fill; ctx.fillRect(tx - 4.5, by - 2, 9, 2.5); // hide the seam between the tail and the body
  ctx.font = FONT[b.style]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = b.style === 'say' ? '#1d2533' : '#161a30';
  if (b.style === 'emoji') {
    if (b.wiggle) { ctx.translate(cx, b.y + b.h / 2); ctx.rotate(Math.sin(b.t * 14) * 0.25); ctx.fillText(b.text, 0, 1); }
    else ctx.fillText(b.text, cx, b.y + b.h / 2 + 1);
  } else {
    const pad = (b.h - b.lines.length * b.lh) / 2;
    b.lines.forEach((l, i) => ctx.fillText(l, cx, b.y + pad + b.lh / 2 + i * b.lh + 0.5));
  }
  ctx.restore();
}
