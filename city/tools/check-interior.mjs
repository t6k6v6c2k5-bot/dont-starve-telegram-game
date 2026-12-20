import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// The frontend is an ES module even in Node installations defaulting to CommonJS.
const source=await readFile(new URL('../public/kr/interior.js',import.meta.url))
const {flatPlan,stairPlan,CATALOG,applyPatch,validatePatch,walkGrid,pathIn,drawFlat,drawStair}=
  await import('data:text/javascript;base64,'+source.toString('base64'))
assert.ok(Object.keys(CATALOG).length>=30 && Object.keys(CATALOG).length<=50)
const directions=[[0,-1],[1,0],[0,1],[-1,0]]
function verify(p) {
  const {w,h,rooms,items,doors,windows}=p
  const cell=(x,y)=>x>=0 && y>=0 && x<w && y<h?y*w+x:-1
  const area=new Int16Array(w*h).fill(-1), blocked=new Set(), openings=new Set()
  for(const r of rooms) {
    if(r.kind==='kitchen') assert.ok(r.w*r.h>=20 && r.w*r.h<=36) // 5-9 m², four cells per square metre
    for(let y=r.y;y<r.y+r.h;y++) for(let x=r.x;x<r.x+r.w;x++) {
      const i=cell(x,y)
      assert.equal(area[i],-1)
      area[i]=r.id
    }
  }
  for(const [code,x,y,rot] of items) {
    const f=CATALOG[code]
    assert.ok(f && area[cell(x,y)]>=0)
    for(let v=0;v<(rot%2?f.w:f.h);v++) for(let u=0;u<(rot%2?f.h:f.w);u++) {
      const i=cell(x+u,y+v)
      assert.equal(area[i],area[cell(x,y)])
      assert.ok(!blocked.has(i))
      blocked.add(i)
    }
  }
  for(const [x,y,d] of windows) {
    assert.equal(d,'N')
    for(let i=x;i<x+2;i++) {
      assert.ok(area[cell(i,y)]>=0)
      assert.ok(!(area[cell(i,y-1)]>=0))
    }
  }
  for(const [x,y,d] of doors) {
    const [dx,dy]=directions['NESW'.indexOf(d)], i=cell(x,y), j=cell(x+dx,y+dy)
    assert.ok(area[i]>=0 && !blocked.has(i) && !blocked.has(j))
    assert.notEqual(area[i],area[j])
    openings.add(i*w*h+j)
    openings.add(j*w*h+i)
  }
  // Derive an independent graph directly from rectangles and openings.
  const grid=walkGrid(p), start=cell(...doors[0]), dist=new Map([[start,0]]), queue=[start]
  for(const i of queue) {
    let mask=0
    directions.forEach(([dx,dy],d)=>{
      const j=cell(i%w+dx,Math.floor(i/w)+dy)
      if(!(area[j]>=0) || blocked.has(j) || (area[i]!==area[j] && !openings.has(i*w*h+j))) return
      mask|=1<<d
      if(!dist.has(j)) { dist.set(j,dist.get(i)+1); queue.push(j) }
    })
    assert.equal(grid[i],mask)
  }
  for(let i=0;i<w*h;i++) {
    assert.equal(dist.has(i),area[i]>=0 && !blocked.has(i))
    assert.equal(!!grid[i],dist.has(i))
  }
  for(const r of rooms) {
    const goal=queue.findLast(i=>area[i]===r.id)
    assert.ok(goal!==undefined)
    const to=[goal%w,Math.floor(goal/w)], path=pathIn(p,doors[0],to)
    assert.equal(path.length,dist.get(goal)+1)
    assert.deepEqual(path[0],doors[0].slice(0,2))
    assert.deepEqual(path.at(-1),to)
    for(let i=1;i<path.length;i++) {
      const [x,y]=path[i-1], [u,v]=path[i]
      const d=directions.findIndex(([dx,dy])=>x+dx===u && y+dy===v)
      assert.ok(grid[cell(x,y)] & (1<<d))
    }
  }
  assert.ok(validatePatch(p,{}))
}
// Check generated furniture separately: owners may legally move it afterwards.
function furnished(p,opts) {
  const {w,rooms,items,windows,doors}=p, grid=walkGrid(p)
  const at=(x,y)=>rooms.find(r=>x>=r.x && y>=r.y && x<r.x+r.w && y<r.y+r.h)
  const here=(r,x,y)=>at(x,y)===r && grid[y*w+x]
  const inRoom=(r,code)=>items.some(([c,x,y])=>c===code && at(x,y)===r)
  const wet=rooms.find(r=>r.kind==='bath')
  const toilet=rooms.find(r=>r.kind==='toilet')
  const small=['khrushchevka','private'].includes(opts.series)
  assert.equal(!!toilet,!small)
  assert.ok(inRoom(toilet||wet,'wc') && inRoom(wet,'bath') && inRoom(wet,'sink'))
  for(const kind of ['hall','corridor','pantry','kitchen','living'])
    assert.equal(rooms.filter(r=>r.kind===kind).length,1)
  assert.equal(doors[0][2],'S')
  assert.equal(at(...doors[0]).kind,'hall')
  const links=[]
  for(const [i,[x,y,d]] of doors.entries()) {
    const [dx,dy]=directions['NESW'.indexOf(d)]
    const r=at(x,y), s=at(x+dx,y+dy)
    assert.equal(!!s,i!==0)
    if(s) links.push([r.kind,s.kind].sort().join('/'))
  }
  assert.equal(links.filter(s=>s==='bedroom/living').length,Number(small && opts.rooms>1))
  assert.ok(links.includes('corridor/kitchen'))
  assert.equal(windows.length,opts.rooms+1)
  for(const r of rooms) {
    const facade=['kitchen','living','bedroom'].includes(r.kind)
    assert.equal(windows.filter(([x,y])=>y===0 && at(x,y)===r && at(x+1,y)===r).length,Number(facade))
    if(r.kind==='kitchen') for(const code of ['fridge','stove','sink','kettle','table','stool']) assert.ok(inRoom(r,code),code)
    if(r.kind==='bedroom') for(const code of ['bed','closet']) assert.ok(inRoom(r,code),code)
    if(r.kind==='living') for(const code of ['sofa','tv','lamp','cat']) assert.ok(inRoom(r,code),code)
  }
  const [,sx,sy,srot]=items.find(a=>a[0]==='sofa')
  const [,tx,ty,trot]=items.find(a=>a[0]==='tv')
  assert.ok(srot===1 && trot===3 && sx<tx || srot===3 && trot===1 && sx>tx)
  assert.equal(sy+1,ty)
  for(let x=Math.min(sx+2,tx+1);x<Math.max(sx,tx);x++)
    for(let y=ty;y<ty+2;y++) assert.ok(here(at(sx,sy),x,y))
  for(const [code,x,y,rot] of items) {
    const f=CATALOG[code], r=at(x,y), a=rot%2?f.h:f.w, b=rot%2?f.w:f.h
    if(code==='rug') assert.ok(!r.y && !y && !rot && r.kind==='living')
    if(r.y) assert.ok(y-r.y+0.4>=f.height*1.6,code)
    for(const [u] of windows) if(x<u+2 && x+a>u) assert.ok(y+0.75>=f.height*1.6,code)
    if(['stove','sink','kettle','wc','washer','closet','unit','desk','books','fridge','tv','sofa','chair','bed'].includes(code)) {
      assert.ok(rot===0 && y===r.y || rot===1 && x===r.x || rot===3 && x+a===r.x+r.w,code)
      if(code!=='bed') {
        for(let i=0;i<(rot?b:a);i++)
          assert.ok(rot?here(r,rot===1?x+a:x-1,y+i):here(r,x+i,y+b),code)
      }
    } else if(f.place==='wall' && a!==b) {
      assert.ok(a>b?y===r.y || y+b===r.y+r.h:x===r.x || x+a===r.x+r.w,code)
    }
    let accessible=false
    for(let i=0;i<a;i++) accessible ||= here(r,x+i,y-1) || here(r,x+i,y+b)
    for(let j=0;j<b;j++) accessible ||= here(r,x-1,y+j) || here(r,x+a,y+j)
    assert.ok(accessible,code+' unreachable in '+r.kind)
  }
}
const series=['khrushchevka','brezhnevka','panel9','stalinka','private','1-464','87','1-КГ']
for(let i=0;i<1000;i++) {
  const opts={series:series[i%series.length],rooms:i%3+1,floor:1+(i>>3)%2,levels:9,month:(i>>3)%12+1}
  const p=flatPlan(i,opts)
  assert.deepEqual(p,flatPlan(i,opts))
  assert.equal(p.rooms.filter(r=>['living','bedroom'].includes(r.kind)).length,opts.rooms)
  assert.equal(p.rooms.some(r=>r.kind==='balcony'),opts.series!=='private' || opts.floor>1)
  assert.ok(p.items.some(a=>a[0]==='washer'))
  try { furnished(p,opts) } catch(e) { console.error('seed',i,opts,p.items); throw e }
  verify(p)
}
for(const levels of [5,9]) {
  const p=stairPlan('home',{levels})
  assert.deepEqual(p,stairPlan('home',{levels}))
  assert.equal(p.doors.filter(a=>!a[1]).length,levels===5?3:4)
  verify(p)
}

