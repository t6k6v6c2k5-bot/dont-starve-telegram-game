// Half-metre cells. Openings belong to the indicated edge of an inside cell.
// Item rotations are clockwise quarter turns. Height is in metres.
export const CATALOG = Object.fromEntries([
  ['unit','Стенка',5,1,2,'82553d','wall',280],
  ['rug','Ковёр на стене',3,1,1.7,'a33739','wall',65],
  ['sofa','Диван-книжка',4,2,.9,'4c8784','wall',155],
  ['china','Сервант',3,1,1.8,'925735','wall',135],
  ['fridge','Холодильник «Норд»',1,2,1.7,'e1e9da','corner',185],
  ['stove','Газовая плита',2,1,.85,'e6e4cc','wall',85],
  ['kettle','Чайник на тумбе',1,1,.8,'bf5945','wall',22],
  ['tv','Телевизор',2,1,1,'413c44','wall',120],
  ['heater','Обогреватель',2,1,.6,'ece1c6','wall',40],
  ['cat','Кот',1,1,.3,'e79746','center',10],
  ['tree','Декабрьская ёлка',2,2,1.7,'257451','corner',70],
  ['curtain','Шторы',2,1,2,'b96554','wall',32],
  ['light','Люстра',1,1,2.2,'ffcb68','center',38],
  ['lamp','Торшер',1,1,1.5,'ffc066','corner',25],
  ['bed','Кровать',3,4,.55,'688bb3','corner',145],
  ['closet','Шкаф',3,1,2,'996241','wall',130],
  ['washer','Стиральная машина',1,1,.8,'eceaea','wall',105],
  ['bath','Ванна',3,1,.55,'def4f3','wall',95],
  ['wc','Унитаз',1,1,.65,'f2f3ee','wall',45],
  ['sink','Раковина',1,1,.8,'d8edeb','wall',35],
  ['mirror','Зеркало',1,1,1.6,'98c6d9','wall',16],
  ['shoes','Обувница',2,1,.55,'ac714b','wall',28],
  ['hooks','Вешалка',1,1,1.7,'724635','wall',15],
  ['table','Кухонный стол',2,2,.75,'d8a15e','center',55],
  ['stool','Табуретка',1,1,.45,'ba7148','center',9],
  ['cactus','Кактус',1,1,.45,'548541','wall',8],
  ['ficus','Фикус',1,1,1.2,'528549','corner',19],
  ['weights','Гантели',1,1,.2,'596176','center',26],
  ['desk','Компьютерный стол',3,1,.8,'b48259','wall',105],
  ['chair','Кресло',2,2,.85,'b25c49','center',75],
  ['books','Книжный шкаф',2,1,1.8,'835138','wall',70],
  ['bench','Скамейка',2,1,.5,'b48354','wall',25],
  ['plant','Герань',1,1,.55,'729b51','wall',12],
  ['trunk','Сундук',2,1,.6,'93603e','corner',48],
  ['mail','Почтовые ящики',4,1,1.5,'53798a','wall',95],
  ['radiator','Батарея',3,1,.6,'e2dac8','wall',55],
].map(([code,name,w,h,height,color,place,price]) =>
  [code,{code,name,w,h,height,color:'#'+color,place,price}]))

function random(seed) {
  let n = 2166136261
  for (const c of String(seed)) n = Math.imul(n ^ c.charCodeAt(0),16777619)
  return max => {
    n = (Math.imul(n,1664525) + 1013904223) >>> 0
    return Math.floor(n / 4294967296 * max)
  }
}
const dx = [0,1,0,-1], dy = [-1,0,1,0], dirs = 'NESW'
const inside = (r,x,y) => x>=r.x && y>=r.y && x<r.x+r.w && y<r.y+r.h
const roomAt = (p,x,y) => p.rooms.find(r=>inside(r,x,y))
function size([code,,,rot]) {
  const f = CATALOG[code]
  return rot%2 ? [f.h,f.w] : [f.w,f.h]
}

// Row-major masks, NESW bits 1/2/4/8. Walls lie between cells.
function topology(p) {
  const {w,h} = p, edges = new Uint8Array(w*h), reserved = new Uint8Array(w*h)
  for (const r of p.rooms) for(let y=0;y<r.h;y++) for(let x=0;x<r.w;x++)
    edges[(r.y+y)*w+r.x+x] = (y?1:0)|(x+1<r.w?2:0)|(y+1<r.h?4:0)|(x?8:0)
  for (const [x,y,dir] of p.doors) {
    const d = dirs.indexOf(dir), i = y*w+x, j = i+dy[d]*w+dx[d]
    reserved[i] = 1
    if (roomAt(p,x+dx[d],y+dy[d])) {
      reserved[j] = 1
      edges[i] |= 1<<d
      edges[j] |= 1<<(d^2)
    }
  }
  return {edges,reserved,used:new Uint8Array(w*h),queue:new Int32Array(w*h),seen:new Uint8Array(w*h)}
}
function occupy(p,g,item,flag) {
  const [,x,y] = item, [a,b] = size(item)
  for(let v=y;v<y+b;v++) g.used.fill(flag,v*p.w+x,v*p.w+x+a)
}
function fits(p,g,item) {
  const [,x,y] = item, [a,b] = size(item), r = roomAt(p,x,y)
  if (!r || !inside(r,x+a-1,y+b-1)) return false
  for(let v=y;v<y+b;v++) for(let u=x;u<x+a;u++)
    if(g.used[v*p.w+u] || g.reserved[v*p.w+u]) return false
  return true
}
// Reject even isolated pockets within a room.
function connected(p,{edges,used,queue,seen}) {
  const [x,y] = p.doors[0], w = p.w
  seen.fill(0)
  queue[0] = y*w+x
  seen[queue[0]] = 1
  let tail = 1
  for(let k=0;k<tail;k++) {
    const i = queue[k]
    for(let d=0;d<4;d++) if(edges[i] & (1<<d)) {
      const j = i+dx[d]+dy[d]*w
      if(!seen[j] && !used[j]) { seen[j]=1; queue[tail++]=j }
    }
  }
  for(let i=0;i<edges.length;i++) if(edges[i] && !used[i] && !seen[i]) return false
  return true
}
export function walkGrid(p) {
  const g = topology(p)
  for(const item of p.items) occupy(p,g,item,1)
  const {edges,used} = g
  for(let i=0;i<edges.length;i++) {
    if(used[i]) edges[i]=0
    else for(let d=0;d<4;d++) if(used[i+dx[d]+dy[d]*p.w]) edges[i]&=~(1<<d)
  }
  return edges
}

