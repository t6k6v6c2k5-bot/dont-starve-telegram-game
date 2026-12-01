/* ======================= EP17 DOODLES (Claude builds an underwater world in one HTML file) ======================= */
const SEA1='#0f4c6b', SEA2='#1a7a8c', SEA3='#5fc4c0', KELP='#2f8a4a', KELP2='#7cc35a', SAND='#e9d29a', SAND2='#c9ad6c', MANTA='#3b4f7a', WOODS='#8a5a32';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
function circ(cx,cy,r,ccw=false){return ccw?`M${cx-r} ${cy} a ${r} ${r} 0 1 1 ${2*r} 0 a ${r} ${r} 0 1 1 ${-2*r} 0 Z`:`M${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0 Z`}
function rng(seed){let r=seed;return ()=>{r=(r*9301+49297)%233280;return r/233280}}
// real screenshot (MIT, Noniv/abyssal-garden) in a drawn browser window
function shotWin(x,y,w,src,t0,t1,out,{credit=true,bar='abyssal-garden'}={}){const ih=Math.round(w*9/16), bh=46, h=ih+bh;
  let [a,b]=sub(t0,t1,0,0.4);
  F(rbox(x+14,y+16,w,h,16),a,b,'rgba(0,0,0,0.22)',out);
  F(rbox(x,y,w,h,16),a,b,'#e9e6df',out);
  const g=el('g',{});const id='sw'+items.length;const cp=el('clipPath',{id},g);el('path',{d:rbox(x+4,y+bh,w-8,ih-4,10)},cp);
  el('image',{href:src,x:x+4,y:y+bh,width:w-8,height:ih-4,preserveAspectRatio:'xMidYMid slice','clip-path':`url(#${id})`},g);
  items.push({g,els:[],flat:true,t0:lerp(t0,t1,0.2),t1:lerp(t0,t1,0.6),out});
  [0,1,2].forEach(i=>F(circ(x+26+i*26,y+23,8),a,b,['#ff6159','#ffbd2e','#28c941'][i],out));
  F(rbox(x+110,y+10,w-130,26,13),a,b,'#ffffff',out);
  T(bar,x+126,y+31,22,a,b,{anchor:'start',out,font:'cap',bold:0,color:'#666'});
  P(rbox(x,y,w,h,16),a,b,{strokeWidth:5},out);
  if(credit)T('скриншот: github.com/Noniv/abyssal-garden · MIT',x+w/2,y+h+34,24,lerp(t0,t1,0.5),t1,{out,font:'cap',bold:0,color:'#6b6b6b'});
  return h;}
// underwater panel: gradient bands, light rays, sand
function seaPanel(x,y,w,h,t0,t1,out,{rays=true,sand=true}={}){let [a,b]=sub(t0,t1,0,0.4);
  F(rbox(x+12,y+14,w,h,24),a,b,'rgba(0,0,0,0.2)',out);
  F(rbox(x,y,w,h,24),a,b,SEA1,out);
  F(`M${x} ${y+24} q 0 -24 24 -24 h ${w-48} q 24 0 24 24 v ${h*0.4} h ${-w} z`,a,b,SEA2,out,0.85);
  F(`M${x} ${y+24} q 0 -24 24 -24 h ${w-48} q 24 0 24 24 v ${h*0.14} h ${-w} z`,a,b,SEA3,out,0.6);
  if(rays){[a,b]=sub(t0,t1,0.3,0.7);[[0.18,0.1],[0.42,0.14],[0.66,0.1],[0.86,0.08]].forEach(([u,s])=>
    F(`M${x+w*u-14} ${y+4} L ${x+w*u+14} ${y+4} L ${x+w*(u+s)+60} ${y+h*0.82} L ${x+w*(u+s)-20} ${y+h*0.82} Z`,a,b,'#d8fbff',out,0.18));}
  if(sand){[a,b]=sub(t0,t1,0.2,0.6);const sd=`M${x} ${y+h-90} Q ${x+w*0.25} ${y+h-130} ${x+w*0.5} ${y+h-95} T ${x+w} ${y+h-110} V ${y+h-24} q 0 24 -24 24 H ${x+24} q -24 0 -24 -24 Z`;
    F(sd,a,b,SAND,out);F(`M${x} ${y+h-50} Q ${x+w*0.3} ${y+h-74} ${x+w*0.6} ${y+h-52} T ${x+w} ${y+h-60} V ${y+h-24} q 0 24 -24 24 H ${x+24} q -24 0 -24 -24 Z`,a,b,SAND2,out,0.6);}
  P(rbox(x,y,w,h,24),a,b,{strokeWidth:6},out);}
