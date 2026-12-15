// Mini KR "открытки": the places you have really walked up to (a café, the post office, a monument).
// Kept on this device; the walk (kr/control.js) scans around the character once a second.
import { getTile, tilesIn } from './data.js';

const KEY = 'kr_cards_v1';
export const SIGN = { cafe: ['☕', 'Кафе'], food: ['🍞', 'Продукты'], shop: ['🛍', 'Магазин'], pharmacy: ['💊', 'Аптека'], bank: ['🏦', 'Банк'], post: ['📮', 'Почта'], beauty: ['💇', 'Салон'], other: ['🏛', 'Учреждение'] };
export const short = s => String(s || '').replace(/^вулиця\s+/i, 'вул. ').replace(/^проспект\s+/i, 'просп. ').replace(/^бульвар\s+/i, 'бульв. ').replace(/^площа\s+/i, 'пл. ').replace(/\s+вулиця$/i, ' вул.').replace(/\s+проспект$/i, ' просп.');

let list = null;
function load() {
  if (list) return list;
  try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(list)) list = []; } catch (e) { list = []; }
  return list;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-300))); } catch (e) { /* private mode: this walk only */ } }

export function cards() { return load(); }
export function hasCard(id) { return load().some(c => c.id === id); }

// a new place within reach of (x, y), or null. Buildings: from the sign's wall (the bbox edge), points: from the point.
export function scanCards(x, y) {
  const have = new Set(load().map(c => c.id));
  for (const [i, j] of tilesIn(x - 20, y - 20, x + 20, y + 20)) {
    const t = getTile(i, j); if (!t) continue;
    for (const b of t.blds) {
      if (!b.atb && !(b.signs && b.signs.length)) continue;
      const dx = Math.max(b.bb[0] - x, 0, x - b.bb[2]), dy = Math.max(b.bb[1] - y, 0, y - b.bb[3]);
      if (dx * dx + dy * dy > 64) continue; // 8 m from the walls: at its door
      const s = b.atb ? null : b.signs.find(q => q.name && q.name.length > 1);
      if (!b.atb && !s) continue;
      const id = 'b:' + b.id; if (have.has(id)) continue;
      const [ico, kind] = b.atb ? ['🛒', 'Супермаркет'] : SIGN[s.k] || SIGN.other;
      return { id, ico, n: b.atb ? 'АТБ' : s.name, kind, st: short(b.st), x: (b.bb[0] + b.bb[2]) / 2, y: (b.bb[1] + b.bb[3]) / 2 };
    }
    for (const p of t.pts) {
      if (p.kind !== 'memorial' && p.kind !== 'fountain') continue;
      if ((p.x - x) ** 2 + (p.y - y) ** 2 > 144) continue;
      const id = 'p:' + Math.round(p.x) + '_' + Math.round(p.y); if (have.has(id)) continue;
      return { id, ico: p.kind === 'fountain' ? '⛲' : '🗿', n: p.kind === 'fountain' ? 'Фонтан' : 'Памятник', kind: p.kind === 'fountain' ? 'Фонтан' : 'Памятник', st: '', x: p.x, y: p.y };
    }
  }
  return null;
}
export function addCard(c, street) {
  load(); if (list.some(q => q.id === c.id)) return list.length;
  list.push({ id: c.id, ico: c.ico, n: String(c.n).slice(0, 60), kind: c.kind, st: c.st || short(street) || '', t: Date.now() });
  save(); return list.length;
}
