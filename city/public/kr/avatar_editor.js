// The character editor: a full-screen sheet with the 3D-rendered figure on a turntable (drag to turn it; it waves when
// something changes), category tabs, thumbnails of every option and colour swatches.
// The figure is composed from parts pre-rendered from a textured 3D human (kr/avatar3d.js); each part loads when a look
// first needs it.
import { LOOK_OPTS, cleanLook } from './avatar.js';
import { loadAvatarCam, avMeta, avOfLook, cleanAv, portraitCell, portraitSize, avReady, onAvatarParts } from './avatar3d.js';

const CSS = `
#ave { position: fixed; inset: 0; z-index: 30; display: flex; flex-direction: column; background: linear-gradient(#dde7f1, #eef2f6 46%, #f6f7f9); color: var(--ink, #161a30);
  overflow-y: auto; padding: var(--top, 10px) 0 var(--bot, 10px); animation: ave-in .24s cubic-bezier(.2,.8,.2,1); font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
@keyframes ave-in { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
#ave .ave-head { display: flex; align-items: center; gap: 10px; padding: 4px 14px 0 18px; }
#ave h2 { flex: 1; margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -.3px; }
#ave .ave-x { width: 32px; height: 32px; padding: 0; border-radius: 50%; background: rgba(22,26,48,.07); color: var(--ink2, #5b6178); font-size: 13px; }
#ave .ave-stage { position: relative; flex: 1 1 auto; min-height: 64px; touch-action: none; cursor: grab; }
#ave .ave-stage:active { cursor: grabbing; }
#ave .ave-stage canvas { position: absolute; left: 0; top: 0; cursor: inherit; }
#ave .ave-turn { position: absolute; bottom: 8px; width: 36px; height: 36px; padding: 0; border-radius: 50%; background: rgba(255,255,255,.75); color: var(--ink, #161a30); font-size: 12px; box-shadow: 0 2px 8px rgba(16,20,40,.12); }
#ave .ave-turn.l { left: 14px; } #ave .ave-turn.r { right: 14px; }
#ave .ave-load { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 13px; color: var(--ink2, #5b6178); }
#ave .ave-panel { flex: 0 0 auto; background: rgba(255,255,255,.9); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border-radius: 22px 22px 0 0;
  box-shadow: 0 -6px 24px rgba(16,20,40,.08); padding: 10px 0 0; display: flex; flex-direction: column; max-height: 50%; min-height: 0; }
#ave .ave-tabs { flex-shrink: 0; display: flex; gap: 4px; padding: 0 12px 8px; overflow-x: auto; scrollbar-width: none; }
#ave .ave-tabs::-webkit-scrollbar, #ave .ave-items::-webkit-scrollbar { display: none; }
#ave .ave-tabs button { flex: 0 0 auto; height: 32px; padding: 0 13px; border-radius: 999px; background: transparent; color: var(--ink2, #5b6178); font-size: 13.5px; font-weight: 650; }
#ave .ave-tabs button.on { background: var(--ink, #161a30); color: #fff; }
#ave .ave-body { overflow-y: auto; padding: 0 0 6px; }
#ave .ave-sec { padding: 4px 0 6px; }
#ave .ave-lbl { font-size: 12px; font-weight: 700; color: var(--ink2, #5b6178); text-transform: uppercase; letter-spacing: .5px; padding: 0 18px 5px; }
#ave .ave-items { display: flex; gap: 7px; overflow-x: auto; padding: 2px 16px 4px; scrollbar-width: none; }
#ave .ave-it { flex: 0 0 auto; width: 66px; height: auto; padding: 4px 3px 5px; flex-direction: column; gap: 3px; border-radius: 14px; background: rgba(22,26,48,.045); color: var(--ink, #161a30); font-size: 11px; font-weight: 600; }
#ave .ave-it canvas { touch-action: auto; width: 56px; height: 56px; border-radius: 10px; background: linear-gradient(#e6edf4, #f4f6f9); }
#ave .ave-it.on { background: rgba(255,196,70,.22); box-shadow: inset 0 0 0 2px var(--acc, #ffc446); }
#ave .ave-sw { display: flex; gap: 9px; overflow-x: auto; padding: 3px 18px 6px; scrollbar-width: none; }
#ave .ave-c { flex: 0 0 auto; width: 30px; height: 30px; padding: 0; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
#ave .ave-c.on { box-shadow: 0 0 0 2.5px #fff, 0 0 0 4.5px var(--ink, #161a30); }
#ave .ave-act { flex-shrink: 0; display: flex; gap: 8px; padding: 8px 14px 2px; }
#ave .ave-act button { flex: 1; height: 44px; border-radius: 14px; font-size: 15px; }
#ave .ave-act .ave-rand { background: rgba(22,26,48,.07); color: var(--ink, #161a30); flex: 0 0 auto; padding: 0 18px; }
#ave .ave-cr { flex-shrink: 0; display: block; text-align: center; font-size: 10.5px; color: var(--ink2, #5b6178); opacity: .7; padding: 4px 0 0; text-decoration: none; }
#ave .ave-msg { flex-shrink: 0; font-size: 12px; color: var(--warn, #d9534f); text-align: center; min-height: 0; padding: 0 14px; }
`;