// A* with Manhattan distance. Both endpoints are included.
export function pathIn(p,from,to) {
  const w=p.w, grid=walkGrid(p)
  function index([x,y]) {
    return Number.isInteger(x) && Number.isInteger(y) && roomAt(p,x,y) ? y*w+x : -1
  }
  const start=index(from), goal=index(to)
  if(!grid[start] || !grid[goal]) return []
  const cost=new Int32Array(grid.length).fill(1e9), prev=[], open=[start]
  cost[start]=0
  const score=i=>cost[i]+Math.abs(i%w-to[0])+Math.abs(Math.floor(i/w)-to[1])
  while(open.length) {
    let best=0
    for(let k=1;k<open.length;k++) if(score(open[k])<score(open[best])) best=k
    let i=open[best]
    open[best]=open[open.length-1]
    open.pop()
    if(i===goal) {
      const path=[]
      for(;i!==undefined;i=prev[i]) path.push([i%w,Math.floor(i/w)])
      return path.reverse()
    }
    for(let d=0;d<4;d++) if(grid[i] & (1<<d)) {
      const j=i+dx[d]+dy[d]*w
      if(cost[j]>cost[i]+1) {
        if(cost[j]===1e9) open.push(j)
        cost[j]=cost[i]+1
        prev[j]=i
      }
    }
  }
  return []
}

