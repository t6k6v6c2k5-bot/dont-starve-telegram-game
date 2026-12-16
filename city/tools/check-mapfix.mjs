// node city/tools/check-mapfix.mjs <src_dir> <dst_dir>
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) throw Error('Usage: node check-mapfix.mjs <src_dir> <dst_dir>');
const read = (dir, file) => readFileSync(join(dir, file), 'utf8');
const files = read(dst, 'changed.txt').split(/\r?\n/).filter(Boolean);
assert.deepEqual([...files].sort(), readdirSync(join(dst, 't')).map(f => 't/' + f).sort(), 'changed.txt');
const fixed = text => text.replace(/("(?:p|tr)"\s*:\s*)\[[\d,\s[\]-]*\]/g, '$1[]');

// Every surviving tree must retain its original centre, radius and relative order.
function* trees(tr = []) {
  assert.equal(tr.length % 3, 0);
  let x = 0, y = 0;
  for (let k = 0; k < tr.length; k += 3) {
    x += tr[k]; y += tr[k + 1];
    yield [x, y, tr[k + 2]].join(',');
  }
}

// The public loader uses fetch even for local tiles. Serve only the source metadata
// and the overlay, and fail on decoder errors (requestTile returns null on failure).
globalThis.location = { search: '' };
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
globalThis.fetch = async url => {
  const file = url.slice('/map/'.length).split('?')[0];
  if (file !== 'meta.json' && !file.startsWith('t/')) return { ok: false };
  return { ok: true, json: () => JSON.parse(read(file === 'meta.json' ? src : dst, file)) };
};
const { loadMeta, requestTile } = await import('../public/kr/data.js');
await loadMeta();
let buildings = 0, roads = 0;
for (const file of files) {
  const [, i, j] = /^t\/(\d+)_(\d+)\.json$/.exec(file);
  const orig = read(src, file), patch = read(dst, file);
  assert.notEqual(orig, patch, file + ' unchanged');
  assert.equal(fixed(orig), fixed(patch), file + ' changed outside p/tr');
  const raw = JSON.parse(orig), saved = JSON.parse(patch), before = trees(raw.tr);
  for (const tree of trees(saved.tr)) {
    let next;
    do { next = before.next(); } while (!next.done && next.value !== tree);
    assert.ok(!next.done, file + ' invalid tr delta at ' + tree);
  }
  const tile = await requestTile(+i, +j);
  assert.ok(tile, file);
  assert.equal(tile.blds.length, raw.b.length, file);
  assert.equal(tile.roads.length, raw.r.length, file);
  assert.ok(tile.pts.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), file);
  buildings += tile.blds.length; roads += tile.roads.length;
  tile.pts = []; tile.plots = []; tile.lines = [];
}
console.log(`OK: ${files.length} tiles, ${buildings} buildings, ${roads} roads`);