const TABS = [
  ['Тело', [['Тело', 'body'], ['Кожа', null, 'sk']]],
  ['Волосы', [['Причёска', 'hair'], ['Цвет волос', null, 'hc']]],
  ['Верх', [['Одежда', 'top'], ['Цвет', null, 'tc']]],
  ['Низ', [['Низ', 'bottom'], ['Цвет', null, 'bc']]],
  ['Обувь', [['Обувь', 'shoes'], ['Цвет', null, 'sc']]],
  ['Аксессуары', [['Шапка', 'hat'], ['Цвет шапки', null, 'htc'], ['Шарф', 'scarf'], ['Цвет шарфа', null, 'sfc']]],
];
// thumbnails: the band of the figure (metres above the ground) and the turn that shows the option best
const THUMB = { body: [0.0, 1.8, 1], hair: [1.28, 1.78, 1], hat: [1.28, 1.84, 1], top: [0.55, 1.55, 1],
  bottom: [0.0, 1.0, 1], shoes: [-0.02, 0.3, 1], scarf: [1.05, 1.6, 0] };

let el = null, st = null;

function build() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  el = document.createElement('div'); el.id = 'ave'; el.hidden = true;
  el.innerHTML = `<div class="ave-head"><h2>Внешность</h2><button class="ave-x" aria-label="Закрыть">✕</button></div>
    <div class="ave-stage"><canvas></canvas><div class="ave-load">Загружаю…</div>
      <button class="ave-turn l" aria-label="Повернуть">◀</button><button class="ave-turn r" aria-label="Повернуть">▶</button></div>
    <div class="ave-panel"><div class="ave-tabs"></div><div class="ave-body"></div>
      <div class="ave-msg"></div>
      <div class="ave-act"><button class="ave-rand">🎲 Случайно</button><button class="ave-done">Готово</button></div>
      <a class="ave-cr" href="assets/avatar/CREDITS.txt" target="_blank" rel="noopener">3D-модели: MakeHuman и авторы одежды (CC0 / CC-BY)</a></div>`;
  document.body.appendChild(el);
  const q = s => el.querySelector(s);
  q('.ave-x').onclick = close;
  window.addEventListener('keydown', e => {
    if (st && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  }, true);
  q('.ave-rand').onclick = () => { if (!st?.av || st.saving) return; st.av = randomAv(); changed(); renderBody(); };
  q('.ave-done').onclick = done;
  q('.ave-turn.l').onclick = () => { st.turn = (st.turn + 7) % 8; st.ang = st.turn * 45; };
  q('.ave-turn.r').onclick = () => { st.turn = (st.turn + 1) % 8; st.ang = st.turn * 45; };
  // drag to turn the figure: 38 px per eighth of a turn
  const stage = q('.ave-stage');
  stage.addEventListener('pointerdown', e => { if (!st || e.target.tagName === 'BUTTON') return; st.drag = { x: e.clientX, a: st.ang }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!st || !st.drag) return;
    st.ang = st.drag.a + (e.clientX - st.drag.x) / 38 * 45;
    const t = ((Math.round(st.ang / 45) % 8) + 8) % 8;
    if (t !== st.turn) { st.turn = t; buzz(); }
  });
  const up = () => { if (!st) return; st.drag = null; st.ang = st.turn * 45; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
}
const buzz = () => { try { const hf = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData && Telegram.WebApp.HapticFeedback; if (hf) hf.selectionChanged(); } catch (e) {} };

// hair and clothes that suit the body more often than not
const LIKE = { m: { hair: ['short', 'side', 'crop', 'classic', 'afro', 'bald'], bottom: ['jeans', 'slacks', 'casual', 'cargo', 'track', 'snow'], shoes: ['winter', 'boots', 'chelsea', 'sneak'] },
  f: { hair: ['bob', 'bob2', 'long', 'pony', 'braid', 'afro'], bottom: ['slim', 'slacks2', 'jeans', 'track', 'snow'], shoes: ['ugg', 'ankle', 'winter', 'sneak'] } };
