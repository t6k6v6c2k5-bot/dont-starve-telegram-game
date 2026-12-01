/* ======================= EP23 DOODLES (Claude builds in Minecraft) — block helpers from ep10 ======================= */
// isometric cube: top, left, right faces
function cube(x,y,sz,t0,t1,out,{top='#7cc47a',left='#8b5e3c',right='#6e4a2f'}={}){
  const h=sz*0.5;
  const T_=`M${x} ${y-h} L ${x+sz} ${y} L ${x} ${y+h} L ${x-sz} ${y} Z`;
  const Lf=`M${x-sz} ${y} L ${x} ${y+h} L ${x} ${y+h+sz} L ${x-sz} ${y+sz} Z`;
  const Rf=`M${x+sz} ${y} L ${x} ${y+h} L ${x} ${y+h+sz} L ${x+sz} ${y+sz} Z`;
  F(T_,t0,t1,top,out);F(Lf,t0,t1,left,out);F(Rf,t0,t1,right,out);
  P(`${T_} ${Lf} ${Rf}`,t0,t1,{strokeWidth:3,roughness:0.6},out);
}
// ground of cubes: grid cols x rows starting at (x,y)
function cubeField(x,y,sz,cols,rows,t0,t1,out,colors){
  const cells=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)cells.push([c,r]);
  cells.sort((p,q)=>(p[0]+p[1])-(q[0]+q[1]));const n=cells.length;
  cells.forEach(([c,r],k)=>{const cx=x+(c-r)*sz, cy=y+(c+r)*sz*0.5; cube(cx,cy,sz,lerp(t0,t1,k/n),lerp(t0,t1,(k+1)/n),out,colors);});
}
// oak log house made of cubes (iso), grows layer by layer between t0..t1
function blockHouse(x,y,sz,t0,t1,out){
  const wood={top:'#c8925f',left:'#a8743f',right:'#8a5e32'}, roof={top:'#b94a3c',left:'#9a3a2f',right:'#7d2f26'};
  const layers=[[0,wood],[1,wood],[2,roof]]; let k=0;
  for(const [lv,col] of layers){
    const pts=lv<2?[[0,2],[0,1],[0,0],[1,0],[2,0],[2,1],[2,2],[1,2]]:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]];
    pts.sort((p,q)=>(p[0]+p[1])-(q[0]+q[1]));
    pts.forEach(([c,r])=>{if(lv<2&&c===1&&r===2)return;const u0=lerp(t0,t1,k/26),u1=lerp(t0,t1,(k+1)/26);k++;
      cube(x+(c-r)*sz,y+(c+r)*sz*0.5-lv*sz,sz,u0,u1,out,col);});
  }
}
function pickaxe(x,y,s,t0,t1,out,rot=-30){
  L(x-70*s,y+70*s,x+40*s,y-40*s,t0,t1,{stroke:'#8b5e3c',strokeWidth:14*s},out);
  P(`M${x-10*s} ${y-90*s} Q ${x+60*s} ${y-80*s} ${x+90*s} ${y-10*s} L ${x+70*s} ${y} Q ${x+50*s} ${y-50*s} ${x} ${y-70*s} Z`,t0,t1,{fill:'#9fd8e8',fillStyle:'solid',strokeWidth:5},out);
}
// blocky Promptik-bot: square head with face + body; hold = pickaxe
function blockBot(x,y,s,t0,t1,out,{label='Claude'}={}){ // y = feet
  let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x-40*s} ${y} v ${-110*s} h ${80*s} v ${110*s} z`,a,b,'#2f7dd1',out); P(`M${x-40*s} ${y} v ${-110*s} h ${80*s} v ${110*s} z M${x} ${y} v ${-50*s}`,a,b,{strokeWidth:4},out);
  F(`M${x-80*s} ${y-110*s} h ${160*s} v ${-60*s} h ${-160*s} z`,a,b,'#2f7dd1',out);
  [a,b]=sub(t0,t1,0.4,1);
  const head=`M${x-70*s} ${y-170*s} h ${140*s} v ${-130*s} h ${-140*s} z`;
  F(head,a,b,'#ffffff',out); P(head,a,b,{strokeWidth:5},out);
  R(x-38*s,y-250*s,22*s,30*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);R(x+16*s,y-250*s,22*s,30*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(`M${x-26*s} ${y-204*s} q ${26*s} ${20*s} ${52*s} 0`,a,b,{strokeWidth:5},out);
  F(`M${x-60*s} ${y-210*s} h ${18*s} v ${10*s} h ${-18*s} z M${x+42*s} ${y-210*s} h ${18*s} v ${10*s} h ${-18*s} z`,a,b,'#f7a8a0',out);
  if(label)T(label,x,y-320*s,40*s,b-0.1,b+0.2,{color:BLUE,out,font:'cap',bold:0});
}
// simple player (you): blocky but different colours
function blockPlayer(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,1);
  F(`M${x-36*s} ${y} v ${-100*s} h ${72*s} v ${100*s} z`,a,b,'#3c6e47',out);P(`M${x-36*s} ${y} v ${-100*s} h ${72*s} v ${100*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-70*s} ${y-100*s} h ${140*s} v ${-55*s} h ${-140*s} z`,a,b,'#e0b04a',out);P(`M${x-70*s} ${y-100*s} h ${140*s} v ${-55*s} h ${-140*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-55*s} ${y-155*s} h ${110*s} v ${-110*s} h ${-110*s} z`,a,b,'#f3c9a5',out);P(`M${x-55*s} ${y-155*s} h ${110*s} v ${-110*s} h ${-110*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-55*s} ${y-245*s} h ${110*s} v ${-20*s} h ${-110*s} z`,a,b,'#5a3a22',out);
  R(x-30*s,y-215*s,16*s,20*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);R(x+14*s,y-215*s,16*s,20*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);
  T('ты',x,y-290*s,40*s,a,b,{color:DGRN,out,font:'cap',bold:0});}
// in-game chat line box
function gameChat(x,y,w,lines,t0,t1,out){
  F(`M${x} ${y} h ${w} v ${30+lines.length*54} h ${-w} z`,t0,lerp(t0,t1,0.2),'#1e2430',out,0.85);
  lines.forEach(([txt,col],i)=>T(txt,x+20,y+58+i*54,36,lerp(t0,t1,0.2+0.8*i/lines.length),lerp(t0,t1,0.2+0.8*(i+1)/lines.length),{anchor:'start',color:col||'#ffffff',out,font:'cap',bold:0}));
}
// blocky tree: trunk cubes + leaf cubes
function blockTree(x,y,sz,t0,t1,out){const tr={top:'#c8925f',left:'#7a5230',right:'#5e3e22'}, lf={top:'#5fb85d',left:'#3f8f45',right:'#2f7035'};
  const parts=[[0,0,0,tr],[0,0,1,tr],[0,0,2,tr],[-1,0,3,lf],[0,-1,3,lf],[1,0,3,lf],[0,1,3,lf],[0,0,3,lf],[0,0,4,lf]];
  parts.sort((p,q)=>(p[2]-q[2])*100+((p[0]+p[1])-(q[0]+q[1])));
  parts.forEach(([c,r,lv,col],k)=>cube(x+(c-r)*sz,y+(c+r)*sz*0.5-lv*sz,sz,lerp(t0,t1,k/parts.length),lerp(t0,t1,(k+1)/parts.length),out,col));}
function craftTable(x,y,sz,t0,t1,out){cube(x,y,sz,t0,t1,out,{top:'#b07a4c',left:'#8b5e3c',right:'#6e4a2f'});
  P(`M${x-sz*0.5} ${y-sz*0.25} L ${x+sz*0.5} ${y+sz*0.25} M${x} ${y-sz*0.5+4} L ${x} ${y+sz*0.5-4} M${x+sz*0.5} ${y-sz*0.25} L ${x-sz*0.5} ${y+sz*0.25}`,t0,t1,{stroke:'#5e3e22',strokeWidth:3},out);}
function zombie(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,1);
  F(`M${x-36*s} ${y} v ${-100*s} h ${72*s} v ${100*s} z`,a,b,'#4a4a4a',out);P(`M${x-36*s} ${y} v ${-100*s} h ${72*s} v ${100*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-70*s} ${y-100*s} h ${140*s} v ${-55*s} h ${-140*s} z`,a,b,'#7a5a3a',out);F(`M${x-70*s} ${y-150*s} h ${-90*s} v ${30*s} h ${90*s} z`,a,b,'#9bb08a',out);P(`M${x-70*s} ${y-150*s} h ${-90*s} v ${30*s} h ${90*s}`,a,b,{strokeWidth:4},out);P(`M${x-70*s} ${y-100*s} h ${140*s} v ${-55*s} h ${-140*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-55*s} ${y-155*s} h ${110*s} v ${-110*s} h ${-110*s} z`,a,b,'#9bb08a',out);P(`M${x-55*s} ${y-155*s} h ${110*s} v ${-110*s} h ${-110*s} z`,a,b,{strokeWidth:4},out);
  R(x-32*s,y-220*s,20*s,14*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);R(x+12*s,y-220*s,20*s,14*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);
  P(`M${x-20*s} ${y-180*s} h ${40*s}`,a,b,{strokeWidth:4},out);}
function meat(x,y,s,t0,t1,out){const d=`M${x-50*s} ${y} q ${-10*s} ${-50*s} ${40*s} ${-55*s} q ${55*s} ${0} ${50*s} ${45*s} q ${-5*s} ${35*s} ${-50*s} ${30*s} z`;F(d,t0,t1,'#c0603a',out);P(d,t0,t1,{strokeWidth:4},out);
  L(x+35*s,y-10*s,x+75*s,y+20*s,t0,t1,{stroke:'#f3e3c3',strokeWidth:12*s},out);}
function sword(x,y,s,t0,t1,out){P(`M${x} ${y} L ${x+110*s} ${y-110*s} L ${x+125*s} ${y-125*s} L ${x+118*s} ${y-95*s} L ${x+10*s} ${y+10*s} Z`,t0,t1,{fill:'#d7dce3',fillStyle:'solid',strokeWidth:4},out);
  L(x-25*s,y-5*s,x+5*s,y+25*s,t0,t1,{stroke:'#8b5e3c',strokeWidth:12*s},out);L(x-5*s,y+5*s,x-40*s,y+40*s,t0,t1,{stroke:'#8b5e3c',strokeWidth:10*s},out);}
function axe(x,y,s,t0,t1,out){ // x,y = grip (bottom of handle)
  L(x,y,x+90*s,y-120*s,t0,t1,{stroke:'#8b5e3c',strokeWidth:12*s},out);
  P(`M${x+70*s} ${y-150*s} L ${x+120*s} ${y-120*s} Q ${x+130*s} ${y-80*s} ${x+100*s} ${y-60*s} L ${x+75*s} ${y-95*s} Z`,t0,t1,{fill:'#cfd5dd',fillStyle:'solid',strokeWidth:4},out);}
function flame2(x,y,s,t0,t1,out){const d=`M${x} ${y} q ${-40*s} ${-30*s} ${-10*s} ${-80*s} q ${5*s} ${30*s} ${20*s} ${30*s} q ${0} ${-40*s} ${25*s} ${-60*s} q ${-5*s} ${50*s} ${25*s} ${70*s} q ${20*s} ${30*s} ${-60*s} ${40*s} z`;
  F(d,t0,t1,'#f39c12',out);P(d,t0,t1,{stroke:'#e0483e',strokeWidth:4},out);}
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
// grass ground under a building: cubes one level below (iso grid c,r in 0..n-1, origin x,y = top of building's base level)
function grassBase(x,y,sz,n,t0,t1,out){cubeField(x,y+sz,sz,n,n,t0,t1,out,{top:'#7cc47a',left:'#8b5e3c',right:'#6e4a2f'});}
// bigger iso house: 4x4 walls 2 high with door + window, stepped roof; builds block by block t0..t1
function bigHouse(x,y,sz,t0,t1,out){
  const wood={top:'#d9a86c',left:'#c08a4e',right:'#9c6c38'}, stone={top:'#b9bcc2',left:'#8f939b',right:'#6f737b'},
        roof={top:'#c4503f',left:'#a33d31',right:'#822f26'}, glass={top:'#d8f3ff',left:'#a9e0f7',right:'#86cbea'}, door={top:'#5a3a22',left:'#5a3a22',right:'#4a2e1a'};
  const B=[]; const ring=[];
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)if(c===0||r===0||c===3||r===3)ring.push([c,r]);
  ring.forEach(([c,r])=>B.push([c,r,0,(c===1&&r===3)?door:stone]));
  ring.forEach(([c,r])=>B.push([c,r,1,(c===1&&r===3)?door:((c===3&&(r===1||r===2))||(c===2&&r===3))?glass:wood]));
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)B.push([c,r,2,roof]);
  for(let c=1;c<3;c++)for(let r=1;r<3;r++)B.push([c,r,3,roof]);
  B.sort((p,q)=>(p[2]-q[2])*100+((p[0]+p[1])-(q[0]+q[1])));
  B.forEach(([c,r,lv,col],k)=>cube(x+(c-r)*sz,y+(c+r)*sz*0.5-lv*sz,sz,lerp(t0,t1,k/B.length),lerp(t0,t1,(k+1)/B.length),out,col));
  // chimney
  const k0=lerp(t0,t1,0.97); cube(x+(2-0)*sz,y+(2+0)*sz*0.5-3*sz,sz*0.6,k0,t1,out,stone);
}
// photo of a cottage (what the user sends): polaroid frame with a simple drawn house
function photoCard(x,y,w,h,t0,t1,out){let [a,b]=sub(t0,t1,0,0.35);
  F(rbox(x+10,y+12,w,h,14),a,b,'rgba(0,0,0,0.18)',out); F(rbox(x,y,w,h,14),a,b,'#ffffff',out); P(rbox(x,y,w,h,14),a,b,{strokeWidth:5},out);
  const ix=x+24,iy=y+24,iw=w-48,ih=h-110; F(`M${ix} ${iy} h ${iw} v ${ih} h ${-iw} z`,a,b,'#cfe8ff',out);
  F(`M${ix} ${iy+ih*0.78} h ${iw} v ${ih*0.22} h ${-iw} z`,a,b,'#7cc47a',out);
  [a,b]=sub(t0,t1,0.35,1); const hx=ix+iw/2, hy=iy+ih*0.8;
  F(`M${hx-110} ${hy} v -120 h 220 v 120 z`,a,b,'#e9c08f',out); P(`M${hx-110} ${hy} v -120 h 220 v 120 z`,a,b,{strokeWidth:4},out);
  F(`M${hx-135} ${hy-118} L ${hx} ${hy-220} L ${hx+135} ${hy-118} Z`,a,b,'#c0503f',out); P(`M${hx-135} ${hy-118} L ${hx} ${hy-220} L ${hx+135} ${hy-118} Z`,a,b,{strokeWidth:4},out);
  F(`M${hx-30} ${hy} v -70 h 50 v 70 z`,a,b,'#8b5e3c',out); F(`M${hx+45} ${hy-95} h 45 v 40 h -45 z`,a,b,'#bfe6ff',out); P(`M${hx+45} ${hy-95} h 45 v 40 h -45 z`,a,b,{strokeWidth:3},out);
  T('дом.jpg',x+w/2,y+h-34,36,b-0.1,b+0.1,{color:'#6b6b6b',out,font:'cap',bold:0});
}
// action tile: rounded card with an icon area + label
function tile(x,y,w,h,label,t0,t1,out){F(rbox(x+8,y+10,w,h,22),t0,t0+0.12,'rgba(0,0,0,0.14)',out);F(rbox(x,y,w,h,22),t0,t0+0.12,'#ffffff',out);P(rbox(x,y,w,h,22),t0,t1,{strokeWidth:4},out);
  T(label,x+w/2,y+h-28,48,lerp(t0,t1,0.5),t1+0.2,{out});}
function footsteps(x,y,t0,t1,out){[0,1,2,3].forEach(i=>{const [a,b]=sub(t0,t1,i/4,(i+1)/4);E(x+i*44,y-(i%2)*26,26,38,a,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);});}
function wings(x,y,s,t0,t1,out){[-1,1].forEach(d=>{const w=`M${x} ${y} q ${d*70*s} ${-60*s} ${d*120*s} ${-30*s} q ${-d*20*s} ${30*s} ${-d*30*s} ${40*s} q ${-d*30*s} ${10*s} ${-d*90*s} ${-10*s} z`;F(w,t0,t1,'#ffffff',out);P(w,t0,t1,{strokeWidth:4},out);});}
function crack(x,y,s,t0,t1,out){P(`M${x-30*s} ${y-30*s} l ${20*s} ${18*s} l ${-6*s} ${16*s} l ${22*s} ${10*s} M${x+4*s} ${y+4*s} l ${18*s} ${-22*s}`,t0,t1,{stroke:INK,strokeWidth:4},out);}
function hourglass(x,y,s,t0,t1,out){const d=`M${x-40*s} ${y-60*s} h ${80*s} l ${-34*s} ${60*s} l ${34*s} ${60*s} h ${-80*s} l ${34*s} ${-60*s} z`;
  F(d,t0,t1,'#fff6d8',out);F(`M${x-20*s} ${y+45*s} h ${40*s} l ${-20*s} ${-30*s} z`,t0,t1,'#e9c08f',out);F(`M${x-22*s} ${y-42*s} h ${44*s} l ${-22*s} ${30*s} z`,t0,t1,'#e9c08f',out);P(d,t0,t1,{strokeWidth:5},out);
  L(x-52*s,y-62*s,x+52*s,y-62*s,t0,t1,{strokeWidth:8,stroke:'#8b5e3c'},out);L(x-52*s,y+62*s,x+52*s,y+62*s,t0,t1,{strokeWidth:8,stroke:'#8b5e3c'},out);}

// ep23: local copy of promptikCTA with fixed offsets ×0.8 so «пришлю инструкцию» finishes before the end
function promptikCTA(S,W,tl,line,CX){
  const o=99; scene(o);
  T('Хочешь так же?',CX,380,92,S(line,0.0),S(line,0.48),{out:o});
  R(100,500,710,200,S(line,0.48),S(line,0.8),{strokeWidth:5,fill:'#ffffff',fillStyle:'solid'},o);
  C(185,600,96,S(line,0.72),S(line,0.88),{fill:'#f5c542',fillStyle:'solid',strokeWidth:4},o);
  T('ты',185,616,46,S(line,0.8),S(line,0.96),{out:o});
  const tk=Math.max(1.2,W(line,tl.lines[line].wt.length-3));
  T('КЛОД',260,650,150,S(line,tk),S(line,tk+0.5),{anchor:'start',color:RED,out:o});
  P('M270 684 Q 400 704 530 680',S(line,tk+0.5),S(line,tk+0.8),{stroke:YEL,strokeWidth:14,roughness:1.4},o);
  P('M730 565 c -12 -22 -44 -10 -30 14 l 30 30 l 30 -30 c 14 -24 -18 -36 -30 -14',S(line,tk+0.8),S(line,tk+1.1),{stroke:RED,strokeWidth:4,fill:'#f7b4b4',fillStyle:'solid'},o);
  const mx=230,my=1060,k=0.5;
  const trn=(x,y)=>`${mx+(x-540)*k} ${my+(y-540)*k}`;
  P(`M${trn(300,300)} C ${trn(300,220)} ${trn(360,180)} ${trn(440,180)} L ${trn(660,180)} C ${trn(760,180)} ${trn(800,230)} ${trn(800,310)} L ${trn(800,560)} C ${trn(800,640)} ${trn(750,690)} ${trn(660,690)} L ${trn(500,690)} L ${trn(380,800)} L ${trn(410,690)} C ${trn(340,690)} ${trn(300,640)} ${trn(300,560)} Z`,S(line,0.96),S(line,1.36),{fill:'#fff',fillStyle:'solid',strokeWidth:7},o);
  E(mx+(470-540)*k,my+(420-540)*k,28,38,S(line,1.36),S(line,1.44),{fill:INK,fillStyle:'solid',strokeWidth:3},o);
  E(mx+(630-540)*k,my+(420-540)*k,28,38,S(line,1.4),S(line,1.48),{fill:INK,fillStyle:'solid',strokeWidth:3},o);
  E(mx+(420-540)*k,my+(520-540)*k,34,18,S(line,1.48),S(line,1.56),{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},o);
  E(mx+(680-540)*k,my+(520-540)*k,34,18,S(line,1.48),S(line,1.56),{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},o);
  P(`M${trn(480,540)} Q ${trn(550,610)} ${trn(620,540)}`,S(line,1.52),S(line,1.68),{strokeWidth:6},o);
  T('пришлю',420,1010,72,S(line,1.84),S(line,2.16),{anchor:'start',out:o});
  T('инструкцию',420,1090,72,S(line,2.08),S(line,2.48),{anchor:'start',out:o});
}