/* ======================= EP15 DOODLES (robotic telescopes / night sky) ======================= */
const NIGHT='#1c2244', NIGHT2='#2c3a7a', STARC='#fff3b0', NEB1='#e8609c', NEB2='#8f63d8', NEB3='#4cc6dc', NEB4='#ff9a5c';
const DOME='#eef1f6', DOMES='#c3ccd9', WALL='#d6dbe3';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
function circ(cx,cy,r,ccw=false){return ccw?`M${cx-r} ${cy} a ${r} ${r} 0 1 1 ${2*r} 0 a ${r} ${r} 0 1 1 ${-2*r} 0 Z`:`M${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0 Z`}
function rng(seed){let r=seed;return ()=>{r=(r*9301+49297)%233280;return r/233280}}
// star field (flat group of dots + a few sparkles)
function starField(x,y,w,h,n,t0,t1,out,seed=7){const g=el('g',{});const rnd=rng(seed*131+17);
  for(let i=0;i<n;i++){const cx=x+rnd()*w, cy=y+rnd()*h, r=1.4+rnd()*2.8;el('circle',{cx,cy,r,fill:STARC,opacity:0.55+rnd()*0.45},g);}
  for(let i=0;i<Math.max(2,n/14);i++){const cx=x+20+rnd()*(w-40), cy=y+20+rnd()*(h-40), s=7+rnd()*7;
    el('path',{d:`M${cx} ${cy-s} Q ${cx} ${cy} ${cx+s} ${cy} Q ${cx} ${cy} ${cx} ${cy+s} Q ${cx} ${cy} ${cx-s} ${cy} Q ${cx} ${cy} ${cx} ${cy-s} Z`,fill:'#ffffff'},g);}
  items.push({g,els:[],flat:true,t0,t1,out});}
// dark sky panel with shadow, gradient band and stars
function skyPanel(x,y,w,h,t0,t1,out,{stars=60,seed=3,shadow=true}={}){let [a,b]=sub(t0,t1,0,0.5);
  if(shadow)F(rbox(x+12,y+14,w,h,24),a,b,'rgba(0,0,0,0.2)',out);
  F(rbox(x,y,w,h,24),a,b,NIGHT,out);
  F(`M${x} ${y+h*0.55} h ${w} v ${h*0.45-24} q 0 24 -24 24 h ${-(w-48)} q -24 0 -24 -24 z`,a,b,NIGHT2,out,0.55);
  P(rbox(x,y,w,h,24),a,b,{strokeWidth:6},out);
  starField(x+14,y+14,w-28,h-28,stars,lerp(t0,t1,0.4),t1,out,seed);}
// helix-like nebula: glow, red outer ring, pink ring, cyan core, white star
function nebula(cx,cy,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  F(circ(cx,cy,170*s),a,b,NEB2,out,0.28);
  F(circ(cx,cy,150*s)+circ(cx+6*s,cy-4*s,104*s,true),a,b,NEB4,out,0.75);
  F(circ(cx,cy,122*s)+circ(cx+4*s,cy+2*s,64*s,true),lerp(a,b,0.3),b,NEB1,out,0.9);
  F(circ(cx+4*s,cy+2*s,66*s),lerp(a,b,0.5),b,NEB3,out,0.55);
  [a,b]=sub(t0,t1,0.5,1);
  C(cx,cy,246*s,a,b,{stroke:'#ffc3dc',strokeWidth:3,roughness:2.2},out);
  C(cx+4*s,cy+2*s,134*s,a,b,{stroke:'#c9f3fb',strokeWidth:3,roughness:2},out);
  F(circ(cx+3*s,cy+1*s,9*s),a,b,'#ffffff',out);}
// polaroid photo with nebula inside
function photo(x,y,w,h,t0,t1,out,{label='',s=1,seed=5}={}){let [a,b]=sub(t0,t1,0,0.35);
  F(rbox(x+14,y+16,w,h,12),a,b,'rgba(0,0,0,0.2)',out);
  F(rbox(x,y,w,h,12),a,b,'#ffffff',out);P(rbox(x,y,w,h,12),a,b,{strokeWidth:5},out);
  const ix=x+26,iy=y+26,iw=w-52,ih=h-(label?110:52);
  F(rbox(ix,iy,iw,ih,6),a,b,NIGHT,out);starField(ix+8,iy+8,iw-16,ih-16,Math.round(iw*ih/5200),lerp(t0,t1,0.25),lerp(t0,t1,0.5),out,seed);
  nebula(ix+iw/2,iy+ih/2,s,lerp(t0,t1,0.3),lerp(t0,t1,0.9),out);
  if(label)T(label,x+w/2,y+h-34,Math.min(56,w/9),lerp(t0,t1,0.7),t1,{out});}
