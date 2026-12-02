/* ======================= EP25 DOODLES (iDotMatrix 32x32 LED panel: Claude draws pixel art via DeskDot MCP) ======================= */
const CLAWD='#d97757', PANEL='#1b1d22', LEDOFF='#2c3038';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
const ROCKET=[
'..*.............',
'.......RR.......',
'......RRRR......',
'......WWWW....*.',
'.....WWBBWW.....',
'.....WBBBBW.....',
'.....WWBBWW.....',
'.....WWWWWW.....',
'.*...WWWWWW.....',
'....RWWWWWWR....',
'...RRWWWWWWRR...',
'...RR.WWWW.RR.*.',
'......OYYO......',
'.......YY.......',
'..*....OO.......',
'................'];
const PAL={R:'#ff3b3b',W:'#f4f6ff',B:'#38b6ff',O:'#ff8a1f',Y:'#ffe14a','*':'#fff3a8',G:'#4cff7a',X:'#b14cff'};
// LED panel (iDotMatrix-like): x,y top-left, size = screen side. Returns {ox,oy,cell} for a 16x16 art grid (each art px = 2x2 LEDs)
function panel(x,y,size,t0,t1,out,{stand=true}={}){let [a,b]=sub(t0,t1,0,0.5);const pad=size*0.07,W=size+2*pad;
  F(rbox(x-pad+14,y-pad+16,W,W,26),a,b,'rgba(0,0,0,0.2)',out);
  F(rbox(x-pad,y-pad,W,W,26),a,b,PANEL,out);P(rbox(x-pad,y-pad,W,W,26),a,b,{strokeWidth:5},out);
  if(stand){F(`M${x+size*0.3} ${y+size+pad} l ${-size*0.08} ${size*0.14} h ${size*0.56} l ${-size*0.08} ${-size*0.14} z`,a,b,'#3a3f4b',out);
    P(`M${x+size*0.3} ${y+size+pad} l ${-size*0.08} ${size*0.14} h ${size*0.56} l ${-size*0.08} ${-size*0.14}`,a,b,{strokeWidth:4},out);}
  [a,b]=sub(t0,t1,0.4,1);const c=size/32;let d='';
  for(let i=0;i<32;i++)for(let j=0;j<32;j++)d+=`M${x+j*c+c*0.18} ${y+i*c+c*0.18} h ${c*0.64} v ${c*0.64} h ${-c*0.64} z`;
  F(d,a,b,LEDOFF,out);
  return {ox:x,oy:y,cell:size/16};}
// pixel art on a panel. mode 'all' (everything at t0..t1) or 'rows' (row by row between t0 and t1)
function pix(rows,g,t0,t1,out,{mode='all',pal=PAL}={}){const c=g.cell,n=rows.length;
  const put=(list,a,b)=>{const by={};list.forEach(([i,j,ch])=>{(by[ch]=by[ch]||[]).push([i,j]);});
    for(const ch in by){let d='',gl='';by[ch].forEach(([i,j])=>{const x=g.ox+j*c,y=g.oy+i*c;
        d+=`M${x+c*0.09} ${y+c*0.09} h ${c*0.82} v ${c*0.82} h ${-c*0.82} z`;gl+=`M${x-c*0.12} ${y-c*0.12} h ${c*1.24} v ${c*1.24} h ${-c*1.24} z`;});
      F(gl,a,b,pal[ch],out,0.18);F(d,a,b,pal[ch],out);}};
  const cells=r=>[...rows[r]].map((ch,j)=>[r,j,ch]).filter(v=>v[2]!=='.');
  if(mode==='all'){put(rows.flatMap((_,r)=>cells(r)),t0,t1);return;}
  rows.forEach((_,r)=>{const a=lerp(t0,t1,r/n),b=lerp(t0,t1,(r+1)/n);const cl=cells(r);if(cl.length)put(cl,a,b);});}
// Claude spark (asterisk)
function spark(cx,cy,r,t0,t1,out){for(let i=0;i<6;i++){const g=i*Math.PI/3;const [a,b]=sub(t0,t1,i/6,(i+1)/6);
  L(cx-r*Math.cos(g),cy-r*Math.sin(g),cx+r*Math.cos(g),cy+r*Math.sin(g),a,b,{stroke:CLAWD,strokeWidth:9,roughness:0.4},out);}}
// price tag
function priceTag(x,y,text,t0,t1,out,w=250,size=104,h=170){let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x} ${y} h ${w} l 60 ${h/2} l -60 ${h/2} h ${-w} z`;
  F(`M${x+10} ${y+12} h ${w} l 60 ${h/2} l -60 ${h/2} h ${-w} z`,a,b,'rgba(0,0,0,0.15)',out);F(d,a,b,'#ffd86b',out);P(d,a,b,{strokeWidth:5},out);
  C(x+w+10,y+h/2,22,a,b,{fill:'#f6f1e7',fillStyle:'solid',strokeWidth:3},out);
  T(text,x+w/2,y+h/2+size*0.36,size,lerp(t0,t1,0.45),t1,{out,color:INK});}
// camera icon (panel snapshot)
function camera(cx,cy,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  const d=`M${cx-60*s} ${cy-30*s} h ${30*s} l ${12*s} ${-18*s} h ${36*s} l ${12*s} ${18*s} h ${30*s} v ${80*s} h ${-120*s} z`;
  F(d,a,b,'#e8ecf2',out);P(d,a,b,{strokeWidth:5},out);[a,b]=sub(t0,t1,0.5,1);
  C(cx,cy+10*s,56*s,a,b,{fill:'#9fd3ff',fillStyle:'solid',strokeWidth:5},out);C(cx,cy+10*s,22*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);}
// round check / cross
function mark(cx,cy,kind,t0,t1,out,r=46){let [a,b]=sub(t0,t1,0,0.5);const col=kind==='yes'?GRN:RED;
  F(`M${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`,a,b,kind==='yes'?'#d4efdc':'#fbd5d2',out);
  C(cx,cy,2*r,a,b,{stroke:col,strokeWidth:6},out);[a,b]=sub(t0,t1,0.5,1);
  if(kind==='yes')P(`M${cx-r*0.45} ${cy} l ${r*0.3} ${r*0.32} l ${r*0.6} ${-r*0.7}`,a,b,{stroke:col,strokeWidth:9},out);
  else if(kind==='no')P(`M${cx-r*0.38} ${cy-r*0.38} l ${r*0.76} ${r*0.76} M${cx+r*0.38} ${cy-r*0.38} l ${-r*0.76} ${r*0.76}`,a,b,{stroke:col,strokeWidth:9},out);
  else T('?',cx,cy+r*0.45,r*1.3,a,b,{color:'#8a7a2a',out});}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