const FACING=new Set(['sofa','tv','stove','sink','fridge','closet','unit','books','desk','washer','chair','china'])
// the cells right in front of a piece with a front: kept clear (a TV is watched, a wardrobe opened, a stove cooked at)
function frontCells(item) {
  const [,x,y,rot]=item, [a,b]=size(item), out=[]
  if(rot===0) for(let u=x;u<x+a;u++) out.push([u,y+b])
  else if(rot===1) for(let v=y;v<y+b;v++) out.push([x+a,v])
  else if(rot===3) for(let v=y;v<y+b;v++) out.push([x-1,v])
  return out
}
// a living room as people set one up: the sofa along one side wall facing the TV on the other, the way between them
// clear, the armchair beside the sofa looking the same way. Returns the codes placed
function livingRoom(p,g,r,rng,legacy=false) {
  if(r.w<5 || r.h<4) return []
  const reserve=(cells,v)=>{ for(const [u,w] of cells) if(inside(r,u,w)) g.reserved[w*p.w+u]=v }
  const ys=[]; for(let y=r.y;y<=r.y+r.h-4;y++) ys.push(y)
  ys.sort((a,b)=>Math.abs(a-(r.y+r.h/2-2))-Math.abs(b-(r.y+r.h/2-2)))
  for(const side of rng(2)?[0,1]:[1,0]) for(const sy of ys) {
    if(r.y>0 && sy-r.y<1) continue // the low-cut wall behind
    const sofa=['sofa',side?r.x+r.w-2:r.x,sy,side?3:1], tv=['tv',side?r.x:r.x+r.w-1,sy+1,side?1:3]
    if(!fits(p,g,sofa) || !fits(p,g,tv)) continue
    occupy(p,g,sofa,1); occupy(p,g,tv,1)
    if(!connected(p,g)) { occupy(p,g,sofa,0); occupy(p,g,tv,0); continue }
    p.items.push(sofa,tv)
    const way=[], u0=side?r.x+1:r.x+2, u1=side?r.x+r.w-3:r.x+r.w-2 // the floor between the sofa and the TV stays clear
    for(let u=u0;u<=u1;u++) for(let v=sy+1;v<sy+3;v++) way.push([u,v])
    reserve(way,1)
    const placed=['sofa','tv']
    for(const cy of [sy+4,sy-2]) { // the armchair beside the sofa, the same way round
      const ch=['chair',side?r.x+r.w-2:r.x,cy,side?3:1]
      if(!fits(p,g,ch) || (!legacy || r.y>0) && cy-r.y<1) continue
      occupy(p,g,ch,1); if(connected(p,g)) { p.items.push(ch); placed.push('chair'); break } occupy(p,g,ch,0)
    }
    return placed
  }
  return []
}
function originalFurnish(p,rng,month) {
  const g=topology(p)
  const choices={
    hall:'shoes hooks mirror', kitchen:'fridge stove kettle sink table',
    bath:'bath sink '+(p.rooms.some(a=>a.kind==='toilet')?'washer':'wc washer'),
    toilet:'wc', living:'sofa tv chair lamp unit rug books cat '+(month===12?'tree':'ficus')+' plant',
    bedroom:'bed closet desk lamp '+(rng(2)?'books':'weights')+' plant',
    balcony:'cactus '+(rng(2)?'plant':'bench')
  }
  for(const r of p.rooms) {
    if(r.kind==='corridor') continue
    const done=r.kind==='living'?livingRoom(p,g,r,rng,true):[]
    for(const code of choices[r.kind].split(' ')) {
      if(done.includes(code)) continue
      if(r.kind==='living' && code==='chair' && done.length) continue // no armchair beside the sofa: none stood in the middle
      const f=CATALOG[code], candidates=[]
      const turn=f.w!==f.h && !['sofa','tv','desk','stove'].includes(code)
      for(let rot=0;rot<(turn?2:1);rot++) {
        const [a,b]=size([code,0,0,rot])
        for(let y=r.y;y<=r.y+r.h-b;y++) for(let x=r.x;x<=r.x+r.w-a;x++) {
          const side=x===r.x || x+a===r.x+r.w, end=y===r.y || y+b===r.y+r.h
          if(f.place!=='center' && !(side || end)) continue
          if(f.place==='wall' && a!==b && !(a>b?end:side)) continue // a long piece stands with its back to a wall, not its end
          // the walls between rooms are cut low: a tall piece against one would stand up into the room behind it
          // (a coat rack in front of the sofa), so tall things go to the back wall or a side wall
          if(r.y>0 && f.height>.55 && f.height*1.6>y-r.y+.6) continue
          // an armchair keeps a step clear of the sofa or bed behind it, as people leave room to get by
          if(code==='chair' && p.items.some(o=>(o[0]==='sofa'||o[0]==='bed') && (()=>{const [oa,ob]=size(o); return o[2]+ob>=y-1 && o[2]<y+b && o[1]<x+a+1 && o[1]+oa>x-1})())) continue
          // a piece with a front (drawn facing us) does not stand at the near wall: it would turn its back on the room
          if(rot===0 && FACING.has(code) && y+b===r.y+r.h && y!==r.y && r.h>2) continue
          // a bed stands with its head (the pillows) against a wall: the back wall, or the left one when turned
          if(code==='bed' && !(rot===0 ? y===r.y : x===r.x)) continue
          // a rug hangs on a papered wall: the back wall of the flat, never on a low-cut one or the floor
          if((code==='rug' || code==='curtain') && !(rot===0 && y===r.y && r.y===0)) continue
          const item=[code,x,y,rot]
          if(!fits(p,g,item)) continue
          // nothing stands in front of a TV, a wardrobe or a stove, and a piece with a front needs room before it
          if(p.items.some(o=>FACING.has(o[0]) && frontCells(o).some(([u,v])=>u>=x && u<x+a && v>=y && v<y+b))) continue
          if(FACING.has(code) && frontCells(item).some(([u,v])=>!inside(r,u,v) || g.used[v*p.w+u])) continue
          if(p.windows.some(([u,v])=>x<u+2 && x+a>u && y-v+0.8<f.height*1.6)) continue
          const bonus=f.place==='corner' && side && end ? 100 : f.place==='center' && !side && !end ? 75 : 0
          const rear=f.height>1 && y===r.y?55:0
          const aligned=f.place==='wall' && (a>b && end || a<b && side)?80:0
          candidates.push([rng(100)+bonus+rear+aligned,item])
        }
      }
      candidates.sort((a,b)=>b[0]-a[0])
      for(const [,item] of candidates) {
        occupy(p,g,item,1)
        if(connected(p,g)) { p.items.push(item); break }
        occupy(p,g,item,0)
      }
    }
  }
  stools(p,g)
}
// stools on the free sides of the kitchen table, so two or three can sit over a cup of coffee
function stools(p,g) {
  const t=p.items.find(a=>a[0]==='table'); if(!t) return
  const [a,b]=size(t), spots=[[t[1]-1,t[2]],[t[1]+a,t[2]+b-1],[t[1],t[2]+b],[t[1]+a-1,t[2]+b],[t[1],t[2]-1],[t[1]+a,t[2]]]
  let n=0
  for(const [x,y] of spots) {
    if(n>=3) break
    const item=['stool',x,y,0]
    if(!fits(p,g,item)) continue
    if(p.items.some(o=>FACING.has(o[0]) && frontCells(o).some(([u,v])=>u===x && v===y))) continue // the stove, fridge and sink keep room to stand at
    occupy(p,g,item,1)
    if(connected(p,g)) { p.items.push(item); n++ } else occupy(p,g,item,0)
  }
}
function room(p,kind,x,y,w,h,floor,wall) {
  p.rooms.push({id:p.rooms.length,kind,x,y,w,h,floor,wall})
}
// All three footprints face the wallpapered facade at y=0. Work in half-metres,
// mirror the whole plan (including the side-facing sprites) for the other hand.
export function flatPlan(seed,opts={}) {
  const {rooms=1,series='khrushchevka',floor=1,levels=floor,month=0,layout=2}=opts
  if(layout===1) return originalPlan(seed,opts)
  const rng=random(seed), n=Math.max(1,Math.min(3,rooms|0))
  const tower=['panel9','1-KG','1-КГ'].includes(series)
  const compact=['khrushchevka','private'].includes(series)
  const balcony=series!=='private' || Math.min(floor,levels)>1
  const p={w:0,h:0,rooms:[],doors:[],windows:[],items:[]}
  const paper=rng(6)
  function add(kind,x,y,w,h,floor=1,wall=paper) {
    room(p,kind,x,y,w,h,floor,wall)
    p.w=Math.max(p.w,x+w)
    p.h=Math.max(p.h,y+h)
  }
  function bedroom(x,w,h) {
    add('bedroom',x,0,w,h,rng(2),rng(6))
    p.windows.push([x+w-3,0,'N'])
  }
  // In a walk-through flat the far bedroom opens off the living room.
  // In the later blocks the bedrooms flank the entrance and service rooms.
  const left=n===3 || n===2 && !compact && !tower ? 5+rng(2) : 0
  const right=n===3 || n===2 && (compact || tower) ? 5+rng(2) : 0
  const k=compact || tower?6:7, x=left+k
  const wide=series==='87' || series==='cheshka' || series==='stalinka'
  const kh=tower?6:compact || series==='1-464'?4:wide?5:4+rng(2)
  const w=(tower?9:compact?6:right?8:7)+rng(2)
  const depth=kh+4, h=depth+3
  const lh=tower?7:!compact && right?depth:h
  if(tower) {
    // 1-KG: cross passage between the kitchen and the two wet rooms.
    // The entrance is recessed beside a pantry, off the long axis of the flat.
    add('hall',x,7,w,3)
    add('corridor',left,6,6,2)
    add('bath',left,8,4,4,2,4)
    add('toilet',left+4,8,2,4,2,4)
    add('pantry',x,10,3,2)
    p.doors.push([x+4,9,'S'],[x,7,'W'],[left+4,6,'N'],[left+2,8,'N'],[left+5,8,'N'],[x+2,10,'N'],[x+3+rng(3),7,'N'])
    if(left) { bedroom(0,left,12); p.doors.push([left,6,'W']) }
    if(right) {
      bedroom(x+w,right,10)
      p.doors.push([x+w,8,'W'])
      add('balcony',x+w,10,right,2,2,4)
      p.doors.push([x+w+right-2,10,'N'])
    } else {
      add('balcony',x+w,1,2,6,2,4)
      p.doors.push([x+w,6,'W'])
    }
  } else {
    // The kitchen is reached past the bathroom. In 1-464/87 the hall
    // continues under the living room to reach the third room independently.
    const split=!compact, through=split && right, hall=left || 2
    add('hall',hall,depth,x-hall+(through?w:0),3)
    p.doors.push([x-2,h-1,'S'])
    add('bath',left,kh,split?3:4,4,2,4)
    if(split) {
      add('toilet',left+3,kh,2,4,2,4)
      p.doors.push([left+4,depth,'N'])
    }
    add('corridor',x-2,kh,2,4)
    p.doors.push([x-2,kh,'N'],[x-2,depth,'N'],[left+(split?1:2),depth,'N'])
    if(left) {
      bedroom(0,left,h)
      p.doors.push([left,depth+1,'W'])
      add('pantry',0,h,3,2)
      p.doors.push([2,h,'N'])
    } else {
      add('pantry',0,depth,2,3)
      p.doors.push([2,depth+1,'W'])
    }
    p.doors.push(through?[x+2+rng(w-4),depth,'N']:[x,depth+1,'W'])
    if(right) {
      bedroom(x+w,right,h-1)
      p.doors.push([x+w,depth,'W'])
    }
    if(balcony) {
      const bx=through?x+w:x, by=through?h-1:h, bw=through?right:compact?5:w
      add('balcony',bx,by,bw,2,2,4)
      p.doors.push([bx+1+rng(bw-2),by,'N'])
    }
  }
  add('kitchen',left,0,k,kh,1,rng(6))
  add('living',x,0,w,lh,series==='stalinka'?0:rng(2),rng(6))
  p.windows.push([left+3,0,'N'],[x+1+rng(w-3),0,'N'])
  furnishPlan(p,rng,month)
  if(rng(2)) {
    for(const r of p.rooms) r.x=p.w-r.x-r.w
    for(const a of p.windows) a[0]=p.w-a[0]-2
    for(const a of p.doors) {
      a[0]=p.w-a[0]-1
      if(a[2]==='W') a[2]='E'
    }
    for(const a of p.items) {
      a[1]=p.w-a[1]-size(a)[0]
      if(a[3]%2) a[3]=4-a[3]
    }
  }
  return p
}

