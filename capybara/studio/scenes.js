import { T, M, glow, add, sq, cyl, box, capybara, makers } from './models.js';
import { actor, play, animate, SLASH } from '../public/js/anim.js';
import { PAL, lights, wall, floor, prop, carton, beam, effects, city } from './world.js';
const FOV = 30, tan = Math.tan(FOV * Math.PI / 360);
const cam = () => new T.PerspectiveCamera(FOV, 1, .5, 120);
export const PATTERN = { guard: [3.6, .5, '#ffffff'], cop: [5, .42, '#ffffff'], k9: [4.2, .6, '#ffffff'], detective: [4.6, .75, '#fff1c4'], shield: [4.4, .5, '#ffffff'], swat: [6, .4, '#ffffff'], sniper: [9, .035, '#ff3344'], elite: [6.5, .62, '#8fefff'], general: [6, .8, '#ffd0c8'] };

// ================= УРОВЕНЬ: две разыгранные истории по кругу =================
export function levelScene(ui) {
  const s = new T.Scene(), P = PAL.office, c = cam(), sun = lights(s), W = [], fx = effects(s); city(s, P);
  floor(s, P, 12, 24, 14);
  const w = (...a) => { wall(s, P, ...a); W.push(a); };
  w(-6.4, -12.4, -6, 12.4); w(6, -12.4, 6.4, 12.4); w(-6, -12.4, 6, -12); w(-6, 12, 6, 12.4);
  w(-6, 5, 1.3, 5.4); w(3.7, 5, 6, 5.4); w(-6, -2, -5.6, -1.6); w(-3.2, -2, 6, -1.6); w(-6, -7.6, .3, -7.2); w(2.7, -7.6, 6, -7.2);
  for (const z of [9.6, 7.2, 3, .6, -4.6, -9.8]) prop.window(s, -6.2, z, Math.PI / 2); for (const z of [2.6, -4.6, -10]) prop.window(s, 6.2, z, Math.PI / 2);
  prop.rug(s, -1.2, 8.4, 5.6, 3.4); prop.sofa(s, -4.2, 5.95, 0); prop.plant(s, -5.3, 11.2); prop.plant(s, 5.3, 6.1, 1.1); prop.desk(s, 4.3, 9.8, -1.57); prop.chair(s, 5.3, 9.8, -1.57); prop.shelf(s, -1.2, 5.65, 0, 2); prop.boxes(s, .2, 11.1, .2); prop.cooler(s, 5.5, 11.5);
  prop.desk(s, -4.4, 3.6); prop.chair(s, -4.4, 4.5, 3.14); prop.desk(s, -1.6, 3.8); prop.chair(s, -1.5, 4.65, 3); prop.shelf(s, -1.6, -1.3, 0, 2.4); prop.plant(s, 5.3, 4.4); prop.boxes(s, .9, -.95, -.1); prop.rug(s, .8, 1.5, 4.6, 2.2, '#8f6fd0', '#e8d4ff');
  prop.shelf(s, 1.2, -2.35, 0, 2); prop.shelf(s, 3.6, -2.35, 0, 2); prop.desk(s, -2.2, -3, 0); prop.plant(s, -5.3, -6.6); prop.plant(s, 5.3, -6.5); prop.boxes(s, -3.6, -6.7, .1); prop.cooler(s, 5.5, -3);
  prop.rug(s, 0, -10, 5, 3.6, '#c2566a', '#ffd98a'); prop.shelf(s, -4.2, -11.65, 0, 2.6); prop.shelf(s, 4.2, -11.65, 0, 2.6); prop.plant(s, -3, -8.2, .9); prop.sofa(s, -4.9, -9.6, 1.57, '#8f6fd0');
  const cab = prop.cabinet(s, 4.6, -1); const tro = prop.trophy(s, 0, -10.2), bx = carton(); s.add(bx);
  const halo = beam(s, 2.3, Math.PI, 1); halo.color('#ffe9a0');
  const money = [[-3.9, 8.9], [-2.9, 7.4], [-.2, 8.3], [2.6, 5.9], [3.2, 2.2], [.3, .6], [-4.4, -.6], [-4.4, -4], [-1, -5.7], [1.5, -6.3], [1.2, -8.8]].map(([x, z], i) => Object.assign(prop.money(s, x, z, i), { userData: { x, z } }));
  const hero = actor(capybara()), g1 = actor(makers.guard()), cop = actor(makers.cop()), g2 = actor(makers.guard()), men = [g1, cop, g2]; for (const a of [hero, ...men]) s.add(a.g);
  for (const m of men) { const k = m === cop ? PATTERN.cop : PATTERN.guard; m.beam = beam(s, k[0], k[1]); }
  let D = .016, time = 0, jobs = [], slow = 0, shake = 0, cash = 0, boxOn = 0, boxT = 0, doors = 0, doorsT = 0, held = false, look = new T.Vector3(-3, 0, 8), mode = 1, main, vel = new T.Vector2(), last = new T.Vector2(), puff = 0;
  const pos = a => a.g.position, face = (a, x, z) => { a.dirT = Math.atan2(x - pos(a).x, z - pos(a).z); };
  function* wait(t) { while (t > 0) { t -= D; yield; } }
  function* go(a, pts, sp, anim) { play(a, anim); for (const [x, z] of pts) for (;;) { const p = pos(a), dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), st = sp * D; if (l <= st) { p.x = x; p.z = z; break; } a.dirT = Math.atan2(dx, dz); p.x += dx / l * st; p.z += dz / l * st; yield; } }
  const bg = g => { jobs.push(g); return g; }, stop = g => { jobs = jobs.filter(j => j !== g); };
  function* patrol(a, pts, anim = 'walk') { for (;;) for (const p of pts) { yield* go(a, [p], 1.15, anim); play(a, 'idle'); yield* wait(1.3); } }
  function* kill(m, say) { face(hero, pos(m).x, pos(m).z); play(hero, 'slash'); yield* wait(SLASH * .4); fx.arc(pos(hero).x, pos(hero).z, hero.dirT); m.dead = true; m.beam.on = false; play(m, 'die'); m.dirT = Math.atan2(pos(hero).x - pos(m).x, pos(hero).z - pos(m).z); fx.burst(pos(m).x, pos(m).z); fx.pop(say, pos(m).x + .4, 2.7, pos(m).z, '#ffe27a'); shake = .25; slow = .22; yield* wait(SLASH * .75); }
  const muzzle = new T.Vector3(); function fire(m, miss = 0) { m.r.weapon.muzzle.getWorldPosition(muzzle); fx.shot(muzzle.clone(), new T.Vector3(pos(hero).x + miss, .9, pos(hero).z + miss * .5)); m.t = 0; play(m, 'shoot'); }
  function* shooting(m, n, miss) { for (let i = 0; i < n; i++) { face(m, pos(hero).x, pos(hero).z); fire(m, miss * (i % 2 ? 1 : -1)); yield* wait(.42); } play(m, 'alert'); }
  function* spot(m) { play(m, 'alert'); face(m, pos(hero).x, pos(hero).z); fx.mark('?', pos(m), '#ffe27a', .6); m.beam.color('#ffd34a'); yield* wait(.5); fx.mark('!', pos(m), '#ff4a4a', 1.1); m.beam.color('#ff3b3b'); ui.alarm(1); shake = .18; }
  function reset() {
    jobs = []; fx.clear(); mode ^= 1; cash = 0; ui.cash(0); ui.hearts(3); ui.alarm(0); ui.rank(null); boxOn = boxT = doors = doorsT = 0; held = false; hero.g.visible = true; tro.item.visible = true; tro.add(tro.item); tro.item.position.set(0, 1.2, 0); cab.eyes.forEach(e => e.visible = false); money.forEach(m => m.visible = true);
    [[hero, -4, 10.8, 3.14], [g1, .9, 8.3, 1.57], [cop, -2.4, 1.4, -1.57], [g2, 4.2, -5, -1.57]].forEach(([a, x, z, d]) => { a.g.position.set(x, 0, z); a.dir = a.dirT = d; a.dead = false; a.r.cur = {}; play(a, 'idle'); if (a.beam) { a.beam.on = true; a.beam.color('#fff'); } }); last.set(-4, 10.8); look.set(-2.4, 0, 8.6);
    main = story();
  }
  function* story() {
    ui.say('Начало всегда тихое', 'Охрана ходит по маршрутам и ничего не знает'); yield* wait(1); 
    yield* go(hero, [[-3.9, 8.9], [-2.9, 7.4], [-1.6, 8.1], [-.35, 8.3]], 2.3, 'sneak');
    ui.say('Со спины хватает одного удара', 'Никто не услышал, тревоги нет'); yield* kill(g1, 'ЧИСТО!');
    const cp = bg(patrol(cop, [[-3.6, 1.4], [-1.6, 1.4]]));
    yield* go(hero, [[2.4, 6.6], [2.5, 4.2]], 2.5, 'sneak'); play(hero, 'idle'); stop(cp);
    ui.say('Заметили!', 'Никакого меню: просто действуй'); play(cop, 'idle'); cop.dirT = 1.1; yield* wait(.25); yield* spot(cop);
    if (mode === 0) {
      const sh = bg(shooting(cop, 5, .7)); ui.say('Можно скрыться', 'Оторваться, спрятаться в шкаф и переждать'); doorsT = 1;
      yield* go(hero, [[3.4, 2.2], [4.6, .9], [4.6, -.95]], 5, 'run'); play(hero, 'idle'); hero.dirT = 0; yield* wait(.15); doorsT = 0; yield* wait(.3); cab.eyes.forEach(e => e.visible = true); hero.g.visible = false; stop(sh);
      yield* go(cop, [[.6, 1.7], [2.9, 1.3]], 3.4, 'run'); fx.mark('?', pos(cop), '#ffe27a', 1.6); cop.beam.color('#ffd34a'); ui.alarm(0); play(cop, 'look'); cop.dirT = 2.2; yield* wait(1.7); cop.dirT = .4; yield* wait(1.1);
      ui.say('Потеряли из виду, и снова тихо', 'Луч опять белый, охрана возвращается на пост'); cop.beam.color('#fff'); bg(go(cop, [[1.2, 1.5], [-2.6, 1.4]], 1.5, 'walk')); yield* wait(1.4);
      cab.eyes.forEach(e => e.visible = false); hero.g.visible = true; doorsT = 1; yield* wait(.3); yield* go(hero, [[4.5, .8], [1.4, 1.5], [-1.55, 1.4]], 2.9, 'sneak'); doorsT = 0; yield* kill(cop, 'ЧИСТО!');
      yield* go(hero, [[-3.6, .5], [-4.4, -.6], [-4.4, -2.4], [-4.4, -4]], 2.5, 'sneak');
      ui.say('А можно никого не трогать', 'Накрылся коробкой и прошёл прямо под лучом'); play(hero, 'crouch'); yield* wait(.25); boxT = 1; yield* wait(.5); g2.dirT = -1.57;
      yield* go(hero, [[-2.2, -5.2], [-1, -5.7]], 1.7, 'boxwalk'); play(hero, 'crouch'); fx.mark('?', pos(g2), '#ffe27a', 1.4); g2.beam.color('#ffd34a'); play(g2, 'look'); yield* wait(1.7); g2.beam.color('#fff'); play(g2, 'idle'); g2.dirT = .5;
      yield* go(hero, [[.8, -6], [1.5, -6.9], [1.5, -8.1]], 1.9, 'boxwalk'); boxT = 0; yield* wait(.35);
    } else {
      ui.say('А можно принять бой', 'Капибара бьёт и спереди, но теперь её тоже могут ранить'); const sh = bg(shooting(cop, 9, .8));
      yield* go(hero, [[3.1, 2.9], [2.2, 1.6]], 4.6, 'run'); fx.burst(pos(hero).x, pos(hero).z, ['#ff4a4a', '#fff'], 9); ui.hearts(2); shake = .3; play(hero, 'hit'); yield* wait(.28); yield* go(hero, [[.9, 2.2], [-.3, 1.3]], 5.2, 'run'); stop(sh); yield* kill(cop, 'БАМ!');
      ui.say('На шум бегут остальные', 'Встреть их за углом или спрячься'); fx.mark('!', pos(g2), '#ff4a4a'); g2.beam.color('#ff3b3b'); const c2 = bg(go(g2, [[-1.5, -4.6], [-4.4, -4], [-4.4, -.9], [-3.8, .9]], 4.4, 'run')); yield* go(hero, [[-1.9, .5]], 3, 'run'); play(hero, 'idle'); hero.dirT = -1.4;
      while (Math.hypot(pos(g2).x + 1.9, pos(g2).z - .5) > 2.15) yield; stop(c2); yield* kill(g2, 'БАМ!'); ui.alarm(0);
      ui.say('Всех убрал, и опять тишина', 'Тревога гаснет сама'); yield* wait(.5); yield* go(hero, [[-4.1, .2], [-4.4, -.6], [-4.4, -4], [-1, -5.7], [1.5, -6.3], [1.5, -8.1]], 4.4, 'run');
    }
    yield* go(hero, [[1.2, -8.8], [.1, -9.15]], 2.6, 'sneak'); face(hero, 0, -10.2); play(hero, 'grab'); held = true; hero.g.add(tro.item); tro.item.position.set(0, 2.35, .15); fx.burst(0, -9.4, ['#ffd34a', '#fff', '#ff8a1f'], 22, 1.8); ui.say('Трофей взят, выход открыт', 'Убивать всех не обязательно'); hero.dirT = 0; yield* wait(1.5); play(hero, 'win'); yield* wait(1.2);
    ui.rank(mode === 0 ? ['Импровизатор', 'Прятался, бил, крался: всё вперемешку'] : ['Мясорубка', 'Заметили, но остановить не смогли']); yield* wait(3.6); reset();
  }
  reset();
  return {
    s, c, restart: reset,
    size(a) { c.aspect = a; c.updateProjectionMatrix(); this.d = Math.max(8.8 / (2 * tan * a), 15.5 / (2 * tan) * (a > 1 ? .85 : .7)); },
    update(dt) {
      if (slow > 0) { slow -= dt; dt *= .18; } dt = Math.min(dt, .05); D = dt; time += dt;
      main.next(); for (const j of [...jobs]) if (j.next().done) stop(j);
      for (const a of [hero, ...men]) animate(a, dt, time);
      for (const m of men) m.beam.update(pos(m).x, pos(m).z, m.dir + (m.anim === 'die' ? 0 : m.r.cur.ny * .7), W, dt); halo.on = !held; halo.update(0, -10.2, 0, [], dt);
      const h = pos(hero); for (const m of money) if (m.visible) { m.children[0].parent.rotation.y += dt * .6; if (Math.hypot(m.userData.x - h.x, m.userData.z - h.z) < .62) { m.visible = false; cash += 25; ui.cash(cash); fx.pop('+25', h.x + .5, 2.1, h.z, '#8dff7a'); } }
      boxOn += (boxT - boxOn) * (1 - Math.exp(-13 * dt)); bx.visible = boxOn > .03; bx.position.set(h.x, (1 - boxOn) * 2.6 + (hero.anim === 'boxwalk' ? Math.abs(Math.sin(hero.ph * 6.283)) * .07 : 0), h.z); bx.rotation.set(0, hero.dir, hero.anim === 'boxwalk' ? Math.sin(hero.ph) * .05 : 0); bx.scale.setScalar(Math.min(1, boxOn * 1.6)); hero.r.body.visible = boxOn < .8;
      doors += (doorsT - doors) * (1 - Math.exp(-14 * dt)); cab.open(doors); tro.item.rotation.y += dt * (held ? 2 : 1.2);
      puff -= dt; if (hero.anim === 'run' && puff < 0) { fx.puff(h.x, h.z); puff = .09; }
      fx.update(dt); vel.lerp(new T.Vector2((h.x - last.x) / dt, (h.z - last.y) / dt), .2); last.set(h.x, h.z); ui.stick(vel.x / 5, vel.y / 5);
      const e = 1 - Math.exp(-3.2 * dt); look.x += (h.x * .42 - look.x) * e; look.z += (h.z - .9 + vel.y * .22 - look.z) * e; shake = Math.max(0, shake - dt); const q = shake * .5;
      c.position.set(look.x - this.d * .1 + Math.sin(time * 71) * q, this.d * .86, look.z + this.d * .5 + Math.cos(time * 63) * q); c.lookAt(look.x, .3, look.z + .3); sun.aim(look.x, look.z, 13);
    },
  };
}

