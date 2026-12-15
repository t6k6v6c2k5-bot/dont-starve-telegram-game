// kr/sound.js - procedural winter-city ambience (WebAudio, no audio files, no deps). Muted by default.
//
// WIRING (public/app.js):
//  1. import { initSound, updateSound, setMuted, isMuted } from './kr/sound.js';
//  2. call initSound() once at startup (e.g. right after `const life = new Life()`). It only installs
//     one-shot pointerdown/touchstart/keydown listeners; the AudioContext is created on the first gesture
//     (or by setMuted(false), which must itself run inside a click handler).
//  3. mute toggle (muted by default; the choice is remembered in localStorage 'kr.sound'):
//       const sb = document.createElement('button'); sb.id = 'snd'; sb.textContent = isMuted() ? '🔇' : '🔊';
//       sb.style.cssText = 'position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:20;' +
//         'width:38px;height:38px;border-radius:19px;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:18px';
//       sb.onclick = e => { e.stopPropagation(); setMuted(!isMuted()); sb.textContent = isMuted() ? '🔇' : '🔊'; };
//       document.body.appendChild(sb);
//  4. in the per-frame step, right after `const night = ...` and the life/dogs/flocks steps (~line 615), add:
//       { const R2 = 60 * 60, nr = (x, y) => (x - cam.x) ** 2 + (y - cam.y) ** 2 < R2; let nc = 0, np = 0, tr = false, dg = false, bd = false;
//         for (const c of life.cars) if (nr(c.x, c.y)) { nc++; if (c.type === 'trolley') tr = true; }
//         for (const t of life.trams) if (nr(t.x, t.y)) tr = true;
//         for (const w of life.walkers) if (nr(w.x, w.y)) { np++; if (w.kind === 'dog') dg = true; }
//         for (const d of life.dogs || []) if (nr(d.x, d.y)) dg = true;
//         for (const f of life.flocks || []) if (nr(f.cx, f.cy)) bd = true;
//         updateSound({ z: cam.z, night, wind: snowfall.wind, snow: SNOW_AMOUNT_0_1, nearCars: nc, nearTram: tr,
//           nearPeople: np, kidsNear: KIDS_PLACE_IN_VIEW && cam.z >= 3, dogsNear: dg, birdsNear: bd, industryNear: mood.ti }); }
//     (snow: whatever 0..1 snowfall intensity is used for drawing, or 0.5; kidsNear: true when a winterKidsItems()
//      place / ball / sled walker is within ~60 m; mood.ti is the existing industrial-area fraction near the camera.)
//     updateSound is cheap: it throttles itself to ~12 Hz and does nothing while muted or before the first gesture.
//  Optional: triggerSound('bell'|'horn'|'crow'|'dog'|'kids'|'flap'|'step'|'clank') for game events (e.g. tapping a tram).

let muteTimer;
let ctx = null, muted = true, master = null, tone = null, evBus = null, L = null, installed = false;
let white = null, brown = null, lastT = 0, active = 0;
const S = { z: 3, night: 0, wind: 0.3, snow: 0.3, nearCars: 0, nearTram: false, nearPeople: 0, kidsNear: false, dogsNear: false, birdsNear: false, industryNear: 0 };
const ev = { crow: 4, flap: 8, kids: 6, dog: 10, step: 0, bell: 9, horn: 30, clank: 3 };
let gust = 0.5, gustT = 0.5, gustNext = 0, swishBump = 0, tramF = 380, tramDir = 1;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
try { muted = localStorage.getItem('kr.sound') !== 'on'; } catch (e) { /* storage unavailable: stay muted */ }

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
  build();
  if (muted) ctx.suspend().catch(() => {}); else set(master.gain, 0.55, 0.6);
  const tg = window.Telegram && window.Telegram.WebApp;
  const vis = () => {
    if (!ctx) return;
    if (document.hidden || (tg && tg.isActive === false)) ctx.suspend().catch(() => {}); else if (!muted) ctx.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', vis);
  if (tg && tg.onEvent) { tg.onEvent('activated', vis); tg.onEvent('deactivated', vis); } // a minimised Mini App stays silent
  return ctx;
}

function noiseBuf(sec, brownian) {
  const n = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (brownian) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  // crossfade the loop seam
  const f = Math.min(2048, n >> 3);
  for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
  return b;
}
const gainNode = (v = 0, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
function filt(type, f, q = 0.7, to) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
function loop(buf, to) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(0, Math.random() * buf.duration); return s; }
function osc(type, f, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; }