function furnishPlan(p,rng,month) {
  const g=topology(p), split=p.rooms.some(a=>a.kind==='toilet')
  for(const r of p.rooms) {
    const {w,h}=r
    // Keep approaches free for later placements. A door may be used
    // as an approach, but no piece may split off a pocket of floor.
    function put(code,u,v,rot=0) {
      const item=[code,r.x+u,r.y+v,rot], [a,b]=size(item)
      if(u<0 || v<0 || u+a>w || v+b>h || !fits(p,g,item)) return false
      const front=FACING.has(code) || code==='wc' || code==='kettle'?frontCells(item):[]
      if(front.some(([x,y])=>!inside(r,x,y) || g.used[y*p.w+x])) return false
      const z=CATALOG[code].height*1.6
      if(r.y && z>v+0.4 || p.windows.some(([x])=>item[1]<x+2 && item[1]+a>x && z>item[2]+0.75)) return false
      // Leave room for the window frame and keep tall decorations out of
      // the projected outline of the TV and seats behind them.
      if(code==='rug' && p.windows.some(([x])=>item[1]<=x+2 && item[1]+a>=x)) return false
      if(r.kind==='living' && z>1 && v>0)
        for(let x=item[1];x<item[1]+a;x++) for(let y=item[2]-1;y>item[2]-z;y--)
          if(g.used[y*p.w+x]) return false
      occupy(p,g,item,1)
      if(!connected(p,g)) { occupy(p,g,item,0); return false }
      for(const [x,y] of front) g.reserved[y*p.w+x]=1
      p.items.push(item)
      return true
    }
    switch(r.kind) {
      case 'kitchen':
        put('stove',0,0)
        put('sink',2,0)
        put('fridge',w-1,0)
        put('kettle',w-1,h-1,3)
        put('table',0,h-2)
        put('stool',2,h-2)
        if(h>4) put('stool',1,h-3)
        break
      case 'bath':
        put('bath',0,1,1)
        put('sink',w-1,1,3)
        put(split?'washer':'wc',w-1,3,3)
        break
      case 'corridor':
        if(!split) put('washer',1,2,3)
        break
      case 'toilet':
        put('wc',0,1,1)
        break
      case 'pantry':
        put('trunk',0,h-1)
        break
      case 'hall':
        put('shoes',w-2,h-1) || put('shoes',0,h-1)
        break
      case 'bedroom':
        if(w===5 || rng(2)) put('bed',0,2,1)
        else put('bed',0,0)
        if(!put('closet',w-1,6,3)) put('closet',w-1,7,3)
        put('lamp',w-1,0)
        if(!put('desk',0,6,1)) put('desk',0,5,1)
        if(rng(2)) put('weights',w-2,h-2)
        put('plant',w-1,h-1)
        break
      case 'living':
        livingRoom(p,g,r,rng)
        for(const it of p.items) if(it[0]==='sofa'||it[0]==='chair'||it[0]==='tv')
          for(const [x,y] of frontCells(it)) g.reserved[y*p.w+x]=1
        if(!(rng(2) && (put('unit',0,0) || put('unit',w-5,0))) &&
           !put('rug',0,0) && !put('rug',w-3,0)) {
          if(!put('books',0,0)) put('books',w-2,0)
        }
        if(!put('lamp',0,0)) put('lamp',w-1,0)
        if(month===12) {
          if(!put('tree',w-2,h-2)) put('tree',0,h-2)
        } else if(!put('ficus',w-1,h-1)) put('ficus',0,h-1)
        for(let v=h-2;v>=0;v--) if(put('cat',Math.floor(w/2),v)) break
        break
      case 'balcony':
        put('cactus',w-1,h-1)
        put('plant',0,h-1)
        break
    }
  }
}

