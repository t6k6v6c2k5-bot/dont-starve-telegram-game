import { T } from './models.js';
import { levelScene, capyScene, enemyScene, chapterScene } from './scenes.js';
const $ = i => document.getElementById(i), cv = $('cv');
await Promise.race([document.fonts?.load('900 40px Rubik', 'Ж!'), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, 2));
// мягкий свет студии для отражений
{ const e = new T.Scene(), p = new T.PMREMGenerator(R), q = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; e.background = new T.Color('#8f88a8'); q('#fff', 5, 0, 8, 2, 9, 9); q('#ffd9b0', 4, 7, 2, 4, 5, 6); q('#a9c8ff', 3, -7, 2, -3, 5, 6); q('#5a4a66', 1, 0, -7, 0, 20, 20); self.ENV = p.fromScene(e, .04).texture; }
const heart = '<svg viewBox="0 0 30 28"><path d="M15 25C5 18 2 13 2 9a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2c0 4-3 9-13 16Z"/></svg>'; $('hp').innerHTML = heart.repeat(3);
let paused = matchMedia('(prefers-reduced-motion:reduce)').matches;
const ui = {
  say(a, b) { const s = $('say'); s.children[0].textContent = a; s.children[1].textContent = b; s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); },
  alarm: v => $('al').classList.toggle('on', !!v), cash: v => $('cash').textContent = v, hearts: n => [...$('hp').children].forEach((h, i) => h.classList.toggle('off', i >= n)),
  rank(r) { $('rank').classList.toggle('on', !!r); if (r) { const d = $('rank').firstElementChild; d.children[1].textContent = r[0]; d.children[2].textContent = r[1]; } },
  stick: (x, y) => { const l = Math.max(1, Math.hypot(x, y)); $('knob').style.transform = `translate(${x / l * 30}px,${y / l * 30}px)`; },
};
const E = [
  ['guard', 'Охранник', 'Медленный, луч короткий', 'Любой удар со спины', 'Падает с одного удара', '#7f8fc9', '#39425e'],
  ['cop', 'Полицейский', 'Стреляет и зовёт соседей', 'Снять, пока он один', 'Сбить прицел зигзагом', '#5b8be8', '#1d2f66'],
  ['k9', 'Кинолог', 'Собака слышит бег', 'Подойти шагом', 'Сначала хозяин, пёс убежит', '#8fb566', '#3d5230'],
  ['detective', 'Детектив', 'Проверяет шкафы и коробки', 'Засада за углом', 'Без оружия, но поднимет всех', '#e0a35a', '#6b4a30'],
  ['shield', 'Щитовик', 'Спереди неуязвим', 'Только со спины', 'Обежать, пока замахивается', '#5f79c4', '#1f2942'],
  ['swat', 'Спецназ', 'Ходят парой, держат два удара', 'Разделить пару шумом', 'Драться в узком проходе', '#c9545f', '#31161f'],
  ['sniper', 'Снайпер', 'Лазер через весь уровень', 'Идти от укрытия к укрытию', 'Вблизи беспомощен', '#5aa37a', '#26402f'],
  ['elite', 'Элита', 'Видит сквозь дым и коробку', 'Выключить свет', 'Два удара подряд', '#3f9fc4', '#17324a'],
  ['general', 'Генерал', 'Босс: дроны и три фазы боя', 'Обесточить дроны', 'Бить, пока перезаряжает', '#c4485a', '#4a1523'],
];
const C = [['office', 'Офис', 'Уровни 1–10', 'Учимся красться и бить со спины. Охранники и первые полицейские, много укрытий.'], ['station', 'Участок', 'Уровни 11–20', 'Собаки слышат бег, детективы заглядывают в шкафы. Прятаться в одном месте уже нельзя.'], ['bank', 'Банк', 'Уровни 21–30', 'Щитовики держат проход, ходят лазеры, следят камеры. Главный трофей за дверью хранилища.'], ['base', 'База спецназа', 'Уровни 31–40', 'Парные патрули и снайперы. Ошибка стоит дорого, зато арсенал уже серьёзный.'], ['bunker', 'Секретный бункер', 'Уровни 41–50', 'Элита с тепловизорами и генерал с дронами у реактора. Финал игры.']];
const SK = { ninja: ['Ниндзя', 'Молчит, не спешит, бьёт один раз.'], samurai: ['Самурай', 'Красные доспехи и рогатый шлем. Идёт в лоб.'], agent: ['Агент', 'Чёрные очки, строгий костюм, глушитель.'], swat: ['Спецназ', 'Сняла форму с тех, кто за ней пришёл.'], cyborg: ['Киборг', 'Наполовину зверь, наполовину боевая машина.'] };
const views = {}, get = v => views[v] ||= { level: () => levelScene(ui), capy: capyScene, enemy: () => { const s = enemyScene(); return s; }, chap: chapterScene }[v]();
let v = 'level', ei = 0, ci = 0;
const chips = (id, list, f, sel = 0) => { const e = $(id); e.innerHTML = list.map(([k, n], i) => `<button data-k="${k}" aria-pressed="${i === sel}">${n}</button>`).join(''); e.onclick = q => { const b = q.target.closest('button'); if (!b) return; for (const x of e.children) x.setAttribute('aria-pressed', x === b); f(b.dataset.k); }; };
chips('acts', [['idle', 'Стоит'], ['sneak', 'Крадётся'], ['run', 'Бежит'], ['slash', 'Бьёт'], ['hide', 'Прячется'], ['win', 'Победа']], k => get('capy').act(k));
chips('skins', Object.entries(SK).map(([k, a]) => [k, a[0]]), k => { get('capy').skin(k); $('skint').textContent = SK[k][1]; fit(); }); $('skint').textContent = SK.ninja[1];
chips('wps', [['katana', 'Катана'], ['pan', 'Сковородка'], ['kunai', 'Кунаи'], ['nunchaku', 'Нунчаки'], ['pistol', 'Глушитель']], k => get('capy').weapon(k));
chips('eacts', [['walk', 'Патруль'], ['shoot', 'Тревога'], ['die', 'Поражение']], k => get('enemy').act(k));
function enemy(d) { ei = (ei + d + E.length) % E.length; const e = E[ei]; $('en').textContent = e[1]; $('lv').innerHTML = E.map((_, i) => `<i class="${i <= ei ? 'on' : ''}"></i>`).join(''); $('lv').setAttribute('aria-label', `Сложность ${ei + 1} из 9`); $('ed').innerHTML = [['Опасен', e[2]], ['Тихо', e[3]], ['В бою', e[4]]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); get('enemy').show(e[0], e[5], e[6]); fit(); }
function chap(d) { ci = (ci + d + C.length) % C.length; const c = C[ci]; $('cn').textContent = c[1]; $('cl').textContent = c[2]; $('ct').textContent = c[3]; get('chap').show(c[0]); fit(); }
$('ep').onclick = () => enemy(-1); $('ex').onclick = () => enemy(1); $('cp').onclick = () => chap(-1); $('cx').onclick = () => chap(1);
const setP = () => $('pause').textContent = paused ? 'Смотреть' : 'Пауза'; setP(); $('pause').onclick = () => { paused = !paused; setP(); }; $('again').onclick = () => { get('level').restart(); paused = false; setP(); };
function open(n) { v = n; for (const s of document.querySelectorAll('.view')) s.classList.toggle('on', s.id === 'v-' + n); for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.v === n); if (n === 'enemy') enemy(0); if (n === 'chap') chap(0); get(n); fit(); }
document.querySelector('nav').onclick = e => { const b = e.target.closest('button'); if (b) { open(b.dataset.v); history.replaceState(null, '', '#' + v); } };
// Карточка закрывает часть экрана: сдвигаем кадр в свободное место
function fit() {
  const w = innerWidth, h = innerHeight, o = get(v), card = $('v-' + v).querySelector('.card'); R.setSize(w, h, false); o.c.clearViewOffset();
  if (v === 'level') return o.size(w / h);
  const wide = w >= 900, r = card.getBoundingClientRect(), off = wide ? 0 : (h - r.top) / h, ww = wide ? w - 430 : w; o.size(w / h * (ww / w), off); o.c.aspect = w / h; o.c.setViewOffset(w, h, wide ? 215 : 0, wide ? 0 : h * off / 2, w, h);
}
addEventListener('resize', fit); document.fonts?.ready.then(() => fit());
let px = 0; cv.onpointerdown = e => { const o = get(v); if (v === 'level') return; o.drag = true; px = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { const o = get(v); if (!o.drag) return; const d = (e.clientX - px) * (v === 'chap' ? -.006 : .011); px = e.clientX; o.yaw += d; o.vy = d * 40; }; cv.onpointerup = cv.onpointercancel = () => { get(v).drag = false; };
addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && v === 'enemy') enemy(d); if (d && v === 'chap') chap(d); });
const want = location.hash.slice(1); open(['level', 'capy', 'enemy', 'chap'].includes(want) ? want : 'level');
let last = performance.now(), first = true; const step = dt => { const o = get(v); if (first || v !== 'level' || !paused) o.update(dt); if (!o.s.environment) { o.s.environment = ENV; o.s.environmentIntensity = .32; } R.render(o.s, o.c); if (first) { first = false; $('load').remove(); } };
R.setAnimationLoop(t => { const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); last = t; step(dt); });
self.__c = { step, get, enemy, chap, stop: () => R.setAnimationLoop(null), info: () => R.info.render }; // для проверки кадров
