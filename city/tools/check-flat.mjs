import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { applyPatch, flatPlan, pathIn } from '../public/kr/interior.js';
import { flatBase, flatCost } from '../public/kr/flatbase.js';
import { flatRoute, salary } from '../worker/flat.js';

// Run the worker's actual statements in an in-memory SQLite transaction per D1 batch.
const sql = new DatabaseSync(':memory:');
const db = {
  prepare(query) {
    const stmt = sql.prepare(query);
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      first() { return stmt.get(...args); },
      run() { return stmt.columns().length ? { results: stmt.all(...args) } : { meta: stmt.run(...args) }; },
    };
  },
  async batch(statements) {
    sql.exec('BEGIN');
    try {
      const rows = statements.map(s => s.run());
      sql.exec('COMMIT');
      return rows;
    } catch (e) { sql.exec('ROLLBACK'); throw e; }
  },
};
const home = { ti: 1, tj: 2, bi: 3, floor: 2, levels: 9 };
sql.exec('CREATE TABLE players (tg_id INTEGER PRIMARY KEY, name TEXT, home TEXT, active INTEGER)');
for (const [i, name] of ['Анна', 'Борис', 'Вера', 'Глеб'].entries())
  sql.prepare('INSERT INTO players VALUES (?, ?, ?, ?)').run(i+1, name, i === 3 ? null : JSON.stringify(home), i === 2 ? 0 : 1);
let now = Date.UTC(2026, 11, 15);
Date.now = () => now;
const request = (path, body = {}, id = 1) => flatRoute({ json: async () => body }, { DB: db }, '/api/flat/' + path,
  { tgUser: () => id && { id }, json: d => d });
assert.equal((await request('get', {}, 0)).error, 'bad initData');
assert.equal((await request('get', {}, 3)).error, 'no player');
assert.deepEqual(await request('get'), { patch: {}, month: 12, coins: 300 });
const base = flatBase(home, 'Анна', 12), plan = flatPlan(base.seed, base.opts);
assert.equal(base.opts.series, 'panel9');
assert.equal(base.opts.floor, 3);
assert.equal(base.opts.layout, 2);
// Real entry points must select every layout and count, including studios.
for (const [levels, series] of [[5, 'khrushchevka'], [7, 'brezhnevka'], [9, 'panel9']]) {
  const counts = new Set();
  for (let bi = 0; bi < 32; bi++) {
    const { seed, opts } = flatBase({ ...home, bi, levels }, 'Анна', 12);
    if (opts.series !== series) continue;
    counts.add(opts.rooms);
    const p = flatPlan(seed, opts), k = p.rooms.find(r => r.kind === 'kitchen');
    assert.ok(k.w*k.h >= 20 && k.w*k.h <= 36);
    assert.equal(p.windows.length, opts.rooms+1);
    for (const door of p.doors) assert.ok(pathIn(p, p.doors[0], door).length);
    const [, x, y] = p.items.find(i => i[0] === 'stove');
    assert.ok(pathIn(p, p.doors[0], [x, y+1]).length);
  }
  assert.deepEqual(counts, new Set([1,2,3]));
}
const save = (patch, b = base) => request('save', { patch, base: b, price: -500 });
function place(code, add = []) {
  for (let y = 0; y < plan.h; y++) for (let x = 0; x < plan.w; x++) {
    const p = { add: [...add, [code, x, y, 0]] };
    if (applyPatch(plan, p)) return p;
  }
  assert.fail('No space for ' + code);
}
const one = place('cat'), two = place('cat', one.add), moved = { add: two.add.slice(1) };
const r = plan.rooms[0], decor = { rooms: [{ id: 0, wall: (r.wall+1)%6, floor: (r.floor+1)%3 }] };
assert.equal(flatCost(plan, {}, { remove: [0] }), 0);
assert.equal(flatCost(plan, one, moved), 0);
assert.equal(flatCost(plan, one, two), 10);
assert.equal(flatCost(plan, two, moved), -5);
assert.equal(flatCost(plan, place('stool'), {}), -4);
assert.equal(flatCost(plan, {}, decor), 15);
assert.equal(flatCost(plan, decor, {}), 15);
assert.equal(flatCost(plan, decor, decor), 0);
assert.equal(flatCost(plan, {}, { rooms: [{ id: 0, wall: r.wall }] }), 0);
for (const patch of [null, { price: -100 }, { remove: [0,0] }, { add: [['fake',0,0,0]] },
  { move: [[0,-1,0,0]] }, { add: [...one.add,...one.add] }, { rooms: [{id:0, floor:3}] }, place('radiator')])
  assert.equal((await save(patch)).error, 'patch');