// Frozen for saved edits: both item indices and absolute coordinates belong to this generator.
function originalPlan(seed,{rooms=1,series='khrushchevka',floor=1,levels=floor,month=0}={}) {
  const rng=random(seed), n=Math.max(1,Math.min(3,rooms|0))
  const small=series==='khrushchevka', grand=series==='stalinka'
  const split=series==='panel9' || grand || (!small && rng(2))
  // roomy enough to live in: a 3.5-4 m kitchen with a table for guests, 5 m deep rooms, a 5 m living room
  const k=split?9:8, depth=grand?12:10, kitchen=small?6:7
  const balcony=series!=='private' || Math.min(floor,levels)>1
  const widths=[grand?12:10,grand?9:8,grand?9:8].slice(0,n)
  const w=k+widths.reduce((a,b)=>a+b), h=depth+2, last=widths[n-1], hall=w-last
  const p={w,h:h+(balcony?2:0),rooms:[],doors:[[k-1,h-1,'S']],windows:[],items:[]}
  room(p,'hall',0,depth,hall,2,1,rng(6))
  room(p,'kitchen',0,0,k,kitchen,1,rng(6))
  p.windows.push([1+rng(k-3),0,'N'])
  // Kitchen access runs along the side of the bathroom.
  room(p,'bath',0,kitchen,k-(split?4:2),depth-kitchen,2,4)
  p.doors.push([1,depth,'N'])
  if(split) {
    room(p,'toilet',k-4,kitchen,2,depth-kitchen,2,4)
    p.doors.push([k-3,depth,'N'])
  }
  room(p,'corridor',k-2,kitchen,2,depth-kitchen,1,p.rooms[0].wall)
  p.doors.push([k-1,depth,'N'],[k-1,kitchen,'N'])
  let x=k
  for(let i=0;i<n;i++) {
    const a=widths[i], final=i===n-1
    room(p,i?'bedroom':'living',x,0,a,final?h:depth,grand?0:rng(2),rng(6))
    p.windows.push([x+1+rng(a-3),0,'N'])
    p.doors.push(final?[x,depth,'W']:[x+rng(a-1),depth,'N'])
    x+=a
  }
  if(balcony) {
    room(p,'balcony',w-last+2,h,last-2,2,2,4)
    p.doors.push([w-2,h,'N'])
  }
  originalFurnish(p,rng,month)
  return p
}

export function stairPlan(seed,{levels=5}={}) {
  const rng=random(seed), count=levels>5?4:3
  const p={w:16,h:16,rooms:[],doors:[[8,15,'S']],windows:[[7,0,'N']],items:[]}
  room(p,'entry',0,11,16,5,2,3)
  room(p,'stairs',5,6,6,5,2,3)
  room(p,'landing',0,0,16,6,2,3)
  p.doors.push([9,11,'N'],[9,6,'N'])
  for(let i=0;i<count;i++) p.doors.push([1+i*4,0,'N'])
  p.items.push(['mail',1,11,0],['radiator',6,0,0],['light',11+rng(3),12,0])
  return p
}

const record=o=>o && typeof o==='object' && !Array.isArray(o)
const keys=(o,allowed)=>record(o) && Object.keys(o).every(k=>allowed.includes(k))
const range=(n,max)=>Number.isInteger(n) && n>=0 && n<max
const tuple=(a,n)=>Array.isArray(a) && a.length===n
// Atomic patch. Indices refer to the original items, coordinates are global.
// {rooms:[{id,wall?,floor?}], remove:[index], move:[[index,x,y,rot]], add:[[code,x,y,rot]]}
export function applyPatch(p,patch) {
  if(!keys(patch,['rooms','remove','move','add','legacy']) ||
    Object.hasOwn(patch,'legacy') && patch.legacy!==true) return null
  const {rooms=[],remove=[],move=[],add=[]}=patch
  if(![rooms,remove,move,add].every(Array.isArray) || rooms.length>p.rooms.length ||
    remove.length+move.length>p.items.length || add.length>p.w*p.h) return null
  const q={...p,rooms:p.rooms.map(r=>({...r})),items:p.items.map(a=>a.slice())}
  const edited=new Set()
  for(const change of rooms) {
    if(!keys(change,['id','wall','floor']) || !range(change.id,q.rooms.length) || edited.has(change.id)) return null
    edited.add(change.id)
    for(const key of ['wall','floor']) if(Object.hasOwn(change,key)) {
      if(!range(change[key],key==='wall'?6:3)) return null
      q.rooms[change.id][key]=change[key]
    }
  }
  edited.clear()
  for(const i of remove) {
    if(!range(i,q.items.length) || edited.has(i)) return null
    edited.add(i)
    q.items[i]=null
  }
  for(const a of move) {
    if(!tuple(a,4) || !range(a[0],q.items.length) || edited.has(a[0])) return null
    const [i,x,y,rot]=a
    edited.add(i)
    q.items[i]=[q.items[i][0],x,y,rot]
  }
  q.items=q.items.filter(Boolean)
  for(const item of add) {
    if(!tuple(item,4)) return null
    q.items.push(item.slice())
  }
  const g=topology(q)
  for(const item of q.items) {
    const [code,x,y,rot]=item
    if(typeof code!=='string' || !Object.hasOwn(CATALOG,code) || !range(x,p.w) ||
      !range(y,p.h) || !range(rot,4) || !fits(q,g,item)) return null
    occupy(q,g,item,1)
  }
  return connected(q,g)?q:null
}
export const validatePatch=(p,patch)=>applyPatch(p,patch)!==null