// observatory: x = centre, y = ground
function observatory(x,y,s,t0,t1,out,{label='',lblColor='#ffffff'}={}){let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x-110*s} ${y+6} a ${110*s} ${14*s} 0 1 0 ${220*s} 0 a ${110*s} ${14*s} 0 1 0 ${-220*s} 0`,a,b,'rgba(0,0,0,0.25)',out);
  const wall=`M${x-80*s} ${y} v ${-80*s} h ${160*s} v ${80*s} z`;
  F(wall,a,b,WALL,out);F(`M${x+30*s} ${y} v ${-80*s} h ${50*s} v ${80*s} z`,a,b,'#b9c0cc',out);P(wall,a,b,{strokeWidth:5},out);
  F(`M${x-18*s} ${y} v ${-44*s} h ${36*s} v ${44*s} z`,a,b,'#7a5230',out);
  [a,b]=sub(t0,t1,0.3,0.75);
  // telescope tube sticking out of the slit
  const tube=`M${x-6*s} ${y-150*s} L ${x+70*s} ${y-232*s} L ${x+92*s} ${y-212*s} L ${x+16*s} ${y-130*s} Z`;
  F(tube,a,b,'#56627a',out);P(tube,a,b,{strokeWidth:4},out);
  const dome=`M${x-92*s} ${y-80*s} A ${92*s} ${92*s} 0 0 1 ${x+92*s} ${y-80*s} Z`;
  F(dome,a,b,DOME,out);F(`M${x+20*s} ${y-80*s} A ${92*s} ${92*s} 0 0 0 ${x+92*s} ${y-80*s} Z`,a,b,DOMES,out);
  F(`M${x-12*s} ${y-82*s} L ${x+28*s} ${y-168*s} L ${x+52*s} ${y-152*s} L ${x+14*s} ${y-82*s} Z`,a,b,'#2a2f3a',out);
  P(dome,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.75,1);
  if(label)T(label,x,y+64*s+14,Math.max(40,52*s),a,b,{out,color:lblColor});}
// dark mountain silhouette along the bottom of a sky panel
function ridge(x,y,w,t0,t1,out){const d=`M${x} ${y} L ${x} ${y-60} L ${x+w*0.16} ${y-120} L ${x+w*0.3} ${y-70} L ${x+w*0.46} ${y-150} L ${x+w*0.62} ${y-80} L ${x+w*0.78} ${y-130} L ${x+w} ${y-60} L ${x+w} ${y} Z`;
  F(d,t0,t1,'#141936',out);P(`M${x} ${y-60} L ${x+w*0.16} ${y-120} L ${x+w*0.3} ${y-70} L ${x+w*0.46} ${y-150} L ${x+w*0.62} ${y-80} L ${x+w*0.78} ${y-130} L ${x+w} ${y-60}`,t0,t1,{stroke:'#5b6aa8',strokeWidth:4},out);}
// crescent moon (on dark background)
function moon(x,y,r,t0,t1,out,bg=NIGHT){F(circ(x,y,r),t0,t1,'#ffe9a6',out);F(circ(x+r*0.45,y-r*0.3,r*0.85),t0,t1,bg,out);}
// booking card
function bookingCard(x,y,w,h,t0,t1,out){let [a,b]=sub(t0,t1,0,0.35);
  F(rbox(x+10,y+12,w,h,18),a,b,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,18),a,b,'#ffffff',out);F(`M${x+2} ${y+80} h ${w-4} v -60 q 0 -18 -18 -18 h ${-(w-40)} q -18 0 -18 18 z`,a,b,'#dfe7f3',out);P(rbox(x,y,w,h,18),a,b,{strokeWidth:5},out);
  T('Бронь',x+30,y+60,46,a,b,{anchor:'start',out,font:'cap',bold:0,color:'#2d4a7a'});
  [a,b]=sub(t0,t1,0.35,0.8);
  T('02:00–03:00',x+30,y+150,52,a,lerp(a,b,0.5),{anchor:'start',out});
  T('Чили · фильтры',x+30,y+220,44,lerp(a,b,0.5),b,{anchor:'start',out,color:'#5a6476'});
  [a,b]=sub(t0,t1,0.8,1);
  C(x+w-60,y+h-60,74,a,b,{fill:'#d4efdc',fillStyle:'solid',stroke:GRN,strokeWidth:5},out);
  P(`M${x+w-78} ${y+h-60} l 14 14 l 26 -28`,a,b,{stroke:GRN,strokeWidth:7},out);}
// red crosshair target
function target(cx,cy,r,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  C(cx,cy,r*2,a,b,{stroke:RED,strokeWidth:6,roughness:0.6},out);
  [a,b]=sub(t0,t1,0.5,1);
  [[0,-1],[0,1],[-1,0],[1,0]].forEach(([dx,dy],i)=>L(cx+dx*r*0.55,cy+dy*r*0.55,cx+dx*r*1.35,cy+dy*r*1.35,lerp(a,b,i/4),lerp(a,b,(i+1)/4),{stroke:RED,strokeWidth:6,roughness:0.5},out));}
// small dark raw frame (faint)
function rawFrame(x,y,w,h,t0,t1,out,seed){F(rbox(x,y,w,h,10),t0,t1,'#11152c',out);P(rbox(x,y,w,h,10),t0,t1,{strokeWidth:4},out);
  starField(x+6,y+6,w-12,h-12,12,t0,t1,out,seed);F(circ(x+w/2,y+h/2,w*0.18),t0,t1,NEB1,out,0.35);}
// asteroid rock
function asteroid(x,y,s,t0,t1,out){const d=`M${x-40*s} ${y-8*s} Q ${x-36*s} ${y-34*s} ${x-8*s} ${y-36*s} Q ${x+22*s} ${y-42*s} ${x+38*s} ${y-16*s} Q ${x+50*s} ${y+10*s} ${x+26*s} ${y+30*s} Q ${x} ${y+44*s} ${x-24*s} ${y+30*s} Q ${x-46*s} ${y+18*s} ${x-40*s} ${y-8*s} Z`;
  F(d,t0,t1,'#a39486',out);F(`M${x+6*s} ${y+30*s} Q ${x+36*s} ${y+18*s} ${x+38*s} ${y-12*s} Q ${x+50*s} ${y+10*s} ${x+26*s} ${y+30*s} Q ${x+14*s} ${y+38*s} ${x+6*s} ${y+30*s} Z`,t0,t1,'#7c6f63',out);
  P(d,t0,t1,{strokeWidth:4,stroke:'#2b2b2b'},out);
  C(x-12*s,y-10*s,18*s,lerp(t0,t1,0.5),t1,{fill:'#8a7d71',fillStyle:'solid',strokeWidth:2.5},out);C(x+14*s,y+10*s,12*s,lerp(t0,t1,0.5),t1,{fill:'#8a7d71',fillStyle:'solid',strokeWidth:2.5},out);}
// measurement mark (yellow x)
function mark(x,y,t0,t1,out){L(x-11,y-11,x+11,y+11,t0,t1,{stroke:YEL,strokeWidth:5,roughness:0.4},out);L(x+11,y-11,x-11,y+11,t0,t1,{stroke:YEL,strokeWidth:5,roughness:0.4},out);}
// envelope to the Minor Planet Center
function envelope(x,y,w,h,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  F(rbox(x+10,y+12,w,h,12),a,b,'rgba(0,0,0,0.18)',out);F(rbox(x,y,w,h,12),a,b,'#fff7e0',out);P(rbox(x,y,w,h,12),a,b,{strokeWidth:5},out);
  P(`M${x+8} ${y+10} L ${x+w/2} ${y+h*0.55} L ${x+w-8} ${y+10}`,lerp(a,b,0.5),b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1);
  F(`M${x+w-100} ${y+22} h 70 v 50 h -70 z`,a,b,'#f39c12',out);P(`M${x+w-100} ${y+22} h 70 v 50 h -70 z`,a,b,{strokeWidth:3},out);
  C(x+w-65,y+47,26,a,b,{fill:'#fff',fillStyle:'solid',strokeWidth:2},out);}
// price tag with $
function priceTag(x,y,s,t0,t1,out){const d=`M${x} ${y} l ${60*s} ${-50*s} h ${150*s} v ${100*s} h ${-150*s} z`;
  F(`M${x+10} ${y+12} l ${60*s} ${-50*s} h ${150*s} v ${100*s} h ${-150*s} z`,t0,t1,'rgba(0,0,0,0.18)',out);
  F(d,t0,t1,'#ffd23f',out);P(d,t0,t1,{strokeWidth:5},out);C(x+52*s,y,18*s,t0,t1,{fill:'#fff',fillStyle:'solid',strokeWidth:3},out);
  T('$ / час',x+140*s,y+16*s,46*s,lerp(t0,t1,0.4),t1,{out,color:RED});}
// big laptop with planetarium on the screen (x = centre, y = base)
function planetLaptop(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.4);
  const W2=170*s,H=230*s;
  F(rbox(x-W2+12,y-H+12,2*W2,H,14),a,b,'rgba(0,0,0,0.18)',out);
  F(rbox(x-W2,y-H,2*W2,H,14),a,b,'#3a3f4b',out);F(rbox(x-W2+16*s,y-H+16*s,2*W2-32*s,H-40*s,6),a,b,NIGHT,out);P(rbox(x-W2,y-H,2*W2,H,14),a,b,{strokeWidth:5},out);
  F(`M${x-W2-40*s} ${y+22*s} L ${x+W2+40*s} ${y+22*s} L ${x+W2} ${y} L ${x-W2} ${y} Z`,a,b,'#b9bec8',out);
  P(`M${x-W2-40*s} ${y+22*s} L ${x+W2+40*s} ${y+22*s} L ${x+W2} ${y} L ${x-W2} ${y} Z`,a,b,{strokeWidth:4.5},out);
  [a,b]=sub(t0,t1,0.4,1);
  const sx=x-W2+16*s, sy=y-H+16*s, sw=2*W2-32*s, sh=H-40*s;
  starField(sx+6,sy+6,sw-12,sh-12,40,a,b,out,11);
  F(`M${sx} ${sy+sh*0.8} Q ${sx+sw/2} ${sy+sh*0.68} ${sx+sw} ${sy+sh*0.8} V ${sy+sh} H ${sx} Z`,a,b,'#23402e',out);
  const pts=[[0.18,0.3],[0.3,0.22],[0.42,0.34],[0.55,0.26],[0.68,0.4],[0.8,0.3]].map(([u,v])=>[sx+u*sw,sy+v*sh]);
  P('M'+pts.map(p=>p.join(' ')).join(' L '),lerp(a,b,0.3),b,{stroke:'#8fb3ff',strokeWidth:3,roughness:0.4},out);
  pts.forEach(([px,py],i)=>F(circ(px,py,5*s),lerp(a,b,0.3+i*0.1),lerp(a,b,0.4+i*0.1),'#ffffff',out));
  T('Stellarium',sx+sw/2,sy+sh*0.62,30*s,lerp(a,b,0.5),b,{out,color:'#ffffff',font:'cap',bold:0});}
// sleeping person in bed (x = left of bed, y = floor)
function bed(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x} ${y} v ${-150*s} h ${30*s} v ${80*s} h ${360*s} v ${-30*s} h ${30*s} v ${100*s} z`,a,b,'#b07a4c',out);
  P(`M${x} ${y} v ${-150*s} h ${30*s} v ${80*s} h ${360*s} v ${-30*s} h ${30*s} v ${100*s} z`,a,b,{strokeWidth:5},out);
  F(`M${x+40*s} ${y-70*s} q 0 -34 34 -34 h ${60*s} q 34 0 34 34 z`,a,b,'#ffffff',out);P(`M${x+40*s} ${y-70*s} q 0 -34 34 -34 h ${60*s} q 34 0 34 34 z`,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.4,0.8);
  C(x+110*s,y-118*s,70*s,a,b,{fill:'#f3d2b5',fillStyle:'solid',strokeWidth:4},out);
  P(`M${x+96*s} ${y-118*s} q 6 6 12 0 M${x+118*s} ${y-118*s} q 6 6 12 0`,a,b,{strokeWidth:3},out);
  const bl=`M${x+130*s} ${y-70*s} Q ${x+150*s} ${y-130*s} ${x+250*s} ${y-120*s} Q ${x+350*s} ${y-112*s} ${x+392*s} ${y-90*s} L ${x+392*s} ${y-70*s} Z`;
  F(bl,a,b,'#5b8fd6',out);P(bl,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.8,1);
  T('z',x+190*s,y-190*s,44*s,a,lerp(a,b,0.4),{out,color:BLUE});T('z',x+230*s,y-230*s,58*s,lerp(a,b,0.3),lerp(a,b,0.7),{out,color:BLUE});T('Z',x+280*s,y-280*s,74*s,lerp(a,b,0.6),b,{out,color:BLUE});}
// promptik small head (from ep13)
function pHead(x,y,s,t0,t1,out){const d=rbox(x-70*s,y-60*s,140*s,120*s,30*s);
  F(d,t0,lerp(t0,t1,0.5),'#ffffff',out);P(d,t0,lerp(t0,t1,0.6),{strokeWidth:5},out);
  E(x-26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);E(x+26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(`M${x-22*s} ${y+24*s} q ${22*s} ${18*s} ${44*s} 0`,lerp(t0,t1,0.7),t1,{strokeWidth:5},out);
  E(x-48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);E(x+48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);}
// reddit-like post card (from ep13)
function redditTag(x,y,t0,t1,out,{votes=''}={}){const w=330,h=78;
  F(rbox(x,y,w,h,20),t0,t1,'#ffffff',out);P(rbox(x,y,w,h,20),t0,t1,{strokeWidth:4},out);
  C(x+38,y+39,40,t0,t1,{fill:'#ff4500',fillStyle:'solid',strokeWidth:3},out);
  T('r/ClaudeAI'+(votes?' · '+votes:''),x+68,y+50,30,t0,t1,{anchor:'start',out,font:'cap',bold:0,color:'#ff4500'});}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
