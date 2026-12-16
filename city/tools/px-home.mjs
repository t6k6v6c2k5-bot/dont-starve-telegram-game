// node tools/px-home.mjs (Node 22+).
// Keep the street faces and colour ramps. Draw the uncovered parts in layers:
// the street art has no knees under the long coat, or back under the bag.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const dir = fileURLToPath(new URL('../public/assets/px/chars/', import.meta.url));
const meta = JSON.parse(readFileSync(dir + 'meta.json'));
const [cw, ch] = meta.cell, w = cw * 11, h = ch * 5;
assert.deepEqual(meta.cell, [48, 56]);
// The source sheets are non-interlaced 8-bit RGBA PNGs.
function load(name) {
  const png = readFileSync(dir + name + '.png'), chunks = [];
  assert.equal(png.readUInt32BE(16), w);
  assert.equal(png.readUInt32BE(20), h);
  assert.deepEqual([...png.subarray(24, 29)], [8, 6, 0, 0, 0]);
  for (let i = 8; i < png.length;) {
    const len = png.readUInt32BE(i);
    if (png.toString('ascii', i+4, i+8) === 'IDAT') chunks.push(png.subarray(i+8, i+8+len));
    i += len + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = w * 4, data = Buffer.alloc(stride * h);
  for (let i = 0, j = 0; i < data.length;) {
    const filter = raw[j++];
    assert(filter <= 4);
    for (let x = 0; x < stride; x++, i++) {
      const a = x >= 4 ? data[i-4] : 0, b = data[i-stride] || 0, c = x >= 4 && i >= stride ? data[i-stride-4] : 0;
      const pa = Math.abs(b-c), pb = Math.abs(a-c), pc = Math.abs(a+b-2*c);
      data[i] = raw[j++] + (filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a+b) >> 1
        : pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
    }
  }
  return data;
}
function save(name, data) {
  function chunk(type, bytes) {
    const part = Buffer.alloc(bytes.length + 12);
    part.writeUInt32BE(bytes.length);
    part.write(type, 4);
    bytes.copy(part, 8);
    part.writeUInt32BE(crc32(part.subarray(4,-4)), part.length-4);
    return part;
  }
  const header = Buffer.alloc(13), stride = w * 4, raw = Buffer.alloc((stride+1) * h);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header.set([8,6], 8);
  for (let y = 0; y < h; y++) data.copy(raw, y * (stride+1) + 1, y * stride, (y+1) * stride);
  writeFileSync(dir + name + '.png', Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',header), chunk('IDAT',deflateSync(raw,{ level: 9 })), chunk('IEND',Buffer.alloc(0))]));
}

// Each pixel stores RGB and its mask code together, including in the stamps below.
function make({ id, home }) {
  const male = id === 'm_parka', src = load(id), mask = load(id + '_mask');
  const street = new Uint32Array(w * h), ramps = Array.from({ length: 10 }, () => new Set());
  for (let i = 0; i < street.length; i++) if (src[i * 4 + 3]) {
    const r = mask[i * 4];
    street[i] = src.readUIntBE(i * 4, 3) * 256 + r;
    ramps[r].add(street[i]);
  }
  const lum = p => (p >>> 24) * .3 + (p >> 16 & 255) * .59 + (p >> 8 & 255) * .11;
  const palette = {};
  // Skin, hair, knit, trousers. Lower tones on folds, light from upper left.
  for (const [r, codes] of ['','abcde','ijklm','12345','ABCD'].entries()) {
    const tones = [...ramps[r]].sort((a, b) => lum(a) - lum(b));
    tones.forEach((tone, i) => palette[codes[i]] = tone);
  }
  palette.D ??= palette.C;
  Object.assign(palette, {
    '#': male ? 0x29243a09 : 0x45293709, '@': 0x19192c09, W: 0xfff2e209, o: 0x8bc8da09,
    u: 0x69647b05, v: 0x9095a105, x: 0xced0ca05, y: 0xffedcc05
  });
  if (!male) Object.assign(palette, { u: 0x9b656d05, v: 0xda959005, x: 0xffdac305, y: 0xfff9e205 });
  assert.equal(home, id + '_home');
  const art = Buffer.alloc(src.length), regions = Buffer.alloc(src.length);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 11; col++) {
    if (row === 4 && col >= 2) continue;
    const cell = new Uint32Array(cw * ch);
    function stamp(x, y, ...lines) {
      for (const line of lines) {
        for (let i = 0; i < line.length; i++) if (line[i] !== ' ') {
          const p = palette[line[i]];
          assert(p, line);
          cell[y * cw + x + i] = p;
        }
        y++;
      }
    }
    // Reuse the face, the downcast phone gaze and closed eyes from the drawn sheet.
    function copy(r, c, x, y, width, height, dx, dy) {
      for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
        const p = street[(r * ch + y + j) * w + c * cw + x + i];
        if ([1, 2, 9].includes(p & 255)) cell[(dy + j) * cw + dx + i] = p;
      }
    }
    const sit = col >= 5 && col <= 8, tv = col === 6, phone = col === 8 || col === 9;
    const lie = row === 4, back = row === 3, bob = !lie && (col === 2 || col === 4) ? -1 : 0;
    const lift = lie ? -8 : tv ? 9 : sit ? 7 : bob;
    if (row === 1 || row === 2) profile(stamp, copy, male, col, lift, sit, phone);
    else facing(stamp, copy, male, col, lift, sit, phone, back, lie);

    // Bring each sleeve one pixel inward on the narrower frame. Keep the
    // neckline, outstretched hands and props in their original positions.
    if (!male && (row === 0 || back || lie) && !phone && col !== 7 && !(lie && col === 1)) {
      for (let y = 23 + lift; y <= (lie ? 32 : sit ? 38 : 36 + lift); y++) {
        const start = cw * y;
        if (!(col === 10 && back) && (cell[start+20] & 255) !== 4) cell.copyWithin(start+17, start+16, start+21);
        if (!(col === 10 && !back) && (cell[start+27] & 255) !== 4) cell.copyWithin(start+26, start+27, start+32);
      }
    }

    // Single-pixel external contour, after compositing. Mirror the complete profile.
    for (let i = 0; i < cell.length; i++) {
      let p = cell[i];
      if (!p && [i-1, i+1, i-cw, i+cw].some(j => cell[j] && (cell[j] & 255) !== 9)) p = palette['#'];
      if (!p) continue;
      const x = i % cw, y = Math.floor(i / cw);
      assert(x > 0 && x < cw-1 && y > 0 && y < ch-1);
      const offset = ((row * ch + y) * w + col * cw + (row === 2 ? cw-1-x : x)) * 4;
      art.writeUInt32BE((p | 255) >>> 0, offset);
      regions[offset] = p & 255;
      regions[offset + 3] = 255;
    }
  }
  save(home, art);
  save(home + '_mask', regions);
}