// Pixel coordinates in the cached scene. Positive z projects towards the back.
const S=14, top=64, ink='#392e38', trim='#ffe4b0', cache=new WeakMap()
const papers=['#d39880','#94af95','#dec084','#77a5a1','#9eb6c6','#bd98a3']
function rect(c,x,y,w,h,color) {
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
function shade(color,k) {
  return 'rgb('+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(color.slice(i,i+2),16)*k))).join(',')+')'
}
function surface(w,h) {
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  return canvas
}
function architecture(c,p) {
  const rng=random(55)
  for(const r of p.rooms) {
    const X=r.x*S,Y=r.y*S,W=r.w*S,H=r.h*S
    rect(c,X,Y,W,H+5,ink)
    const fl=roomPic('floor'+r.floor)
    if(fl && r.kind!=='stairs') { c.fillStyle=c.createPattern(fl,'repeat'); c.fillRect(X,Y,W,H) } // drawn boards, linoleum, tiles (assets/px/room)
    else for(let y=0;y<H;y+=6) for(let x=0;x<W;x+=6) {
      const base=['#bf8658','#cfab77','#a1bdba'][r.floor]
      rect(c,X+x,Y+y,6,6,shade(base,.96+rng(10)/100))
      if(r.floor===0) {
        rect(c,X+x,Y+y,6,1,'#86593777')
        if((x/6+y/6)%4===0) rect(c,X+x,Y+y,1,6,'#87532e77')
        rect(c,X+x,Y+y+2,4,1,'#ffda9a55')
      } else if(r.floor===2) {
        rect(c,X+x,Y+y,6,1,'#faffef88')
        rect(c,X+x,Y+y,1,6,'#faffef88')
      } else if((x+y)%12===0) rect(c,X+x+2,Y+y+2,2,2,'#99653955')
    }
    if(r.kind==='stairs') for(let y=0;y<H;y+=6) {
      rect(c,X,Y+y,W,4,'#d5c9b4')
      rect(c,X,Y+y+4,W,2,'#6b6666')
    }
    if(!Y || r.kind==='entry') {
      const a=Y-(Y?29:52), color=papers[r.wall], pp=roomPic('paper'+r.wall)
      if(pp) { // drawn wallpaper with its skirting board, repeated along the wall; the short entry wall takes its bottom
        for(let x=X;x<X+W;x+=56) { const w=Math.min(56,X+W-x); c.drawImage(pp,0,52-(Y-a),w,Y-a,x,a,w,Y-a) }
        rect(c,X,Y,W,4,'#48292135')
        continue
      }
      rect(c,X,a,W,Y-a,ink)
      rect(c,X+1,a+2,W-2,Y-a-5,color)
      for(let x=X+4;x<X+W-2;x+=8) {
        rect(c,x,a+2,1,Y-a-5,'#fff6d629')
        for(let y=a+6;y<Y-5;y+=9) {
          rect(c,x-1,y,3,1,'#613b372d')
          rect(c,x,y-1,1,3,'#613b372d')
        }
      }
      rect(c,X,Y-4,W,1,trim)
      rect(c,X,Y,W,4,'#48292135')
    }
  }
  for(const [x,y] of p.windows) {
    const X=x*S,Y=y*S-43, wp=roomPic('window')
    if(wp) { c.drawImage(wp,X-3,Y-2); continue }
    rect(c,X-3,Y-2,30,35,ink)
    rect(c,X-2,Y-1,28,33,'#ffefd0')
    rect(c,X,Y+1,24,28,'#8cd8ed')
    for(let u=0;u<24;u+=4) {
      const h=5+rng(9)
      rect(c,X+u,Y+29-h,4,h,'#6884a0')
      for(let j=0;j<h-2;j+=4) rect(c,X+u+1,Y+30-h+j,2,2,'#ffe4a7')
    }
    rect(c,X+11,Y,2,30,'#ffefd0')
    rect(c,X,Y+9,24,2,'#ffefd0')
    rect(c,X-4,Y+31,32,2,trim)
  }
  for(const [x,y,d] of p.doors) if(!y && d==='N') {
    const X=x*S-4, metal=x%8===5
    rect(c,X-2,-44,24,44,ink)
    rect(c,X,-42,20,41,metal?'#526073':'#803e31')
    if(metal) for(let j=-40;j<-4;j+=18) rect(c,X+3,j,14,15,'#414757')
    else for(let j=-39;j<-3;j+=5) for(let i=2;i<19;i+=5) rect(c,X+i,j,1,1,'#d69061')
    rect(c,X+9,-31,2,2,trim)
    rect(c,X+14,-20,5,2,trim)
  }
}
function partition(c,p) {
  for(const r of p.rooms) for(let d=0;d<4;d++) {
    const vertical=d%2
    for(let i=0;i<(vertical?r.h:r.w);i++) {
      const x=r.x+(vertical?(d===1?r.w-1:0):i),y=r.y+(vertical?i:(d===2?r.h-1:0))
      const u=x+dx[d],v=y+dy[d], other=roomAt(p,u,v)
      if(!d && (!y || r.kind==='entry' && !other)) continue
      if(other && (d===1 || d===2)) continue
      const X=(x+(d===1?1:0))*S,Y=(y+(d===2?1:0))*S
      const pic=n=>roomPic(n+(vertical?'_v':'_h'))
      if(p.doors.some(([a,b,s])=>a===x && b===y && s===dirs[d] || a===u && b===v && s===dirs[d^2])) {
        if(pic('door')) { c.drawImage(pic('door'),X-(vertical?2:0),Y-2); continue }
        rect(c,X-(vertical?2:0),Y-2,vertical?4:S,vertical?S:3,'#f2ce86')
      } else if(pic('wall')) c.drawImage(pic('wall'),X-(vertical?2:0),Y-(vertical?4:5))
      else if(vertical) {
        rect(c,X-2,Y-4,4,S+4,ink)
        rect(c,X-1,Y-4,2,S,papers[r.wall])
      } else {
        rect(c,X,Y-5,S,6,ink)
        rect(c,X,Y-4,S,2,papers[r.wall])
      }
    }
  }
}