function build() {
  white = noiseBuf(2, false); brown = noiseBuf(4, true);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.01; comp.release.value = 0.3;
  comp.connect(ctx.destination);
  master = gainNode(0, comp);
  tone = filt('lowpass', 14000, 0.5, master); // snow muffles the whole city a little
  evBus = gainNode(1, tone);
  // cheap "echo off the panel blocks" for one-shot events
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.21;
  const fb = gainNode(0.28), dlf = filt('lowpass', 1800, 0.5);
  evBus.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl); dlf.connect(gainNode(0.5, tone));
  L = {};
  // wind: white noise through a moving bandpass + a low brown rumble
  L.wind = gainNode(0, tone); L.windF = filt('bandpass', 500, 0.8, L.wind); loop(white, L.windF);
  L.windLo = gainNode(0, tone); loop(brown, filt('lowpass', 260, 0.6, L.windLo));
  // distant city hum
  L.hum = gainNode(0, tone); const hf = filt('lowpass', 160, 0.8, L.hum); loop(brown, hf); osc('sine', 50, gainNode(0.08, hf));
  // tyres on slush + engines
  L.swish = gainNode(0, tone); L.swishF = filt('bandpass', 1100, 0.45, L.swish); loop(white, L.swishF);
  L.eng = gainNode(0, tone); const ef = filt('lowpass', 170, 1.2, L.eng); osc('sawtooth', 47, ef); osc('sawtooth', 71, gainNode(0.6, ef));
  // tram / trolleybus traction whine
  L.tram = gainNode(0, tone); const tf = filt('bandpass', 900, 2, L.tram);
  L.tramO = osc('triangle', tramF, tf); L.tramO2 = osc('sine', tramF * 2.01, gainNode(0.4, tf));
  // industrial rumble (plant / quarry)
  L.ind = gainNode(0, tone); const inf = filt('lowpass', 95, 1, L.ind); loop(brown, inf); osc('square', 33, gainNode(0.05, inf));
}

function set(p, v, tc = 0.35) { p.setTargetAtTime(v, ctx.currentTime, tc); }

export function initSound() {
  if (installed) return; installed = true;
  const go = () => { if (!muted && ensure()) ctx.resume().catch(() => {}); off(); };
  const evs = ['pointerdown', 'touchstart', 'keydown'];
  const off = () => evs.forEach(e => window.removeEventListener(e, go, true));
  evs.forEach(e => window.addEventListener(e, go, { capture: true, passive: true }));
}
export function isMuted() { return muted; }
export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem('kr.sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
  if (!muted) ensure();
  if (!ctx) return;
  clearTimeout(muteTimer);
  if (muted) { set(master.gain, 0, 0.08); const c = ctx; muteTimer = setTimeout(() => { if (muted && c.state === 'running') c.suspend().catch(() => {}); }, 400); }
  else { ctx.resume().catch(() => {}); master.gain.cancelScheduledValues(ctx.currentTime); set(master.gain, 0.55, 0.6); }
}