function randomAv() {
  const M = avMeta(), r = n => Math.floor(Math.random() * n), av = { v: 2 };
  for (const cd of Object.values(M.cat)) {
    av[cd.key] = r(cd.items.length);
    if (cd.col) av[cd.col] = r(M.pal[cd.col].length);
  }
  av.sk = r(M.pal.sk.length);
  const sex = M.cat.body.items[av[M.cat.body.key]][0];
  for (const [c, ids] of Object.entries(LIKE[sex] || {})) if (Math.random() < 0.85) {
    const i = M.cat[c].items.findIndex(it => it[0] === ids[r(ids.length)]); if (i >= 0) av[M.cat[c].key] = i;
  }
  // in winter a hat more often than not
  if (Math.random() < 0.3) av[M.cat.hat.key] = 0;
  if (Math.random() < 0.45) av[M.cat.scarf.key] = 0;
  return cleanAv(av);
}

// the old look keys follow the new choice, so everything still drawing the small old figure stays close to it
const nearHex = (list, hex) => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex); let best = list[0], bd = 1e9;
  for (const h of list) { if (h[0] !== '#') continue; const [R, G, B] = rgb(h), d = (R - r) ** 2 * 3 + (G - g) ** 2 * 4 + (B - b) ** 2 * 2; if (d < bd) { bd = d; best = h; } }
  return best;
};
export function lookWithAv(base, av) {
  const M = avMeta(), P = M.pal, id = c => M.cat[c].items[av[M.cat[c].key]][0], O = LOOK_OPTS, o = cleanLook(base);
  const pickIn = (k, v) => { if (O[k] && O[k].includes(v)) o[k] = v; };
  const set = (k, hex) => { if (O[k]) o[k] = nearHex(O[k], hex); };
  set('skin', P.sk[av.sk]);
  pickIn('face', 'plain');
  pickIn('hair', { short: 'short', side: 'fringe', crop: 'short', classic: 'short', afro: 'curly', long: 'long', bob: 'long', bob2: 'bun', pony: 'braid', braid: 'braid', bald: 'bald' }[id('hair')]);
  set('hairCol', P.hc[av.hc]);
  pickIn('hat', { sherpa: 'ushanka', flat: 'cap' }[id('hat')] || id('hat')); set('hatCol', P.htc[av.htc]);
  pickIn('coatType', { puffer: 'puffer', duffle: 'sheepskin', coat: 'coat', trench: 'coat' }[id('top')] || 'parka'); set('coat', P.tc[av.tc]);
  if (id('scarf') === 'none') pickIn('scarf', 'none'); else set('scarf', P.sfc[av.sfc]);
  set('pants', P.bc[av.bc]);
  pickIn('boots', { winter: 'boots', ankle: 'boots', chelsea: 'boots', sneak: 'sneakers', ugg: 'valenki', boots: 'high' }[id('shoes')]);
  o.av = av;
  return o;
}

// ---------------------------------------------------------------- drawing
function fitStage() {
  const stage = el.querySelector('.ave-stage'), cv = stage.querySelector('canvas'), dpr = window.devicePixelRatio || 1;
  const W = Math.round(stage.clientWidth * dpr), H = Math.round(stage.clientHeight * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = W / dpr + 'px'; cv.style.height = H / dpr + 'px'; }
  return cv;
}
function draw(t) {
  const cv = fitStage(), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  if (!avReady('p')) return;
  const { cw, ch, ay, ppm } = portraitSize();
  // the figure: the band from just under the feet to above a waving hand, at a whole number of device px per px
  const top = Math.round(ay - 1.98 * ppm), bot = Math.min(ch, ay + 8), fh = bot - top;
  const fit = Math.min((H - 8) / fh, W / cw);
  if (fit <= 0) return;
  const k = fit;
  const ox = Math.round((W - cw * k) / 2), oy = Math.round((H - fh * k) / 2) - top * k;
  // a pixel ground disc and a soft shadow under the feet
  const gy = oy + ay * k, rx = Math.round(0.42 * ppm) * k, ry = Math.round(0.07 * ppm) * k;
  g.fillStyle = 'rgba(22,26,48,.07)'; g.beginPath(); g.ellipse(W / 2, gy, rx * 1.6, ry * 1.7, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(22,26,48,.14)'; g.beginPath(); g.ellipse(W / 2, gy, rx, ry, 0, 0, 7); g.fill();
  // waving after a change
  let fi = 0;
  if (st.wave != null) {
    const seq = [1, 2, 3, 2, 3, 2, 3, 2, 1], i = Math.floor((t - st.wave) / 0.13);
    if (i < seq.length) fi = seq[i]; else st.wave = null;
  }
  const M = avMeta(), hair = TABS[st.tab][0] === 'Волосы'; // editing the hair: take the hat off to see it
  const c = portraitCell(hair ? Object.assign({}, st.av, { [M.cat.hat.key]: 0 }) : st.av, st.turn, fi) || st.last;
  if (!c) return;
  st.last = c; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, cw, ch, Math.round(ox), Math.round(oy), Math.round(cw * k), Math.round(ch * k));
}
function loop() {
  if (!st || el.hidden) return;
  draw(performance.now() / 1000);
  st.raf = requestAnimationFrame(loop);
}
function changed() { st.wave = performance.now() / 1000; buzz(); }