// Drawn furniture (assets/px/furn/, 14 px a cell, see .ai/tasks/px-furniture.md): <code>.png faces us, <code>_r1.png
// stands at a left wall (rot 3: mirrored); the procedural drawing below stays for anything without a picture
const FURN={meta:null,img:new Map(),room:new Map(),v:0,p:null}
const roomPic=n=>FURN.room.get(n)
export function loadFurn(v='',base='assets/px/furn/') {
  if(FURN.p) return FURN.p
  const rb=base.replace(/furn\/$/,'room/') // the floors, wallpapers, windows and wall cuts (assets/px/room)
  const rooms=fetch(rb+'meta.json'+v).then(r=>r.ok?r.json():null).then(m=>m?Promise.all(Object.keys(m.files||{}).map(f=>new Promise(res=>{const i=new Image(); i.onload=()=>{FURN.room.set(f.replace(/\.png$/,''),i); res()}; i.onerror=()=>res(); i.src=rb+f+v}))):null).catch(()=>null)
  FURN.p=fetch(base+'meta.json'+v).then(r=>r.ok?r.json():null).then(m=>{
    if(!m) return false
    const one=f=>new Promise(res=>{const i=new Image(); i.onload=()=>{FURN.img.set(f,i); res()}; i.onerror=()=>res(); i.src=base+f+'.png'+v})
    return Promise.all([rooms,...Object.keys(m.items||{}).flatMap(k=>[one(k),one(k+'_r1')])]).then(()=>{FURN.meta=m; FURN.v++; return true})
  }).catch(()=>false)
  return FURN.p
}
export const furnVersion=()=>FURN.v
// a spot of a drawn piece (meta spots: tv screen, desk screen, stove burner, table top, bed blanket, light), in the
// flat's units, or null
export function furnSpot(item,name) {
  const m=FURN.meta&&FURN.meta.items[item[0]], sp=m&&m.spots&&m.spots[name]
  if(!sp||(item[3]||0)%2||!FURN.img.get(item[0])) return null
  const Z=FURN.img.get(item[0]).height-CATALOG[item[0]].h*S, X=item[1]*S, Y=item[2]*S-Z
  return {x:X+sp.x,y:Y+sp.y,w:sp.w||0,h:sp.h||0}
}
// the drawn picture of a piece and where it goes, or null (for redrawing a part of it: the blanket over a sleeper)
export function furnPic(item) {
  if(!FURN.meta) return null
  const [code,x,y,rot=0]=item, odd=rot%2, [a,b]=size(item), f=CATALOG[code]
  const pic=FURN.img.get(odd?code+'_r1':code)||(odd&&f.w===f.h?FURN.img.get(code):null)
  return pic?{pic,x:x*S,y:y*S-(pic.height-b*S),flip:rot===3,w:a*S}:null
}
function drawnPiece(c,item) {
  const P=furnPic(item); if(!P) return false
  c.save(); c.imageSmoothingEnabled=false
  if(P.flip) { c.translate(P.x*2+P.w,0); c.scale(-1,1) }
  c.drawImage(P.pic,P.x,P.y)
  c.restore()
  return true
}
function furniture(c,item,fx) {
  const [code,x,y]=item,[a,b]=size(item), f=CATALOG[code]
  if(drawnPiece(c,item)) {
    rect(c,x*S+2,y*S+3,a*S-2,b*S-2,'#38213440') // its shadow, under the picture's own
    if(code==='light'||code==='lamp') { const L=furnSpot(item,'light'); if(L) fx.push({kind:'lamp',x:L.x,y:L.y,cx:x,cy:y}) }
    return
  }
  const w=a*S-2,h=b*S-2,z=Math.round(f.height*S*2*.8),m=w>>1,n=h>>1
  const color=f.color, dark=shade(color,.67), pale=shade(color,1.24)
  const X=x*S+1,Y=y*S+1
  c.save()
  c.translate(X,Y)
  const R=(x,y,w,h,k)=>rect(c,x,y,w,h,k)
  const effect=(kind,u,v)=>fx.push({kind,x:X+u,y:Y+v})
  function box(x,y,w,h,z,k) {
    R(x,y-z,w,h+z,ink)
    R(x+1,y-z+1,w-2,h+z-2,shade(k,.75))
    R(x+1,y-z+1,w-2,h-1,k)
    R(x+1,y-z+1,w-2,1,shade(k,1.25))
  }
  R(1,2,w+1,h,'#38213452')
  switch(code) {
    case 'cat':
      R(0,3,10,5,color); R(1,-2,7,7,color)
      R(1,-4,2,2,color); R(6,-4,2,2,color)
      R(2,0,1,2,ink); R(6,0,1,2,ink); R(9,1,2,6,dark)
      break
    case 'tree': case 'ficus': case 'plant': case 'cactus':
      box(m-4,n,8,5,6,'#bb633c')
      R(m-1,n-z,2,z-4,dark)
      for(let i=0;i<z-5;i+=3) {
        const t=code==='tree'?2+Math.floor(i/4):2+i%4
        R(m-t,n-z+i,t*2,4,i%2?color:dark)
        R(m-t+1,n-z+i,2,2,code==='tree' || code==='plant'?'#ffbc59':pale)
      }
      break
    case 'light': case 'lamp':
      if(code==='lamp') { R(1,5,8,3,ink); R(4,-z+8,2,z,ink) }
      else R(4,-z-6,2,10,ink)
      R(1,-z+4,8,7,color); R(-1,-z+8,12,4,trim)
      effect('lamp',5,-z+10)
      break
    case 'sofa': case 'chair': case 'bed':
      box(0,0,w,h,6,dark)
      if(code==='bed') {
        R(2,-5,w-4,h-2,color); R(3,-4,w-6,8,'#fff5dc')
        R(2,6,w-4,3,pale)
        for(let i=9;i<h-7;i+=6) R(3,i,w-6,1,pale)
      } else {
        R(2,-z,w-4,z+1,color); R(2,-z,w-4,2,pale)
        R(3,1,w-6,h-8,pale); R(m,1,1,h-8,dark)
        box(0,2,4,h-2,10,color); box(w-4,2,4,h-2,10,color)
        R(5,-5,7,8,'#e5ab64')
      }
      break
    case 'bath': case 'sink': case 'wc':
      box(0,0,w,h,z,color)
      R(2,2-z,w-4,h-4,'#74979e'); R(3,3-z,w-6,h-6,'#badcda')
      R(m-1,-z-1,2,5,ink)
      if(code==='wc') R(1,-z-3,w-2,6,color)
      break
    case 'table': case 'desk': case 'stool':
      R(1,0,2,h,dark); R(w-3,0,2,h,dark)
      box(0,2-z,w,h,2,color)
      if(code==='desk') { R(m-5,-z-5,11,9,ink); R(m-4,-z-4,9,6,'#80c6c5') }
      break
    case 'weights':
      R(0,3,w,2,ink); R(0,0,3,8,color); R(w-3,0,3,8,color)
      break
    case 'hooks':
      R(4,-z,2,z+5,ink); R(0,-z+3,10,2,ink); R(1,-z+5,5,19,'#4a6375')
      break
    default:
      box(0,0,w,h,z,color)
      if(code==='tv') {
        R(2,h-z+2,w-4,z-5,'#83c7d6')
        effect('tv',m,h-z+6)
      } else if(code==='kettle') {
        R(0,-z,10,8,ink); R(1,-z-3,7,10,'#e9eee4'); R(2,-z-5,5,2,ink)
        effect('steam',1,-z-5)
      } else if(code==='stove') {
        for(const i of [m/2,m*1.5]) for(const j of [n/2,n*1.5]) R(i-2,j-2-z,4,4,ink)
        R(2,h-z+4,w-4,z-6,ink)
      } else if(code==='washer') {
        R(1,h-11,8,8,ink); R(2,h-10,6,6,'#7195a6')
      } else if(code==='fridge') {
        R(0,h-z+10,w,1,dark); R(2,h-z+12,1,7,ink)
      } else if(code==='radiator' || code==='heater' || code==='curtain') {
        for(let i=2;i<w;i+=3) R(i,h-z,1,z,dark)
      } else if(code==='mirror' || code==='rug') {
        R(2,h-z+1,w-4,z-4,trim); R(3,h-z+2,w-6,z-6,color)
        R(m-2,h-z/2,4,4,pale)
      } else {
        for(let j=h-z+1;j<h-4;j+=8) for(let i=2;i<w-4;i+=9) {
          R(i,j,7,6,code==='china'?'#85adb0':color)
          R(i+1,j+1,5,1,code==='mail'?ink:pale)
          if(code==='books' || code==='unit') {
            R(i+1,j,2,6,'#9bb8af'); R(i+4,j+1,2,5,'#d28b52')
          }
        }
      }
  }
  c.restore()
}