export function updateSound(st) {
  if (!ctx || muted || ctx.state !== 'running' || !st) return;
  const now = ctx.currentTime;
  if (now - lastT < 0.08) return;
  const dt = Math.min(0.5, now - lastT); lastT = now;
  Object.assign(S, st);
  const zf = clamp(Math.log(Math.max(0.5, S.z) / 0.5) / Math.log(80)), far = 1 - zf; // 0 far .. 1 close
  const night = clamp(S.night), wind = clamp(S.wind), snow = clamp(S.snow), day = 1 - 0.55 * night;
  // gusts: slow random walk towards a new target every few seconds
  if (now > gustNext) { gustT = Math.random() ** 1.5 * (0.5 + wind); gustNext = now + rnd(1.5, 5); }
  gust += (gustT - gust) * Math.min(1, dt * 0.9);
  const wv = (0.25 + 0.75 * wind) * (0.35 + 0.65 * far);
  set(L.wind.gain, 0.09 * wv * (0.45 + 0.7 * gust), 0.25);
  set(L.windF.frequency, 280 + 750 * gust + 200 * far, 0.3);
  set(L.windLo.gain, 0.12 * wv * (0.5 + 0.5 * gust), 0.3);
  set(tone.frequency, 15000 - 8000 * snow * (0.5 + 0.5 * zf), 1);
  set(L.hum.gain, 0.10 * (0.35 + 0.65 * far) * day * (1 - 0.6 * clamp(S.industryNear)), 0.8);
  // traffic: random pass-by bumps on top of a bed scaled by nearby cars, louder close up
  const cars = clamp(S.nearCars / 6), closeK = 0.25 + 0.75 * zf;
  if (S.nearCars > 0 && Math.random() < dt * (0.15 + S.nearCars * 0.12)) swishBump = rnd(0.6, 1);
  swishBump = Math.max(0, swishBump - dt * 0.7);
  set(L.swish.gain, 0.085 * cars * closeK * (0.3 + 0.7 * swishBump), 0.18);
  set(L.swishF.frequency, 700 + 900 * swishBump + 400 * snow, 0.2);
  set(L.eng.gain, 0.07 * cars * closeK * (0.6 + 0.4 * swishBump), 0.4);
  // tram whine: glides up (accelerate) and down (brake)
  tramF += tramDir * dt * 60; if (tramF > 720) tramDir = -1; else if (tramF < 300) { tramDir = 1; tramF = 300; }
  set(L.tramO.frequency, tramF, 0.2); set(L.tramO2.frequency, tramF * 2.01, 0.2);
  set(L.tram.gain, S.nearTram ? 0.028 * (0.35 + 0.65 * zf) * (0.6 + 0.4 * (tramF - 300) / 420) : 0, 0.6);
  set(L.ind.gain, 0.16 * clamp(S.industryNear) * (0.7 + 0.3 * far), 1);
  // occasional one-shot events
  const due = k => now >= ev[k];
  const next = (k, a, b) => { ev[k] = now + rnd(a, b); };
  if (due('crow')) { next('crow', S.birdsNear ? 5 : 16, S.birdsNear ? 16 : 45); if (night < 0.7) fire('crow', (S.birdsNear ? 0.06 : 0.03) * (0.5 + 0.5 * zf)); }
  if (due('flap')) { next('flap', 9, 26); if (S.birdsNear && zf > 0.35 && night < 0.8) fire('flap', 0.05 * zf); }
  if (due('kids')) { next('kids', 6, 18); if (S.kidsNear && night < 0.6) fire('kids', 0.022 * (0.5 + 0.5 * zf)); }
  if (due('dog')) { next('dog', S.dogsNear ? 7 : 25, S.dogsNear ? 20 : 70); fire('dog', S.dogsNear ? 0.05 * (0.5 + 0.5 * zf) : 0.018 * (0.4 + night)); }
  if (due('bell')) { next('bell', 10, 30); if (S.nearTram) fire('bell', 0.035 * (0.4 + 0.6 * zf)); }
  if (due('horn')) { next('horn', night > 0.4 ? 35 : 90, night > 0.4 ? 90 : 220); fire('horn', 0.022 * (0.6 + 0.4 * far)); }
  if (due('clank')) { next('clank', 2.5, 9); if (S.industryNear > 0.25) fire('clank', 0.05 * S.industryNear); }
  if (due('step')) {
    const ppl = S.nearPeople, k = clamp((Math.log2(Math.max(0.5, S.z)) - 2.6) / 2.4); // audible from z~6, full from z~32
    ev.step = now + (ppl > 1 ? rnd(0.16, 0.38) : rnd(0.33, 0.48));
    if (ppl > 0 && k > 0) fire('step', 0.045 * k * clamp(0.4 + ppl / 6) * (0.7 + 0.3 * snow));
  }
}

export function triggerSound(name, g = 0.05) { if (ctx && !muted && ctx.state === 'running') fire(name, g); }

// ---------------------------------------------------------------- one-shots (short-lived nodes, capped)
function fire(kind, g) {
  if (g < 0.002 || active >= 8 || !Object.hasOwn(SYN, kind)) return;
  const t = ctx.currentTime + 0.03, out = gainNode(g, evBus);
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = rnd(-0.7, 0.7); p.connect(out); }
  const dur = SYN[kind](t, p || out);
  active++;
  setTimeout(() => { active--; out.disconnect(); if (p) p.disconnect(); }, (dur + 0.4) * 1000);
}
function env(t, a, peak, d, to) { const g = gainNode(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d); return g; }
function noiseAt(t, dur, to) { const s = ctx.createBufferSource(); s.buffer = white; s.connect(to); s.start(t, Math.random() * Math.max(0, white.duration - dur)); s.stop(t + dur); return s; }
function oscAt(type, f, t, dur, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(t + dur); return o; }

