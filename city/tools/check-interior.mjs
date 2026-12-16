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
    if(r.kind==='kitchen') assert.ok(r.w*r.h>=40 && r.w*r.h<=72) // 10-18 m²: room for a table and guests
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
const series=['khrushchevka','panel9','stalinka','private']
for(let i=0;i<1000;i++) {
  const opts={series:series[i%4],rooms:i%3+1,floor:1+(i>>2)%2,levels:5,month:i%12+1}
  const p=flatPlan(i,opts)
  assert.deepEqual(p,flatPlan(i,opts))
  assert.equal(p.rooms.filter(r=>['living','bedroom'].includes(r.kind)).length,opts.rooms)
  assert.equal(p.rooms.some(r=>r.kind==='balcony'),opts.series!=='private' || opts.floor>1)
  for(const code of ['sofa','fridge','stove','kettle','tv','bath','wc','lamp','cat'])
    assert.ok(p.items.some(a=>a[0]===code),code+' seed '+i)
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