// wavy kelp strand
function kelp(x,y,hgt,t0,t1,out,{c=KELP,sw=1}={}){let d=`M${x} ${y}`;const n=6;
  for(let i=1;i<=n;i++){const yy=y-hgt*i/n, xx=x+(i%2?18:-18)*sw;d+=` Q ${xx} ${yy+hgt/(2*n)} ${x+(i%2?6:-6)} ${yy}`;}
  P(d,t0,t1,{stroke:c,strokeWidth:9*sw,roughness:0.8},out);
  for(let i=1;i<n;i++){const yy=y-hgt*i/n, s=i%2?1:-1;
    F(`M${x} ${yy} q ${s*26} ${-14} ${s*44} ${-4} q ${-s*20} ${12} ${-s*44} ${4} z`,lerp(t0,t1,0.5+i*0.07),t1,KELP2,out);}}
function fish(x,y,s,t0,t1,out,c='#ffb347',dir=1){const d=`M${x} ${y} q ${dir*30*s} ${-22*s} ${dir*60*s} 0 q ${-dir*30*s} ${22*s} ${-dir*60*s} 0 z M${x+dir*58*s} ${y} l ${dir*20*s} ${-14*s} v ${28*s} z`;
  F(d,t0,t1,c,out);P(d,t0,t1,{strokeWidth:3,roughness:0.6},out);F(circ(x+dir*16*s,y-4*s,3.5*s),t0,t1,INK,out);}
function manta(x,y,s,t0,t1,out){const d=`M${x} ${y-30*s} Q ${x+60*s} ${y-40*s} ${x+150*s} ${y+10*s} Q ${x+70*s} ${y+8*s} ${x+30*s} ${y+40*s} Q ${x} ${y+50*s} ${x-30*s} ${y+40*s} Q ${x-70*s} ${y+8*s} ${x-150*s} ${y+10*s} Q ${x-60*s} ${y-40*s} ${x} ${y-30*s} Z`;
  F(d,t0,t1,MANTA,out);P(d,t0,t1,{strokeWidth:4,roughness:0.7},out);
  P(`M${x} ${y+44*s} q ${6*s} ${50*s} ${-12*s} ${90*s}`,t0,t1,{strokeWidth:4},out);
  F(`M${x-30*s} ${y+6*s} q ${30*s} ${14*s} ${60*s} 0 q ${-30*s} ${22*s} ${-60*s} 0 z`,t0,t1,'#c9d6ef',out,0.8);}
function ship(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  const hull=`M${x-150*s} ${y-60*s} L ${x+160*s} ${y-90*s} L ${x+120*s} ${y} L ${x-120*s} ${y+10*s} Z`;
  F(hull,a,b,WOODS,out);P(hull,a,b,{strokeWidth:5},out);
  [0.25,0.5,0.75].forEach(u=>L(x-150*s+u*300*s,y-60*s-u*30*s+8,x-120*s+u*240*s,y+8*s-u*10*s,a,b,{strokeWidth:3,stroke:'#5a3a1e'},out));
  [a,b]=sub(t0,t1,0.5,1);
  L(x-10*s,y-72*s,x+30*s,y-230*s,a,b,{strokeWidth:7,stroke:'#5a3a1e'},out);
  P(`M${x+26*s} ${y-215*s} q ${70*s} ${30*s} ${40*s} ${100*s} l ${-50*s} ${-14*s} z`,a,b,{strokeWidth:4,fill:'#efe6cf',fillStyle:'solid'},out);}