function thumb(cv, av, cat) {
  const { cw, ay, ppm } = portraitSize(), [z0, z1, turn] = THUMB[cat] || [0.4, 1.9, 0];
  const c = portraitCell(av, turn, 0);
  if (!c) { onAvatarParts(() => { if (cv.isConnected) thumb(cv, av, cat); }); return; }
  const K = Math.cos(10 * Math.PI / 180), y0 = Math.round(ay - z1 * K * ppm), y1 = Math.round(ay - z0 * K * ppm), h = y1 - y0;
  const dpr = window.devicePixelRatio || 1, S = Math.round(56 * dpr);
  cv.width = S; cv.height = S;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const x0 = cw / 2 - h / 2;
  g.clearRect(0, 0, S, S); g.drawImage(c, x0, y0, h, h, 0, 0, S, S);
}

function renderTabs() {
  const box = el.querySelector('.ave-tabs'); box.textContent = '';
  TABS.forEach(([name], i) => {
    const b = document.createElement('button'); b.textContent = name; b.className = i === st.tab ? 'on' : '';
    b.onclick = () => { st.tab = i; el.querySelector('.ave-body').scrollTop = 0; renderTabs(); renderBody(); buzz(); }; box.appendChild(b);
  });
}
function renderBody() {
  const M = avMeta(), body = el.querySelector('.ave-body'); body.textContent = '';
  for (const [label, cat, colKey] of TABS[st.tab][1]) {
    if (colKey && colKey !== 'sk') { // a colour row only when its part is on
      const owner = Object.entries(M.cat).find(([, cd]) => cd.col === colKey);
      if (owner) { const id = owner[1].items[st.av[owner[1].key]][0]; if (id === 'none' || id === 'bald') continue; }
    }
    const sec = document.createElement('div'); sec.className = 'ave-sec';
    sec.innerHTML = `<div class="ave-lbl">${label}</div>`;
    if (cat) {
      const cd = M.cat[cat], row = document.createElement('div'); row.className = 'ave-items';
      cd.items.forEach(([pid, name], i) => {
        const b = document.createElement('button'); b.className = 'ave-it' + (st.av[cd.key] === i ? ' on' : '');
        const cv = document.createElement('canvas'), sp = document.createElement('span'); sp.textContent = name;
        b.append(cv, sp);
        const av = Object.assign({}, st.av, { [cd.key]: i });
        if (cat === 'hair') av[M.cat.hat.key] = 0;
        requestAnimationFrame(() => thumb(cv, av, cat));
        b.onclick = () => { if (st.av[cd.key] === i) return; st.av = Object.assign({}, st.av, { [cd.key]: i }); changed(); renderBody(); };
        row.appendChild(b);
      });
      sec.appendChild(row);
    } else {
      const row = document.createElement('div'); row.className = 'ave-sw';
      M.pal[colKey].forEach((hex, i) => {
        const b = document.createElement('button'); b.className = 'ave-c' + (st.av[colKey] === i ? ' on' : ''); b.style.background = hex;
        b.setAttribute('aria-label', 'Цвет ' + (i + 1));
        b.onclick = () => { if (st.av[colKey] === i) return; st.av = Object.assign({}, st.av, { [colKey]: i }); changed(); renderBody(); };
        row.appendChild(b);
      });
      sec.appendChild(row);
    }
    body.appendChild(sec);
  }
  // Reveal selected items horizontally without scrolling the panel down to its last row.
  for (const b of body.querySelectorAll('.on')) {
    const row = b.parentElement;
    if (row.scrollWidth > row.clientWidth) row.scrollLeft = b.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - b.offsetWidth) / 2;
  }
}

