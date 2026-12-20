// A resident's flat for the card (and the picked flat's cut-away on the map): their real flat, the drawn pixel one
// they walk about in (kr/interior.js), cropped round the sofa, the owner sitting on it. Cached per flat, light and
// furniture version.
import { flatPlan, drawFlat, loadFurn, furnVersion, applyPatch } from './interior.js';
import { flatBase } from './flatbase.js';
import { seatsOf } from './homelife.js';
import { drawHomeAvatar } from './avatar3d.js';
import { ASSET_V } from './assetv.js';

const CACHE = new Map(), S = 14;
// Saved patches and looks are replaced as a whole. Avoid serialising them on every frame.
const versions = new WeakMap();
let next = 0;
function version(obj) {
  if (!obj) return 0;
  if (!versions.has(obj)) versions.set(obj, ++next);
  return versions.get(obj);
}
export function flatThumb(key, home, owner, look, night, W = 288, H = 144, month = 12, patch = null) {
  if (!home) return null;
  loadFurn('?v=' + ASSET_V);
  const nb = Math.round(night * 4), id = key + '|' + nb + '|' + furnVersion() + '|' + W + 'x' + H + '|' + month + '|' + version(patch) + '|' + version(look) + '|' + version(home);
  let c = CACHE.get(id); if (c) return c;
  if (CACHE.size > 40) CACHE.clear();
  const { seed, opts } = flatBase(home, owner, month, patch), p0 = flatPlan(seed, opts), p = (patch && applyPatch(p0, patch)) || p0; // as furnished
  const room = p.rooms.find(r => r.kind === 'living') || p.rooms.find(r => r.kind === 'bedroom') || p.rooms[0];
  const sofa = p.items.find(a => a[0] === 'sofa' && room && a[1] >= room.x && a[1] < room.x + room.w && a[2] >= room.y && a[2] < room.y + room.h) || null;
  c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#2a2430'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = false;
  const s = Math.max(1, Math.floor(W / ((room.w + 1) * S) * 2) / 2);
  const cx = (room.x + room.w / 2) * S, cy = sofa ? (sofa[2] + 2) * S : (room.y + room.h / 2) * S;
  const ox = Math.round(W / 2 - cx * s), oy = Math.round(H / 2 - cy * s);
  drawFlat(g, p, { scale: 2 * S * s, ox, oy, night: nb / 4 }, 0);
  let ok = true;
  if (sofa && look) { const st = seatsOf(sofa)[0]; if (st) ok = drawHomeAvatar(g, ox + st.px * s, oy + st.py * s, look, st.dir, 'sit', 0, 28 * s); }
  if (ok) CACHE.set(id, c); // the figure still loading: drawn again next time
  return c;
}