function bubbles(x,y,t0,t1,out,n=5){for(let i=0;i<n;i++)C(x+(i%2?10:-6),y-i*34,12+i*3,lerp(t0,t1,i/n),lerp(t0,t1,(i+1)/n),{stroke:'#dff8ff',strokeWidth:3,roughness:0.6},out);}
// promptik small head (from ep13/ep15)
function pHead(x,y,s,t0,t1,out){const d=rbox(x-70*s,y-60*s,140*s,120*s,30*s);
  F(d,t0,lerp(t0,t1,0.5),'#ffffff',out);P(d,t0,lerp(t0,t1,0.6),{strokeWidth:5},out);
  E(x-26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);E(x+26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(`M${x-22*s} ${y+24*s} q ${22*s} ${18*s} ${44*s} 0`,lerp(t0,t1,0.7),t1,{strokeWidth:5},out);
  E(x-48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);E(x+48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);}
// diving mask on promptik
function mask(x,y,s,t0,t1,out){P(rbox(x-56*s,y-36*s,112*s,56*s,20*s),t0,t1,{stroke:'#ffb000',strokeWidth:7,fill:'rgba(190,240,255,0.45)',fillStyle:'solid'},out);
  P(`M${x+62*s} ${y-10*s} q ${30*s} 0 ${30*s} ${-40*s} v ${-50*s}`,t0,t1,{stroke:'#ffb000',strokeWidth:8},out);}
function redditTag(x,y,t0,t1,out,{votes=''}={}){const w=380,h=78;
  F(rbox(x,y,w,h,20),t0,t1,'#ffffff',out);P(rbox(x,y,w,h,20),t0,t1,{strokeWidth:4},out);
  C(x+38,y+39,40,t0,t1,{fill:'#ff4500',fillStyle:'solid',strokeWidth:3},out);
  T('r/ClaudeAI'+(votes?' · '+votes:''),x+68,y+50,30,t0,t1,{anchor:'start',out,font:'cap',bold:0,color:'#ff4500'});}
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
// keyboard keys W A S D
function key(x,y,ch,t0,t1,out){F(rbox(x,y,70,70,12),t0,t1,'#ffffff',out);P(rbox(x,y,70,70,12),t0,t1,{strokeWidth:4},out);T(ch,x+35,y+50,40,t0,t1,{out,font:'cap',bold:0});}
// laptop with code lines
function codeLaptop(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.3);const W2=190*s,H=250*s;
  F(rbox(x-W2+12,y-H+12,2*W2,H,14),a,b,'rgba(0,0,0,0.18)',out);
  F(rbox(x-W2,y-H,2*W2,H,14),a,b,'#3a3f4b',out);F(rbox(x-W2+16*s,y-H+16*s,2*W2-32*s,H-40*s,6),a,b,'#1e2330',out);P(rbox(x-W2,y-H,2*W2,H,14),a,b,{strokeWidth:5},out);
  F(`M${x-W2-40*s} ${y+22*s} L ${x+W2+40*s} ${y+22*s} L ${x+W2} ${y} L ${x-W2} ${y} Z`,a,b,'#b9bec8',out);
  P(`M${x-W2-40*s} ${y+22*s} L ${x+W2+40*s} ${y+22*s} L ${x+W2} ${y} L ${x-W2} ${y} Z`,a,b,{strokeWidth:4.5},out);
  const cols=['#7fd1ff','#ffd23f','#9be37a','#ff8fa3','#c6a7ff','#7fd1ff','#9be37a'];const rnd=rng(5);
  for(let i=0;i<7;i++){const ly=y-H+40*s+i*26*s, ind=(i%3)*18*s, len=(90+rnd()*150)*s;
    F(rbox(x-W2+36*s+ind,ly,len,10*s,5*s),lerp(t0,t1,0.3+i*0.09),lerp(t0,t1,0.36+i*0.09),cols[i],out);}}
// critic: magnifier over a small render with cross then check
function critic(x,y,t0,t1,out){let [a,b]=sub(t0,t1,0,0.3);
  F(rbox(x,y,250,150,10),a,b,SEA1,out);F(`M${x} ${y+100} q 60 -20 125 0 t 125 0 v 40 q 0 10 -10 10 h -230 q -10 0 -10 -10 z`,a,b,SAND,out);P(rbox(x,y,250,150,10),a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.25,0.5);C(x+170,y+60,120,a,b,{strokeWidth:7,fill:'rgba(255,255,255,0.25)',fillStyle:'solid'},out);L(x+212,y+102,x+260,y+150,a,b,{strokeWidth:12},out);
  [a,b]=sub(t0,t1,0.5,0.7);L(x+20,y+190,x+70,y+240,a,b,{stroke:RED,strokeWidth:9},out);L(x+70,y+190,x+20,y+240,a,b,{stroke:RED,strokeWidth:9},out);
  [a,b]=sub(t0,t1,0.75,1);P(`M${x+140} ${y+215} l 25 25 l 55 -60`,a,b,{stroke:GRN,strokeWidth:11},out);}