function controls() {
  el.querySelector('.ave-panel').inert = !st.av || st.saving;
  el.querySelector('.ave-done').disabled = el.querySelector('.ave-rand').disabled = !st.av || st.saving;
  el.querySelector('.ave-x').disabled = st.saving;
}
async function done() {
  if (!st || !st.av || st.saving) return;
  const msg = el.querySelector('.ave-msg');
  st.saving = true; controls(); msg.textContent = 'Сохраняю…';
  try {
    const r = st.onDone && await st.onDone(lookWithAv(st.look, st.av));
    if (typeof r === 'string') { msg.textContent = r; return; }
    if (r === false) { msg.textContent = ''; return; }
  } catch (e) {
    msg.textContent = 'Не удалось сохранить. Попробуй ещё раз.';
    return;
  } finally {
    st.saving = false; controls();
  }
  close();
}
function back() {
  if (st && st.saving) st.back?.show();
  else close();
}
function close() {
  if (!st || st.saving) return;
  el.hidden = true;
  if (st.raf) cancelAnimationFrame(st.raf);
  if (st.back) {
    st.back.offClick(back);
    if (!st.backVisible) st.back.hide();
  }
  const cb = st.onClose; st = null; if (cb) cb();
}

// open the editor on a look (old-style or with .av). onDone(look) may save it: return a string to show an error and stay
export async function openAvatarEditor({ look, title, onDone, onClose, doneText } = {}) {
  if (st) return;
  if (!el) build();
  el.querySelector('h2').textContent = title || 'Внешность';
  el.querySelector('.ave-done').textContent = doneText || 'Готово';
  el.querySelector('.ave-msg').textContent = '';
  const load = el.querySelector('.ave-load');
  load.textContent = 'Загружаю…'; load.hidden = false;
  el.querySelector('.ave-stage canvas').width = 0;
  el.querySelector('.ave-body').scrollTop = 0;
  el.querySelector('.ave-body').textContent = ''; el.querySelector('.ave-tabs').textContent = '';
  el.hidden = false;
  const tg = window.Telegram?.WebApp, bb = tg?.initData ? tg.BackButton : null;
  const session = st = { look, onDone, onClose, tab: 1, turn: 0, ang: 0, wave: null, av: null, saving: false, back: bb, backVisible: bb?.isVisible };
  controls();
  if (bb) { bb.onClick(back); bb.show(); }
  try { await loadAvatarCam('p'); } catch (e) {
    if (st === session) load.textContent = 'Не удалось загрузить. Проверь интернет.';
    return;
  }
  if (st !== session) return;
  st.av = avOfLook(look) || randomAv();
  load.hidden = true; controls();
  renderTabs(); renderBody(); changed(); loop();
}
export const avatarEditorOpen = () => !!(el && !el.hidden);

let previewLoading = false, retryAt = 0;
// the join sheet's preview: the figure from four sides; false until loaded
export function drawLookPreview(cv, look, t = 0) {
  if (!avReady('p')) {
    if (!previewLoading && performance.now() >= retryAt) {
      previewLoading = true;
      loadAvatarCam('p').catch(() => { retryAt = performance.now() + 5000; }).finally(() => { previewLoading = false; });
    }
    return false;
  }
  const av = avOfLook(look); if (!av) return false;
  const dpr = window.devicePixelRatio || 1, W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
  if (!W || H <= 4) return false;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), { cw, ch, ay, ppm } = portraitSize();
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#cddbe8'); gr.addColorStop(1, '#eef2f6');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const top = Math.round(ay - 1.78 * ppm), fh = ay + 6 - top, turns = [0, 1, 2, 4];
  const k = (H - 4) / fh;
  const gap = Math.min(W / turns.length, cw * k * 0.86);
  turns.forEach((tn, i) => {
    const c = portraitCell(av, tn, 0); if (!c) return;
    const x = Math.round(W / 2 + (i - (turns.length - 1) / 2) * gap - cw * k / 2), y = Math.round(H - 2 - fh * k - top * k);
    g.fillStyle = 'rgba(22,26,48,.12)'; g.beginPath(); g.ellipse(x + cw * k / 2, y + ay * k, 0.3 * ppm * k, 0.06 * ppm * k, 0, 0, 7); g.fill();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, cw * k, ch * k);
  });
  return true;
}