function facing(draw, copy, male, col, lift, sit, phone, back, lie) {
  const tv = col === 6, wave = col === 10, drink = col === 7;
  const y = 22 + lift, hem = lie ? 28 : sit ? 37 : 34 + lift;
  // Hips, then the two legs. Place the advancing foot last in a stride.
  const bent = lie && col === 1;
  const stride = !lie && col >= 1 && col <= 4;
  const wide = sit && !back;
  draw(20, hem+1, 'BCCCCBBA', 'BCBBBBBA', 'BCBAAABA');
  function leg(right, up) {
    const x = (right ? 25 : 20) + (wide ? right ? 1 : -1 : 0) + (stride && up ? right ? -1 : 1 : 0);
    const foot = 49 - up, start = hem + 3;
    for (let k = start; k < foot; k++) {
      let tone = k < start + 2 || k > foot - 3 ? 'BBA' : right ? 'BCB' : 'CCB';
      if (k === (sit ? 41 : lie ? 36 : 43)) tone = back ? 'ABA' : 'DCB';
      if (up) tone = k < foot - 2 ? 'BBA' : 'BAA';
      draw(x-1, k, '#' + tone + '#');
    }
    draw(x-1, foot, back ? '#uvu#' : '#vxv#', right ? '#vxxv' : 'vyxv#', right ? '#uvvu' : 'uvvu#');
  }
  const raised = bent || (stride && col <= 2);
  leg(!raised, 0);
  if (bent) {
    draw(24, 31, '  ####', ' #BCCB#',' #CDCCB#',' #CCDCB#',' #BCCCB#','  #BCB#','  #BBB#','  #BBA#',' #BBA#',' #BAA#',' #uvv#',' #vxxv',' #vxvu','  uuu');
  } else leg(raised, stride ? col % 2 ? 3 : 2 : 0);
  if (wide) draw(19, 38, 'BCCBBBBCCB','CDCCBBCCCB','BCCC##BCCB','BCCB##BCCB','BCCB##BCCB','BCB####BCB');
  else draw(20, hem + 2, 'BCCBABBA','BCBA#BBA');

  // Crew neck and ribbed waistband. The lighter stripe wraps around the back.
  draw(20, y-1, '  #bb#', ' 21bb12', '43211233', '44333332');
  for (let k = y + 3; k <= hem; k++) {
    const d = k - y;
    draw(20, k, k === hem ? '12121211' : k === hem-1 ? '33333222'
      : d === 5 ? '55444443' : d === 7 && !male ? '44444433' : d === 4 ? '43333322'
      : d === 9 ? '34333222' : '43333332');
  }
  if (back) draw(21, y-1, ' 2112', '322222', '433333');
  if (male) {
    const dy = y + (phone ? back ? 1 : 2 : 0);
    if (back) draw(20, dy-7, '  jkkj', ' jkkkjj','jkkjjjjj','kjjjjjji','jjjjjjii',' ijjjii','  iiii');
    else {
      const face = lie ? 9 : dy-4;
      draw(20, face-3, '  jkkj', ' kkkjjj', 'jkjjijji');
      if (lie) copy(4, 0, 20, 9, 8, 6, 20, 9);
      else copy(0, phone ? 9 : 0, 20, phone ? 20 : 18, 8, phone ? 4 : 5, 20, face);
      draw(20, face + (phone ? 2 : lie ? 4 : 3), '#      #', '##    ##');
    }
  } else if (lie) copy(4, 0, 19, 3, 10, 9, 19, 3);
  else copy(back ? 3 : 0, phone ? 9 : 0, phone && back ? 18 : 19, 13, 10, phone ? 9 : 8, 19, y-9);

  function arm(right) {
    const x = right ? bent ? 30 : 28 : 18, end = lie ? 30 : sit ? 38 : y + 12;
    draw(right ? 28 : 19, y+1, right ? '3' : '4');
    draw(right ? 28 : 18, y+2, right ? '33' : '44');
    for (let k = y+3; k <= end; k++) {
      const dx = right && bent ? Math.min(2, Math.floor((k-y-3)/5)) : 0;
      const tone = k === end ? '11' : k === end-1 ? '22' : k === y+7 ? '32' : right ? '32' : '43';
      draw(right ? 27 : 18, k, right ? '2'.repeat(dx) + '#' + tone : tone + '#');
    }
    if (!back || !sit) draw(x-1, end+1, right ? '#bb#' : '#dc#', right ? '#ab#' : '#cb#');
  }
  if (wave) {
    arm(back);
    if (back) draw(11, 15, ' # #', 'c#d##', 'dcdc#','dccb#','bcc#',' bb#',' 12#',' 43#',' 44#  44',' 44444443',' 44444332','  43332#','   22#');
    else draw(27, 15, '      # #', '    ##d#c#', '    #cdcd#','    #bccd#','     #ccb#','     #bb#','     #21#','     #34#',' 33  #34#',' 3333334#',' 2333344#',' #22334#','   #22#');
  } else if (back && (phone || drink)) {
    arm(true);
    draw(14, y, ...(drink ? ['  ###',' #ooo#',' #ooW#',' #WW#',' #cc#',' #bb#'] : ['@@@','@W@','@o@','@W@','#c#','#b#']),
      ' 12#43',' 443343','  43332','   32#');
  } else if (phone || drink) {
    draw(18, y+1, ' 44      33','43#      #32','43#      #32','43#      #32','443#    #332','44332##22332',' 332#  #223','  ##    ##');
    if (drink) draw(20, y-1, '  ####',' #oooo##',' #oooWo#','#cWooWb#','#c#WW#c#',' cb##bb',' 11  11');
    else draw(20, y+2, '  @@@@@','  @W##@',' c@###@c',' cb###bc',' #b@#@b#',' #b####',' 11  11');
  } else if (sit && !back && !tv) {
    draw(18, 30, ' 44      33','43#      #32','43#      #32','43#      #32','43#      #32','443#    #332',' 432#  #232','  21#  #12','  #dc##bb#',' #ccb##abb#','  ###  ###');
  } else if (stride && col % 2) {
    const right = col === 3;
    if (back) {
      arm(!right);
      draw(right ? 28 : 19, 23, right ? '3' : '4');
      for (let j = 24; j <= 31; j++) draw(right ? 27 : 18, j, right ? '#32' : '43#');
      draw(right ? 27 : 17, 32, right ? '#21' : ' 21#', right ? '#bb' : ' dc#', right ? '#ab' : ' cb#');
    } else {
      for (let j = 23; j < 33; j++) draw(right ? 19 : 28, j, right ? '3' : '2');
      draw(right ? 26 : 18, 23, ...(right
        ? ['  3',' #33',' #33',' #33',' #33',' #33','#333','#332','#112','#bb#','#ab#',' ##']
        : [' 4','44#','44#','44#','44#','44#','443#','443#','211#','#dc#','#cb#',' ##']));
    }
  } else { arm(false); arm(true); }
}