assert.equal((await save(one, { ...base, seed: 'fake' })).error, 'base');
assert.equal((await save(one, { ...base, opts: { ...base.opts, rooms: 8 } })).error, 'base');
const huge = { remove: Array(5000).fill(1) };
assert.ok(JSON.stringify(huge).length > 8192);
assert.equal((await save(huge)).error, 'patch');
assert.equal((await save({ legacy: true })).error, 'patch');
assert.equal((await save(one, { ...base, opts: { ...base.opts, layout: 1 } })).error, 'base');
assert.equal((await save(one)).coins, 290);
assert.equal((await save({})).error, 'too often');
now += 3000;
assert.equal((await save(one)).coins, 290);
now = Date.UTC(2027, 0, 1);
assert.deepEqual(await request('get', { name: 'Анна' }, 2), { patch: one, month: 12 });
assert.equal((await save(moved)).coins, 290);
now += 3000;
const race = await Promise.all([save({}), save({})]);
assert.equal(race.filter(x => x.ok).length, 1);
assert.equal((await request('get')).coins, 295);
now += 3000;
assert.equal((await save({ remove: [0] })).coins, 295);
now += 3000;
sql.exec('UPDATE wallets SET coins = 4');
assert.deepEqual(await save(one), { error: 'coins', need: 6 });
assert.deepEqual(await request('get'), { patch: { remove: [0] }, month: 12, coins: 4 });
await salary(db);
assert.equal((await request('get')).coins, 16);
assert.equal((await request('get', {}, 2)).coins, 312);
assert.equal(sql.prepare('SELECT count(*) AS n FROM wallets').get().n, 2);
sql.exec('UPDATE wallets SET coins = 4999');
await salary(db);
assert.equal((await request('get')).coins, 5000);
// Bare patch captured against the previous generator. The moved cat and
// the purchase at x=33 must survive a visit, an edit and another save.
const old = { remove: [13], move: [[14,10,0,1]], add: [['cat',33,10,0]], rooms: [{ id: 7, wall: 3 }] };
sql.prepare('INSERT INTO flats VALUES (2, ?, 12, ?)').run(JSON.stringify(old), now-5000);
const owner = await request('get', {}, 2), guest = await request('get', { name: 'Борис' });
assert.deepEqual(guest, { patch: { ...old, legacy: true }, month: 12 });
assert.deepEqual(owner.patch, guest.patch);
const savedBase = flatBase(home, 'Борис', owner.month, owner.patch);
assert.equal(savedBase.opts.layout, 1);
const original = flatPlan(savedBase.seed, savedBase.opts), edited = applyPatch(original, owner.patch);
assert.equal(original.items[13][0], 'unit');
assert.equal(edited.rooms[7].wall, 3);
assert.deepEqual(edited.items.filter(i => i[0] === 'cat'), [['cat',10,0,1],['cat',33,10,0]]);
const updated = { ...owner.patch, rooms: [{ id: 7, wall: 2 }] };
assert.equal((await request('save', { base: savedBase, patch: updated }, 2)).coins, owner.coins-15);
assert.deepEqual((await request('get', { name: 'Борис' })).patch, updated);
sql.close();
console.log('OK layouts, legacy edits, flat validation, prices, saves, concurrent refund, guest, month, salary');