// ================= ВИТРИНА для капибары и врагов =================
function stage(color, dark) {
  const s = new T.Scene(); s.background = new T.Color(color); s.fog = new T.Fog(color, 12, 24); const sun = lights(s, .95); sun.aim(0, 0, 5); const c = cam();
  const f = add(s, new T.CircleGeometry(40, 60), M(color), 0, -.32, 0, -Math.PI / 2); f.castShadow = false; add(s, cyl(1.7, 1.95, .3, 56), M(dark), 0, -.17, 0); add(s, cyl(1.6, 1.6, .04, 56), '#e9cdbb', 0, 0, 0); const ring = add(s, new T.TorusGeometry(1.64, .035, 10, 70), glow('#ff8a1f', 1), 0, .02, 0, Math.PI / 2);
  const rim = new T.PointLight('#ffb070', 14, 12); rim.position.set(2.6, 2.6, -2.8); s.add(rim);
  return { s, c, f, sun, ring, tint(k, d) { s.background.set(k); s.fog.color.set(k); f.material = M(k); s.children.find(x => x.geometry?.parameters?.radiusBottom === 1.95).material = M(d); } };
}
const frame = (o, a, y, r, tall) => { o.c.aspect = a; o.c.updateProjectionMatrix(); o.d = Math.max(tall / (2 * tan), (o.wide || 2.35) / (2 * tan * a)); o.yy = y; };
export function capyScene() {
  const S = stage('#ffb35c', '#8d3545'), fx = effects(S.s), spin = new T.Group(); S.s.add(spin); let a, time = 0, want = 'idle', skin = 'ninja', wp = 'katana', bx = carton(), bo = 0; spin.add(bx); const o = { ...S, yaw: .45, vy: 0 };
  const make = () => { if (a) spin.remove(a.g); a = actor(capybara(skin, wp, 12)); a.g.position.y = .02; spin.add(a.g); fx.burst(0, 0, ['#fff', '#ffe27a'], 12, .8); };
  make(); return Object.assign(o, {
    skin(k) { skin = k; make(); }, weapon(k) { wp = k; a.r.setWeapon(k); fx.burst(-.5, .4, ['#fff', '#ffe27a'], 8, 1); }, act(k) { want = k; a.t = 0; },
    size(A, bottom) { frame(o, A, .95, 0, 2.4 / (1 - bottom)); o.off = bottom; }, 
    update(dt) { time += dt; let n = want; if (want === 'slash') { const u = a.t % 1.5; n = u < SLASH ? 'slash' : 'idle'; if (a.anim !== n) { a.anim = n; if (n === 'slash') { a.t = 0; o.cut = .24; } } a.t = a.t % 1.5; if (o.cut > 0 && (o.cut -= dt) <= 0) fx.arc(0, 0, o.yaw, .95); } else if (want === 'hide') { a.anim = Math.floor(time / 2.4) % 2 ? 'boxwalk' : 'crouch'; } else a.anim = n;
      bo += ((want === 'hide' ? 1 : 0) - bo) * (1 - Math.exp(-10 * dt)); bx.visible = bo > .03; bx.position.y = (1 - bo) * 2.4 + .02 + (a.anim === 'boxwalk' ? Math.abs(Math.sin(a.ph * 6.283)) * .07 : 0); bx.scale.setScalar(Math.min(1.25, bo * 1.9)); a.r.body.visible = a.r.skin.visible = bo < .72;
      animate(a, dt, time); fx.update(dt); o.yaw += o.vy * dt; if (!o.drag) { o.vy *= Math.exp(-3 * dt); o.yaw += (.4 + Math.sin(time * .5) * .35 - o.yaw) * dt * .8; } spin.rotation.y = o.yaw;
      S.c.position.set(0, .85 + o.d * .3, o.d * .95); S.c.lookAt(0, o.yy, 0); },
  });
}
export function enemyScene() {
  const S = stage('#6d58b8', '#2f2160'), fx = effects(S.s), spin = new T.Group(); S.s.add(spin); let a, b, time = 0, want = 'walk', key; const o = { ...S, yaw: .4, vy: 0 };
  return Object.assign(o, {
    show(k, col, dark) { if (a) { spin.remove(a.g); S.s.remove(b.m); } key = k; a = actor(makers[k]()); a.g.position.y = .02; spin.add(a.g); b = beam(S.s, PATTERN[k][0], PATTERN[k][1]); b.color(PATTERN[k][2]); S.tint(col, dark); o.size(o.A || 1, o.off || .4); },
    act(k) { want = k; a.t = 0; }, size(A, bottom) { o.A = A; const big = key === 'general'; o.wide = big ? 2.9 : key === 'k9' ? 2.6 : 0; frame(o, A, big ? 1.15 : 1, 0, (big ? 2.95 : 2.45) / (1 - bottom)); o.off = bottom; },
    update(dt) { time += dt; let n = want; if (want === 'die' && a.t > 2.6) { a.t = 0; } if (want === 'die') { n = a.t < .5 ? 'alert' : 'die'; if (n === 'die' && a.anim !== 'die') { fx.arc(0, .4, 3.14, 1); fx.burst(0, 0); } } if (want === 'shoot') n = a.t % 2.1 < 1.26 ? 'shoot' : 'alert'; a.anim = n;
      animate(a, dt, time); b.on = n !== 'die'; const red = want !== 'walk'; b.color(red ? '#ff4a4a' : PATTERN[key][2]); fx.update(dt); o.yaw += o.vy * dt; if (!o.drag) { o.vy *= Math.exp(-3 * dt); o.yaw += (.35 + Math.sin(time * .5) * .4 - o.yaw) * dt * .8; } spin.rotation.y = o.yaw; b.update(Math.sin(o.yaw) * .3, Math.cos(o.yaw) * .3, o.yaw + a.r.cur.ny * .5, [], dt); b.m.position.y = .02;
      S.c.position.set(0, .9 + o.d * .3, o.d * .95); S.c.lookAt(0, o.yy, 0); },
  });
}