// file icon with size label
function fileIcon(x,y,s,label,size,t0,t1,out,{fill='#ffffff'}={}){let [a,b]=sub(t0,t1,0,0.5);const w=150*s,h=190*s;
  const d=`M${x} ${y} h ${w-40*s} l ${40*s} ${40*s} v ${h-40*s} h ${-w} z`;
  F(d,a,b,fill,out);P(d,a,b,{strokeWidth:5},out);P(`M${x+w-40*s} ${y} v ${40*s} h ${40*s}`,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.5,1);T(label,x+w/2,y+h*0.6,22*s,a,b,{out,font:'cap',bold:0});if(size)T(size,x+w/2,y+h+56,54,a,b,{out,color:RED});}
// phone photo icon
function photoIcon(x,y,w,h,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  F(rbox(x,y,w,h,14),a,b,'#ffffff',out);P(rbox(x,y,w,h,14),a,b,{strokeWidth:5},out);
  F(rbox(x+18,y+18,w-36,h-36,8),a,b,'#9fd3f2',out);
  F(`M${x+18} ${y+h-18} L ${x+w*0.4} ${y+h*0.45} L ${x+w*0.6} ${y+h*0.7} L ${x+w*0.75} ${y+h*0.55} L ${x+w-18} ${y+h-18} Z`,lerp(a,b,0.5),b,DGRN,out);
  F(circ(x+w*0.75,y+h*0.3,22),lerp(a,b,0.5),b,YEL,out);}
// calendar with 3 days
function calendar3(x,y,t0,t1,out){let [a,b]=sub(t0,t1,0,0.35);
  F(rbox(x,y,330,250,16),a,b,'#ffffff',out);F(`M${x+16} ${y} h 298 q 16 0 16 16 v 54 h -330 v -54 q 0 -16 16 -16 z`,a,b,RED,out);P(rbox(x,y,330,250,16),a,b,{strokeWidth:5},out);
  [0,1,2].forEach(i=>{const cx=x+55+i*110;[a,b]=sub(t0,t1,0.35+i*0.2,0.5+i*0.2);T(String(i+1),cx,y+160,64,a,b,{out});L(cx-30,y+115,cx+30,y+185,b-0.05,b+0.1,{stroke:BLUE,strokeWidth:6},out);});}
// limits gauge
function gauge(x,y,t0,t1,out){let [a,b]=sub(t0,t1,0,0.4);
  P(`M${x-110} ${y} A 110 110 0 0 1 ${x+110} ${y}`,a,b,{strokeWidth:14,stroke:'#d8d2c4'},out);
  P(`M${x-110} ${y} A 110 110 0 0 1 ${x+100} ${y-40}`,lerp(a,b,0.5),b,{strokeWidth:14,stroke:RED},out);
  [a,b]=sub(t0,t1,0.5,1);L(x,y,x+86,y-50,a,b,{strokeWidth:8},out);F(circ(x,y,12),a,b,INK,out);T('лимит',x,y+60,48,a,b,{out,color:RED});}
// browser chip
function browserChip(x,y,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  F(rbox(x,y,460,120,22),a,b,'#ffffff',out);P(rbox(x,y,460,120,22),a,b,{strokeWidth:5},out);
  F(circ(x+64,y+60,38),a,b,'#db4437',out);F(`M${x+64} ${y+60} L ${x+64+38*Math.cos(2.1)} ${y+60+38*Math.sin(2.1)} A 38 38 0 0 1 ${x+64+38*Math.cos(-0.1)} ${y+60+38*Math.sin(-0.1)} Z`,a,b,'#f4b400',out);
  F(`M${x+64} ${y+60} L ${x+64+38*Math.cos(-0.1)} ${y+60+38*Math.sin(-0.1)} A 38 38 0 0 1 ${x+64+38*Math.cos(-2.2)} ${y+60+38*Math.sin(-2.2)} Z`,a,b,'#0f9d58',out);
  F(circ(x+64,y+60,16),a,b,'#ffffff',out);F(circ(x+64,y+60,11),a,b,'#4285f4',out);
  [a,b]=sub(t0,t1,0.4,1);T('свежий Chrome',x+270,y+76,52,a,b,{out});}
