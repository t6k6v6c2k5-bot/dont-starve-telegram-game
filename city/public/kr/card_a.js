// Player card, variant A (?card=a): the flat as a hero picture, a pixel portrait, compact chips, actions always in reach.
// app.js still fills the original ids; this module only rearranges them and adds the header.
import { drawAvatarIcon } from './avatar3d.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const CSS = `
#card.ca { padding: 0; overflow: hidden auto; width: min(380px, calc(100% - 16px)); bottom: calc(var(--bot) + 50px); max-height: calc(100% - 160px);
  background: #fffaf1; border: 0; border-radius: 18px; box-shadow: 0 0 0 2px #2b2238, 0 6px 0 0 #2b2238, 0 14px 30px rgba(16,20,40,.3);
  -webkit-backdrop-filter: none; backdrop-filter: none; overscroll-behavior: contain; touch-action: pan-y; }
#card.ca .row, #card.ca #card-rank, #card.ca #card-name { display: none; }
.ca-hero { position: relative; }
#card.ca #card-room { margin: 0; border-radius: 16px 16px 0 0; aspect-ratio: 2 / 1; box-shadow: inset 0 -2px 0 #2b2238; }
.ca-hero::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 34%; background: linear-gradient(transparent, rgba(30,22,40,.35)); pointer-events: none; }
.ca-grab { position: absolute; top: 6px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: rgba(255,255,255,.75); box-shadow: 0 1px 2px rgba(0,0,0,.3); z-index: 2; }
#card.ca #card-close { top: 10px; right: 10px; z-index: 2; background: rgba(255,250,241,.92); color: #2b2238; box-shadow: 0 0 0 2px #2b2238; font-weight: 800; }
.ca-id { display: flex; gap: 12px; align-items: flex-start; padding: 0 16px; margin-top: -30px; position: relative; z-index: 1; }
.ca-face { width: 64px; height: 64px; flex: none; image-rendering: pixelated; background: #9fc3d8; border-radius: 12px; box-shadow: 0 0 0 3px #fffaf1, 0 0 0 5px #2b2238; }
.ca-who { min-width: 0; margin-top: 34px; }
.ca-who b { display: block; font-size: 20px; font-weight: 800; letter-spacing: -.3px; color: #2b2238; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ca-who small { display: block; font-size: 12px; color: #7a6f86; font-weight: 600; }
.ca-me { display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 6px; background: #ffd98a; color: #5a3d06; font-size: 11px; font-weight: 800; vertical-align: 3px; }
.ca-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 16px 2px; }
.ca-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; border-radius: 9px; background: #f2eadb; color: #3a3046; font-size: 13px; font-weight: 600; box-shadow: inset 0 -2px 0 rgba(43,34,56,.12); }
.ca-chip i { font-style: normal; }
.ca-dot { width: 8px; height: 8px; border-radius: 2px; background: #4fb46a; box-shadow: 0 0 0 2px rgba(79,180,106,.25); }
.ca-dot.away { background: #e2a33b; box-shadow: 0 0 0 2px rgba(226,163,59,.25); }
#card.ca #card-status { padding: 4px 16px 0; }
#card.ca #card-status:empty { display: none; }
#card.ca #card-life, #card.ca #card-social { margin: 10px 16px 0; padding: 10px 0 0; border-top: 2px dashed rgba(43,34,56,.12); }
#card.ca #card-life:empty, #card.ca #card-social:empty { display: none; }
#card.ca .actions { position: sticky; bottom: 0; margin: 12px 0 0; padding: 10px 16px calc(12px + 2px); background: linear-gradient(rgba(255,250,241,0), #fffaf1 28%); display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#card.ca .actions > [hidden] { display: none; }
#card.ca .actions > * { min-height: 44px; border-radius: 12px; font-weight: 700; font-size: 14px; box-shadow: 0 3px 0 rgba(43,34,56,.25); white-space: nowrap; }
#card.ca #card-in { grid-column: 1 / -1; background: #ffc446; color: #3a2a10; box-shadow: 0 3px 0 #b8861e; font-size: 16px; }
#card.ca #card-edit { background: #2b2238; color: #fff; }
#card.ca #card-ig { grid-column: 1 / -1; text-align: center; }
#card.ca.drag { transition: none; }
.ca-quick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 12px 16px 0; }
.ca-quick:empty { display: none; }
.ca-q { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 2px 7px; min-height: 58px; border-radius: 12px; background: #f2eadb; color: #2b2238; font-size: 12px; font-weight: 700; box-shadow: 0 3px 0 rgba(43,34,56,.18); }
.ca-q b { font-size: 20px; line-height: 1.1; }
.ca-q span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.ca-q:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(43,34,56,.18); }
.ca-more { display: block; margin: 8px auto 0; padding: 6px 12px; background: none; color: #7a6f86; font-size: 13px; font-weight: 700; box-shadow: none; }
#card.ca.other:not(.more) #card-life, #card.ca.other:not(.more) #card-social { display: none; }
`;

let built = false, face = null, who = null, chips = null, quick = null, more = null, look = null, other = false;
function build() {
  if (built) return; built = true;
  const st = el('style'); st.textContent = CSS; document.head.appendChild(st);
  const card = $('card'); card.classList.add('ca');
  const hero = el('div', 'ca-hero'); hero.append(el('div', 'ca-grab'), $('card-room'), $('card-close'));
  card.insertBefore(hero, card.firstChild);
  const id = el('div', 'ca-id'); face = el('canvas', 'ca-face'); face.width = face.height = 32; who = el('div', 'ca-who'); id.append(face, who);
  chips = el('div', 'ca-chips');
  quick = el('div', 'ca-quick'); more = el('button', 'ca-more'); more.type = 'button';
  more.onclick = () => { card.classList.toggle('more'); more.textContent = card.classList.contains('more') ? 'Свернуть ▴' : 'Ещё действия ▾'; };
  hero.after(id); id.after(chips); chips.after(quick); quick.after(more);
  const mo = new MutationObserver(() => { if (other) fillQuick(); });
  for (const box of [$('card-life'), $('card-social')]) if (box) mo.observe(box, { childList: true, subtree: true });
  $('card-edit').textContent = '🎨 Внешность'; $('card-move').textContent = '🚚 Переехать';
  swipe(card);
}
// drag the sheet down (from its top, or anywhere while it is not scrolled) to close it
function swipe(card) {
  let y0 = null, dy = 0;
  card.addEventListener('touchstart', e => { if (card.scrollTop > 0 || e.touches.length > 1 || e.target.closest('input,textarea')) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
  card.addEventListener('touchmove', e => {
    if (y0 == null) return; dy = e.touches[0].clientY - y0;
    if (dy > 0) { card.classList.add('drag'); card.style.transform = `translateX(-50%) translateY(${dy}px)`; card.style.opacity = String(Math.max(.4, 1 - dy / 400)); }
  }, { passive: true });
  const end = () => {
    if (y0 == null) return; y0 = null; card.classList.remove('drag'); card.style.transform = card.style.opacity = '';
    if (dy > 90) $('card-close').click();
  };
  card.addEventListener('touchend', end); card.addEventListener('touchcancel', end);
}
function portrait() { // the head and shoulders of the pixel figure
  if (!look) return;
  const tmp = document.createElement('canvas'); tmp.width = 48; tmp.height = 93;
  if (!drawAvatarIcon(tmp, look, portrait)) return;
  const g = tmp.getContext('2d'), d = g.getImageData(0, 0, 48, 93).data; let top = 93;
  for (let y = 0; y < 93 && top === 93; y++) for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3] > 40) { top = y; break; }
  const f = face.getContext('2d'); f.clearRect(0, 0, 32, 32); f.imageSmoothingEnabled = false;
  f.drawImage(tmp, 8, Math.max(0, top - 2), 32, 32, 0, 3, 32, 32);
}
const chip = (icon, text, dot) => { const c = el('span', 'ca-chip'); if (dot) c.appendChild(el('span', 'ca-dot' + (dot === 'away' ? ' away' : ''))); else if (icon) c.appendChild(el('i', null, icon)); c.appendChild(el('span', null, text)); return c; };

// the four things people do most with a neighbour, as proxies of the full buttons below
const QUICK = ['Написать', 'Помахать', 'На кофе', 'Пойти к', 'Следить'];
function fillQuick() {
  const all = [...document.querySelectorAll('#card-life .soc-a, #card-social .soc-a')];
  quick.textContent = '';
  for (const k of QUICK) {
    if (quick.childElementCount >= 4) break;
    const b = all.find(x => (x.querySelector('span')?.textContent || '').startsWith(k)); if (!b) continue;
    const q = el('button', 'ca-q'); q.type = 'button'; q.append(el('b', null, b.querySelector('b')?.textContent || ''), el('span', null, k === 'Пойти к' ? 'Дойти' : k));
    q.onclick = () => b.click(); quick.appendChild(q);
  }
  more.hidden = all.length <= quick.childElementCount && !document.querySelector('#card-social .soc-row');
}

export function show(r, mine) {
  build();
  look = r.look || null; other = !!r.tg && !mine;
  const card = $('card'); card.classList.toggle('other', other); card.classList.remove('more'); more.textContent = 'Ещё действия ▾';
  if (other) fillQuick(); else { quick.textContent = ''; more.hidden = true; }
  who.textContent = '';
  const nb = el('b', null, r.tg ? r.n : '@' + r.u); if (mine) nb.appendChild(el('span', 'ca-me', 'это ты'));
  who.append(nb, el('small', null, $('card-rank').textContent.replace(/^Житель-игрок/, 'Житель').toLowerCase().replace(/^ж/, 'Ж')));
  chips.textContent = '';
  const now = !$('card-now-row').hidden && $('card-now').textContent;
  if (now) chips.appendChild(chip('', now, /дома/.test(now) ? 'home' : 'away'));
  chips.appendChild(chip('📍', $('card-home').textContent));
  chips.appendChild(chip('🗺', $('card-district').textContent));
  if (!$('card-job-row').hidden) chips.appendChild(chip('💼', $('card-job').textContent));
  if (!$('card-coins-row').hidden) chips.appendChild(chip('🪙', $('card-coins').textContent));
  const days = $('card-days').textContent; chips.appendChild(chip('🗓', days === 'новосёл' ? 'новосёл' : 'в городе ' + days));
  face.getContext('2d').clearRect(0, 0, 32, 32);
  if (look) portrait();
  $('card').scrollTop = 0;
}