// ================= ГЛАВЫ: пять макетов =================
const men = (s, L, list, W) => { for (const [k, x, z, d, an] of list) { const a = actor(k === 'capy' ? capybara() : makers[k]()); a.g.position.set(x, 0, z); a.dir = a.dirT = a.base = d; a.anim = an || 'idle'; s.add(a.g); if (k !== 'capy') { const p = PATTERN[k]; a.b = beam(s, p[0], p[1]); a.b.color(p[2]); } L.push(a); } };
const SETS = {
  office(s, t) { prop.desk(s, -1.6, -1.8); prop.chair(s, -1.6, -.9, 3.14); prop.shelf(s, 2.2, -4.2, 0, 2.4); prop.plant(s, 3.7, -3.6); prop.sofa(s, -3.8, 1.6, 1.57); prop.rug(s, .8, 1.2, 4, 2.6); prop.cooler(s, -3.9, -3.8); prop.boxes(s, 2.2, 3, .3); prop.money(s, .6, 2.6); return [['guard', 1.2, -1.4, -.5, 'walk'], ['guard', -.4, -3.4, 1.3], ['cop', 3.2, .6, -2.2], ['capy', 1.4, 3.2, -2.8, 'sneak']]; },
  station(s, t) { prop.bars(s, -2.6, -1.7, 3.4); add(s, box(.12, 1.5, 2.6), '#46558a', -.9, .75, -3); prop.locker(s, 2.4, -4.1); prop.desk(s, 1, .6, .2); prop.chair(s, .9, -.4); prop.plant(s, 3.8, -2.4, .9); prop.boxes(s, -3.7, 3.1, .2); prop.sofa(s, -2.7, -3.9, 0, '#f0b43a'); return [['k9', -2.4, .9, .7, 'walk'], ['cop', 2.6, -1.7, -.8], ['detective', 3.2, 2.4, -1.6, 'look'], ['capy', -1.7, 3.3, 2, 'sneak']]; },
  bank(s, t) { const v = prop.vault(s, 0, -4.1); t.push((time) => v.wheel.rotation.z = Math.sin(time) * 1.5); prop.gold(s, -2.6, -3.4); prop.gold(s, 2.6, -3.4, .1); prop.gold(s, 3.5, -2.3, 1.5); prop.rug(s, 0, .6, 2.2, 6, '#c2394a', '#ffd98a'); for (const x of [-3.6, 3.6]) { add(s, cyl(.42, .42, 1.9, 24), '#f4f6fb', x, .95, .4); add(s, cyl(.55, .55, .16, 24), '#fff', x, 1.95, .4); } const l = []; for (let i = 0; i < 4; i++) { const m = add(s, cyl(.025, .025, 7, 8), glow('#ff2f3f', 3), 0, .3 + i * .32, -2.1, 0, 0, Math.PI / 2); m.castShadow = false; l.push(m); } t.push(time => l.forEach((m, i) => m.position.z = -2.1 + Math.sin(time * 1.1 + i * .5) * .5)); prop.camera(s, -4, 1.8, -3.9, .8); prop.camera(s, 4, 1.8, -3.9, -.8); return [['shield', -1.4, -.3, .2, 'alert'], ['shield', 1.4, -.3, -.2, 'alert'], ['cop', 2.8, 2.2, -1.2], ['capy', -2.7, 3, 2.4, 'sneak']]; },
  base(s, t) { prop.target(s, -3.2, -3.8); prop.target(s, -2, -3.9); prop.target(s, -.8, -3.8); prop.locker(s, 1.9, -4.1); for (const [x, z, w, y] of [[3.5, -2.9, 1.3, 0], [3.6, -3, 1.1, 1.04], [-3.6, 2.6, 1, 0], [-2.7, 3.1, .8, 0], [2.6, 2.9, 1, 0]]) prop.crate(s, x, z, w, x, 0, y); prop.boxes(s, -3.8, -1, 0); return [['swat', -.7, -.8, .5, 'walk'], ['swat', .7, -1.1, .5, 'walk'], ['sniper', 2.5, -1.5, -.9, 'alert'], ['capy', -2, 1.9, 2.6, 'sneak']]; },
  bunker(s, t) { const r = prop.reactor(s, 0, -2.4); t.push(time => r.core.scale.set(1 + Math.sin(time * 5) * .12, 1, 1 + Math.sin(time * 5) * .12)); const L = [prop.server(s, -3.4, -3.8), prop.server(s, -2.5, -3.9), prop.server(s, 2.5, -3.9), prop.server(s, 3.4, -3.8)]; t.push(time => L.forEach((g, i) => g.led.forEach((l, j) => l.visible = Math.sin(time * 6 + j * 2.3 + i) > -.4))); prop.crate(s, 3.6, 2.9, .9, .2, '#5b657a'); const p = new T.PointLight('#ff5a3d', 22, 9); p.position.set(0, 1.6, -1); s.add(p); return [['general', 0, -.2, .1, 'alert'], ['elite', -2.5, -.6, .7], ['elite', 2.5, -.8, -.7, 'walk'], ['capy', 2.4, 3, -2.8, 'sneak']]; },
};
export function chapterScene() {
  const cache = {}; let cur, time = 0; const o = { c: cam(), yaw: 0, vy: 0, get s() { return cur.s; },
    show(k) { cur = cache[k] ||= build(k); }, size(a, bottom) { o.c.aspect = a; o.c.updateProjectionMatrix(); o.off = bottom; o.d = Math.max(9.2 / (1 - bottom) / (2 * tan), 11.6 / (2 * tan * a)); },
    update(dt) { time += dt; for (const f of cur.tick) f(time); for (const a of cur.L) { if (a.b) a.dirT = a.base + Math.sin(time * .7 + a.base * 3) * .45; animate(a, dt, time); a.b?.update(a.g.position.x, a.g.position.z, a.dir + a.r.cur.ny * .5, cur.W, dt); } o.yaw += o.vy * dt; if (!o.drag) { o.vy *= Math.exp(-3 * dt); o.yaw += (Math.sin(time * .3) * .22 - o.yaw) * dt; } const y = .55 + o.yaw; o.c.position.set(Math.sin(y) * o.d * .66, o.d * .75, Math.cos(y) * o.d * .66); o.c.lookAt(0, .2, 0); } };
  function build(k) { const s = new T.Scene(), P = PAL[k], tick = [], L = []; s.background = new T.Color(P.sky); lights(s).aim(0, 0, 8); floor(s, P, 9.2, 9.2, .5); const W = [[-4.9, -4.9, 4.9, -4.6], [-4.9, -4.6, -4.6, 4.6]]; W.forEach(w => wall(s, P, ...w, 2)); W.push([4.6, -5, 5, 5], [-5, 4.6, 5, 5]); const g = add(s, new T.CircleGeometry(60, 40), P.sky, 0, -1.6, 0, -Math.PI / 2); g.castShadow = false; add(s, box(10.4, .8, 10.4), P.deep, 0, -.95, 0); if (k === 'office' || k === 'station') for (const z of [-2, 1.4]) prop.window(s, -4.75, z, Math.PI / 2, 2.2); men(s, L, SETS[k](s, tick)); return { s, tick, L, W }; }
  return o;
}
