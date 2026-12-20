import { hashStr } from './schedule.js';
import { CATALOG } from './interior.js';

export function flatBase(home, owner, month, patch) {
  const id = home.ti + '_' + home.tj + ':' + home.bi, floor = (home.floor | 0) + 1, lv = home.levels | 0;
  const h = hashStr(id + ':' + floor + ':' + owner);
  const layout = patch?.legacy ? 1 : 2;
  // Series is a property of the building. Keep the original room count and
  // series for edits that refer to the old generator's coordinates.
  const series = lv <= 2 ? 'private' : lv >= 9 ? 'panel9' : lv <= 4 ? 'stalinka' :
    layout === 1 || lv === 5 && hashStr(id) % 2 ? 'khrushchevka' : 'brezhnevka';
  const rooms = layout === 1 ? 2 + h % 2 : 1 + h % 3;
  return { seed: id + '#' + floor + '#' + h, opts: { rooms, series, floor, levels: Math.max(lv, floor), month, layout } };
}

// Compare complete patches. Identical purchases are interchangeable, even after a move.
export function flatCost(plan, before, after) {
  const counts = new Map();
  for (const [code] of before.add || []) counts.set(code, (counts.get(code) || 0) - 1);
  for (const [code] of after.add || []) counts.set(code, (counts.get(code) || 0) + 1);
  let cost = 0;
  for (const [code, n] of counts) {
    const price = CATALOG[code].price;
    cost += n * (n < 0 ? Math.floor(price / 2) : price);
  }
  for (const r of plan.rooms) {
    const a = before.rooms?.find(c => c.id === r.id), b = after.rooms?.find(c => c.id === r.id);
    if ((a?.wall ?? r.wall) !== (b?.wall ?? r.wall) || (a?.floor ?? r.floor) !== (b?.floor ?? r.floor)) cost += 15;
  }
  return cost;
}