const SYN = {
  crow(t, to) { // raspy descending "kraa" x2-3
    const n = 2 + (Math.random() * 2 | 0), f0 = rnd(480, 620); let tt = t;
    for (let i = 0; i < n; i++) {
      const g = env(tt, 0.03, 1, 0.09, filt('bandpass', rnd(1100, 1500), 3, to));
      const o = oscAt('sawtooth', f0, tt, 0.45, g); o.frequency.exponentialRampToValueAtTime(f0 * 0.72, tt + 0.3);
      oscAt('square', rnd(70, 95), tt, 0.45, gainNode(0.45, g.gain));
      tt += rnd(0.38, 0.55);
    }
    return tt - t + 0.5;
  },
  flap(t, to) { // a pigeon taking off: ~10 wing beats fading out
    const g = gainNode(0, filt('bandpass', rnd(700, 1200), 0.9, to)); noiseAt(t, 1.4, g);
    for (let i = 0; i < 11; i++) { const tt = t + i * 0.1 + i * i * 0.002, a = 1 - i / 12; g.gain.setValueAtTime(0.05 * a, tt); g.gain.linearRampToValueAtTime(a, tt + 0.02); g.gain.linearRampToValueAtTime(0.05 * a, tt + 0.07); }
    g.gain.setValueAtTime(0, t + 1.35);
    return 1.5;
  },
  kids(t, to) { // far-off "hey!"/"aaa"/laughter: sawtooth voice through two vowel formants, softened by distance
    const lp = filt('lowpass', 2200, 0.5, to), f0 = rnd(380, 520), vow = [[800, 1300], [700, 1100], [500, 1900]][Math.random() * 3 | 0];
    const laugh = Math.random() < 0.35, n = laugh ? 4 : 1 + (Math.random() * 2 | 0); let tt = t;
    for (let i = 0; i < n; i++) {
      const d = laugh ? 0.09 : rnd(0.25, 0.5), g = env(tt, laugh ? 0.015 : 0.05, 1, d * 0.5, null);
      g.connect(filt('bandpass', vow[0], 6, lp)); g.connect(gainNode(0.6, filt('bandpass', vow[1], 8, lp)));
      const o = oscAt('sawtooth', f0, tt, d * 2.5, g);
      o.frequency.linearRampToValueAtTime(f0 * (laugh ? 1.05 : 1.2), tt + d * 0.4); o.frequency.linearRampToValueAtTime(f0 * 0.85, tt + d * 1.6);
      tt += laugh ? 0.16 : d + rnd(0.15, 0.4);
    }
    return tt - t + 1;
  },
  dog(t, to) { // "woof" x1-3
    const n = 1 + (Math.random() * 3 | 0), f0 = rnd(240, 380), bp = filt('bandpass', rnd(700, 1000), 1.3, filt('lowpass', 2500, 0.5, to)); let tt = t;
    for (let i = 0; i < n; i++) {
      const g = env(tt, 0.012, 1, 0.055, bp), o = oscAt('sawtooth', f0 * 0.8, tt, 0.35, g);
      o.frequency.linearRampToValueAtTime(f0 * 1.1, tt + 0.03); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, tt + 0.16);
      noiseAt(tt, 0.08, gainNode(0.25, g));
      tt += rnd(0.25, 0.4);
    }
    return tt - t + 0.4;
  },
  step(t, to) { // crunch on packed snow: two grainy noise bursts
    const bp = filt('bandpass', rnd(1800, 3200), 0.8, to);
    noiseAt(t, 0.12, env(t, 0.004, 1, 0.025, bp)); noiseAt(t + 0.025, 0.12, env(t + 0.025, 0.003, 0.6, 0.03, bp));
    return 0.2;
  },
  bell(t, to) { // tram "ding-ding"
    for (let i = 0; i < 2; i++) {
      const tt = t + i * 0.24, g = env(tt, 0.003, 1, 0.22, to);
      oscAt('sine', 1180, tt, 1.3, g); oscAt('sine', 3190, tt, 1.3, gainNode(0.3, g));
    }
    return 1.6;
  },
  horn(t, to) { // distant diesel horn: minor-ish chord, one long + maybe one short blast
    const lp = filt('lowpass', 700, 0.7, to), two = Math.random() < 0.5; let tt = t;
    for (let i = 0; i < (two ? 2 : 1); i++) {
      const len = i ? 0.7 : rnd(1.4, 2.2), g = gainNode(0, lp);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.5, tt + 0.25); g.gain.setValueAtTime(0.5, tt + len); g.gain.setTargetAtTime(0, tt + len, 0.25);
      for (const f of [277, 330, 415]) oscAt('sawtooth', f * rnd(0.995, 1.005), tt, len + 1.5, g);
      tt += len + 0.5;
    }
    return tt - t + 1.5;
  },
  honk(t, to) { // a car horn: two short beeps of a two-tone horn
    const lp = filt('lowpass', 1600, 0.8, to);
    for (let i = 0; i < 2; i++) { const tt = t + i * 0.22, g = gainNode(0, lp); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.5, tt + 0.015); g.gain.setValueAtTime(0.5, tt + 0.13); g.gain.linearRampToValueAtTime(0, tt + 0.16); for (const f of [415, 523]) oscAt('square', f, tt, 0.2, g); }
    return 0.7;
  },
  clank(t, to) { // far metal clank + thud from the plant / quarry
    noiseAt(t, 0.6, env(t, 0.002, 1, 0.12, filt('bandpass', rnd(250, 700), 14, to)));
    oscAt('sine', rnd(45, 70), t, 0.6, env(t, 0.005, 0.8, 0.1, to));
    return 0.8;
  },
};