const p=flatPlan('owner'), original=JSON.stringify(p), [x,y]=p.doors[0]
const cat=p.items.findIndex(a=>a[0]==='cat'), lamp=p.items.findIndex(a=>a[0]==='lamp')
const [,cx,cy]=p.items[cat], [,lx,ly]=p.items[lamp]
const patch={rooms:[{id:0,wall:5,floor:2}],remove:[cat],move:[[lamp,cx,cy,1]],add:[['plant',lx,ly,0]]}
const q=applyPatch(p,patch)
verify(q)
assert.equal(q.rooms[0].floor,2)
assert.equal(q.rooms[0].wall,5)
assert.deepEqual(q.items.at(-1),patch.add[0])
assert.ok(q.items.some(([code,x,y])=>code==='lamp' && x===cx && y===cy))
assert.deepEqual(pathIn(p,[cx,cy],[x,y]),[])
assert.deepEqual(pathIn(p,[-1,0],[x,y]),[])
for(const bad of [null,[],{doors:[]},{rooms:[{id:0,w:2}]},{rooms:[{id:0,floor:3}]},
  {rooms:[{id:99,wall:1}]},{remove:[cat,cat]},{remove:[cat],move:[[cat,cx,cy,0]]},
  {move:[[lamp,cx,cy,0]]},{add:[['cat',x,y,0]]},{add:[['cat',-1,0,0]]},
  {add:[['cat',1.5,0,0]]},{add:[['constructor',1,1,0]]},{add:[['cat',0,0,4]]},
  {add:[['bed',p.w-1,p.h-1,0]]}]) {
  assert.equal(validatePatch(p,bad),false)
  assert.equal(applyPatch(p,bad),null)
}
// Seal a corridor without covering either door.
const r=p.rooms.find(a=>a.kind==='corridor')
assert.equal(validatePatch(p,{add:[['bench',r.x,r.y+1,0]]}),false)
assert.equal(JSON.stringify(p),original)

// Canvas API smoke test and cache reuse, including a phone-sized viewport.
let surfaces=0,images=0
globalThis.OffscreenCanvas=class {
  constructor(width,height) { surfaces++; this.width=width; this.height=height }
  getContext(){return ctx}
}
const ctx={canvas:{width:390,height:780},globalAlpha:1,save(){},restore(){},translate(){},scale(){},
  createRadialGradient(){return {addColorStop(){}}},fillRect(){},drawImage(){images++}}
for(const plan of [p,q,stairPlan(5)]) {
  const draw=plan===p || plan===q?drawFlat:drawStair
  draw(ctx,plan)
  const before=surfaces
  for(let i=0;i<60;i++) draw(ctx,plan,{night:i/59,snow:true,time:i/30})
  assert.equal(surfaces,before)
}
assert.ok(images>=183)
console.log('OK 1000 flats, stairs, shortest paths, patches, canvas cache')