function bake(p) {
  const w=p.w*S+8,h=p.h*S+top+8
  const base=surface(w,h), c=base.getContext('2d'), fx=[]
  c.translate(4,top)
  architecture(c,p)
  const depth=a=>a[2]+size(a)[1]
  for(const item of p.items.slice().sort((a,b)=>depth(a)-depth(b))) furniture(c,item,fx)
  partition(c,p)
  const dusk=surface(w,h), d=dusk.getContext('2d')
  d.drawImage(base,0,0)
  d.globalCompositeOperation='source-atop'
  rect(d,0,0,w,h,'#131535ad')
  d.translate(4,top)
  const wn=roomPic('window_n')
  if(wn) { d.globalCompositeOperation='source-over'; for(const [x,y] of p.windows) d.drawImage(wn,x*S-3,y*S-45); d.globalCompositeOperation='source-atop' }
  else for(const [x,y] of p.windows) {
    rect(d,x*S,y*S-42,24,28,'#16244f99')
    for(let i=1;i<23;i+=4) rect(d,x*S+i,y*S-19-i%3,2,2,'#ffd78b')
  }
  for(const e of fx) if(e.kind==='lamp') {
    const glow=d.createRadialGradient(e.x,e.y,1,e.x,e.y,64)
    glow.addColorStop(0,'#fff5b3')
    glow.addColorStop(.15,'#ffbf6299')
    glow.addColorStop(1,'#ff993300')
    const R=e.cx!=null && p.rooms.find(r=>e.cx>=r.x && e.cx<r.x+r.w && e.cy>=r.y && e.cy<r.y+r.h)
    d.save()
    if(R) { d.beginPath(); d.rect(R.x*S,R.y*S-top,R.w*S,R.h*S+top); d.clip() } // the light stays in its room
    rect(d,e.x-64,e.y-64,128,128,glow)
    d.restore()
  }
  const result={base,dusk,fx,fv:FURN.v}
  cache.set(p,result)
  return result
}

// One piece of furniture alone (day and dusk), to draw again over a figure standing behind it: the flat is baked
// into one picture and the figures come after it. Its box in the flat's units (cell (0,0) at the origin).
export function itemSprite(p,item) {
  let scene=cache.get(p); if(!scene||scene.fv!==FURN.v) scene=bake(p)
  let sp=(scene.spr ||= new Map()).get(item)
  if(sp) return sp
  const [a,b]=size(item), z=Math.round(CATALOG[item[0]].height*S*2*.8)
  const x0=item[1]*S-8, y0=item[2]*S-z-48, w=a*S+16, h=b*S+z+56
  const day=surface(w,h), c=day.getContext('2d')
  c.translate(-x0,-y0); furniture(c,item,[])
  const dusk=surface(w,h), d=dusk.getContext('2d')
  d.drawImage(day,0,0); d.globalCompositeOperation='source-atop'; rect(d,0,0,w,h,'#131535ad')
  sp={day,dusk,x0,y0,w,h,front:(item[2]+b)*S,x1:(item[1]+a)*S}
  scene.spr.set(item,sp)
  return sp
}

// scale is pixels per metre, ox/oy locate cell (0,0). Time in seconds.
// Treat plans as immutable. applyPatch returns a new cache key.
const defaults={}
export function drawFlat(ctx,p,view=defaults,t=view.time??0) {
  let scene=cache.get(p); if(!scene||scene.fv!==FURN.v) scene=bake(p)
  const base=scene.base
  const s=view.scale>0?view.scale/(2*S):Math.min(ctx.canvas.width/base.width,ctx.canvas.height/base.height)
  const night=Math.max(0,Math.min(1,view.night||0))
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(view.ox??(ctx.canvas.width-base.width*s)/2+4*s,view.oy??(ctx.canvas.height-base.height*s)/2+top*s)
  ctx.scale(s,s)
  const alpha=ctx.globalAlpha
  ctx.drawImage(night===1?scene.dusk:base,-4,-top)
  if(night>0 && night<1) {
    ctx.globalAlpha=alpha*night
    ctx.drawImage(scene.dusk,-4,-top)
    ctx.globalAlpha=alpha
  }
  if(view.snow) for(let i=0;i<p.windows.length;i++) {
    const a=p.windows[i]
    for(let j=0;j<10;j++) rect(ctx,a[0]*S+2+(j*7+i)%20,a[1]*S-41+(t*10+j*17)%24,1,2,'#fff')
  }
  for(let i=0;i<scene.fx.length;i++) {
    const e=scene.fx[i]
    if(e.kind==='steam') for(let j=0;j<3;j++) {
      const v=(t*10+j*5)%15
      ctx.globalAlpha=alpha*(1-v/15)
      rect(ctx,e.x+Math.sin(v*.5)*2,e.y-v,2,3,'#fff7e3')
    }
    if(e.kind==='tv') {
      ctx.globalAlpha=alpha*(.45+.23*Math.sin(t*17))
      rect(ctx,e.x-3,e.y-3,6,9,'#96e9ff')
      rect(ctx,e.x-3,e.y-3+Math.floor(t*15)%8,6,1,'#fff')
    }
    ctx.globalAlpha=alpha
  }
  ctx.restore()
}
export const drawStair=drawFlat