function profile(draw, copy, male, col, lift, sit, phone) {
  const tv = col === 6, step = col === 1 || col === 3, pass = col === 2 || col === 4;
  const x = sit ? tv ? 29 : 25 : 20, y = 22 + lift;
  // In profile the legs exchange depth. The near trouser leg covers the far one.
  function leg(path, near, raised = false) {
    for (let i = 0; i < path.length; i++) {
      const [start, end, a, b] = path[i];
      for (let k = start; k <= end; k++) {
        const p = Math.round(a + (b-a) * (k-start) / (end-start));
        draw(p-1, k, near ? k === 43 ? '#DCB#' : k >= end-1 ? '#BBA#' : '#CCB#' : '#BAA#');
      }
    }
    const [,end,,p] = path.at(-1);
    if (p === 29) draw(p-1, end+1, ' uvv#','vxv#','vu#');
    else if (raised) draw(p-1, end+1, '#uvv#', ' vxv#', 'vxvu#');
    else draw(p-2, end+1, '  uvv#', ' yxxv#', 'xvvuu#');
  }
  if (sit) {
    const knee = tv ? 15 : 18, hip = tv ? 32 : 31;
    leg([[40,48,knee,knee]], true);
    for (let k = 38; k <= 41; k++) draw(knee, k, ['B','C','C','B'][k-38].repeat(hip-knee+1));
    draw(knee, 39, 'DCCCB', 'CCCB', 'CCB', 'BCB');
    draw(knee+3, 41, 'B' + 'A'.repeat(hip-knee-3));
    draw(hip-2, 39, 'CBA', 'BBA','AA');
  } else {
    draw(21, y+12, 'ABBBBA','BCCBBA','BCCBBA','BCBBBA');
    const long = [[36,41,22,19],[42,48,18,15]], short = [[36,42,24,27],[43,48,27,29]];
    const bent = [[35,42,22,21],[43,46,22,27]], straight = [[35,48,24,24]];
    if (step) { leg(col === 1 ? short : long, false); leg(col === 1 ? long : short, true); }
    else if (pass) { leg(col === 2 ? bent : straight, false, col === 2); leg(col === 2 ? straight : bent, true, col === 4); }
    else { leg([[36,48,22,22]], true); draw(21,36,'BCCCBA','BCCCB',' BCCB'); }
  }
  function swing(forward, near) {
    const lines = forward
      ? ['       43','       43','      443','      43','     443','    443','   443','  443','  12','dcb','cb']
      : ['43','43','443',' 43',' 443','  43','  443','   443','    43','    43','    21','    dc','    cb'];
    for (let j = 0; j < lines.length; j++) {
      let s = lines[j];
      if (!near) s = s.replace(/3/g,'2').replace(/4/g,'3').replace(/[dc]/g,'b');
      draw((forward ? 15 : 24) + s.search(/\S/) - 1, 24+j, '#' + s.trim() + '#');
    }
  }
  if (step) swing(col === 1, false);
  // The reclined frame leans from the hips, with the seat still on row 42.
  draw(x+1, y-1, ' #bb#', '32112', tv ? '43333' : '433332');
  const hem = sit ? 37 : y+12;
  for (let k = y+2; k <= hem; k++) {
    const d = k-y;
    draw(x + (tv ? -Math.floor((d+1)/2) : 0), k, k === hem ? '1212121' : k === hem-1 ? '3333222'
      : d === 5 || !male && d === 7 ? '5444443' : '4333332');
  }
  if (male) {
    draw(x, y-7 + Number(phone), '  jkkj',' kkkjjj',' jkjjjj');
    copy(1, phone ? 9 : 0, 20, phone ? 19 : 18, 8, 5, x, y-4+Number(phone));
    draw(x+6, y-1+Number(phone), 'i', '#');
  } else copy(1, phone ? 9 : 0, 19, 13, phone ? 9 : 10, phone ? 9 : 8, x-1, y-9);

  if (step) swing(col === 3, true);
  else if (col === 10) {
    draw(13, 16, ' ##','#cd#','#cc#','#bc#',' b#',' 12#',' 43#',' 43#      43',' 443#    #43','  443####443','   44444443#','    333332#','     ####');
  } else if (phone) {
    draw(x-6, y+1, '@@@','@o@',' @W@    #43#',' @W@    #43#',' #dc#   #43#',' #cb####443#','  12444433#','   33332##','    ####');
  } else if (col === 7) {
    draw(20, 27, ' ####','#oooo#','#oooo#','#WooW#  43','#dcb#  #43#','#cbb#  #43#',' #12#  #43#','  443##443#','   444443#','    3332#','     ###');
  } else if (sit) {
    if (tv) draw(17, 33, '             43','            #43#','           #443#','          #443#','   #######443#','dcc124444443#','ccb12333332#',' ##########');
    else draw(20, 31, '        43','       #43#','       #43#','       #43#','      #443#','   ###443#','dcc12443#','ccb1233#',' ######');
  } else {
    draw(23, y+1, '43');
    for (let k = y+2; k < y+11; k++) draw(22, k, k === y+7 ? '#33#' : '#43#');
    draw(22, y+11, '#22#','#11#','#dc#','#cb#',' ##');
  }
}

const looks = meta.looks.filter(l => l.id === 'm_parka' || l.id === 'f_coat');
for (const look of looks) make(look);
