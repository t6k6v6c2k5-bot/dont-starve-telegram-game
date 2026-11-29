/* ======================= EP04 DOODLES ======================= */
function plane(x,y,s,t0,t1,out,rot=-8){ // side view, nose to the right
  const g=`rotate(${rot} ${x} ${y})`;
  const pts=(d)=>d; // keep simple
  const body=`M${x-170*s} ${y} Q ${x-175*s} ${y-26*s} ${x-140*s} ${y-30*s} L ${x+130*s} ${y-30*s} Q ${x+185*s} ${y-28*s} ${x+190*s} ${y} Q ${x+185*s} ${y+22*s} ${x+130*s} ${y+24*s} L ${x-140*s} ${y+24*s} Q ${x-172*s} ${y+22*s} ${x-170*s} ${y} Z`;
  const wing=`M${x-10*s} ${y+6*s} L ${x-90*s} ${y+95*s} L ${x-50*s} ${y+95*s} L ${x+60*s} ${y+6*s} Z`;
  const wing2=`M${x-10*s} ${y-20*s} L ${x-70*s} ${y-80*s} L ${x-40*s} ${y-80*s} L ${x+40*s} ${y-20*s} Z`;
  const tail=`M${x-150*s} ${y-28*s} L ${x-185*s} ${y-105*s} L ${x-150*s} ${y-105*s} L ${x-105*s} ${y-30*s} Z`;
  let [a,b]=sub(t0,t1,0,0.4);
  F(wing2,a,b,'#b9c4d2',out); P(wing2,a,b,{strokeWidth:4.5},out);
  F(body,a,b,'#ffffff',out); F(`M${x-170*s} ${y+4*s} L ${x+188*s} ${y+4*s} Q ${x+180*s} ${y+22*s} ${x+130*s} ${y+24*s} L ${x-140*s} ${y+24*s} Z`,a,b,'#dfe7f2',out);
  P(body,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.35,0.65);
  F(tail,a,b,'#e0483e',out); P(tail,a,b,{strokeWidth:4.5},out);
  F(wing,a,b,'#c9d3df',out); P(wing,a,b,{strokeWidth:4.5},out);
  [a,b]=sub(t0,t1,0.6,1);
  for(let i=0;i<7;i++)C(x-100*s+i*30*s,y-8*s,11*s,lerp(a,b,i/7),lerp(a,b,(i+1)/7),{fill:'#9cc7f0',fillStyle:'solid',strokeWidth:2.5},out);
  P(`M${x+150*s} ${y-22*s} q 18 4 ${28*s} ${16*s} l ${-30*s} 0 z`,a,b,{strokeWidth:3,fill:'#9cc7f0',fillStyle:'solid'},out);
  L(x-160*s,y+10*s,x+160*s,y+10*s,a,b,{stroke:'#e0483e',strokeWidth:4},out);
}
function dongle(x,y,s,t0,t1,out){ // USB stick receiver with antenna socket
  let [a,b]=sub(t0,t1,0,0.4);
  const rr=12*s, bodyD=`M${x-90*s+rr} ${y-34*s} h ${150*s-2*rr} q ${rr} 0 ${rr} ${rr} v ${68*s-2*rr} q 0 ${rr} ${-rr} ${rr} h ${-(150*s-2*rr)} q ${-rr} 0 ${-rr} ${-rr} v ${-(68*s-2*rr)} q 0 ${-rr} ${rr} ${-rr} z`;
  F(bodyD,a,b,'#3a3f4b',out); P(bodyD,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.35,0.6);
  F(`M${x+60*s} ${y-22*s} h ${55*s} v ${44*s} h ${-55*s} z`,a,b,'#c9ced6',out); P(`M${x+60*s} ${y-22*s} h ${55*s} v ${44*s} h ${-55*s} z M${x+75*s} ${y-8*s} h 10 M${x+95*s} ${y-8*s} h 10`,a,b,{strokeWidth:4},out);
  T('SDR',x-15*s,y+14*s,40*s,lerp(a,b,0.5),b,{color:'#fff',out,bold:0.6,font:'cap'});
  [a,b]=sub(t0,t1,0.6,1);
  P(`M${x-90*s} ${y} L ${x-130*s} ${y} Q ${x-150*s} ${y} ${x-150*s} ${y-20*s} L ${x-150*s} ${y-60*s}`,a,lerp(a,b,0.5),{strokeWidth:4},out);
  L(x-150*s,y-60*s,x-150*s,y-200*s,lerp(a,b,0.5),b,{strokeWidth:6},out);
  C(x-150*s,y-206*s,14*s,b-0.05,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
}
function radarScreen(x,y,s,t0,t1,out){ // circular radar with plane dots
  let [a,b]=sub(t0,t1,0,0.4);
  F(`M${x-130*s} ${y} a ${130*s} ${130*s} 0 1 0 ${260*s} 0 a ${130*s} ${130*s} 0 1 0 ${-260*s} 0`,a,b,'#16324f',out);
  C(x,y,260*s,a,b,{strokeWidth:6},out);
  [a,b]=sub(t0,t1,0.3,0.6);
  C(x,y,170*s,a,b,{stroke:'#4fd18b',strokeWidth:3},out); C(x,y,85*s,a,b,{stroke:'#4fd18b',strokeWidth:3},out);
  L(x-130*s,y,x+130*s,y,a,b,{stroke:'#4fd18b',strokeWidth:2.5},out); L(x,y-130*s,x,y+130*s,a,b,{stroke:'#4fd18b',strokeWidth:2.5},out);
  [a,b]=sub(t0,t1,0.6,1);
  [[40,-60],[-70,30],[80,50],[-30,-95]].forEach(([dx,dy],i)=>{C(x+dx*s,y+dy*s,16*s,lerp(a,b,i/4),lerp(a,b,(i+1)/4),{fill:'#ffd24a',fillStyle:'solid',stroke:'#ffd24a',strokeWidth:2},out);});
}
function roofAntenna(x,y,s,t0,t1,out){L(x,y,x,y-120*s,t0,lerp(t0,t1,0.5),{strokeWidth:6},out);
  for(let i=0;i<3;i++)L(x-30*s+i*8*s,y-120*s+i*25*s,x+30*s-i*8*s,y-120*s+i*25*s,lerp(t0,t1,0.5+i*0.15),lerp(t0,t1,0.65+i*0.15),{strokeWidth:4},out);}
function ear(x,y,s,t0,t1,out){const d=`M${x+30*s} ${y+60*s} C ${x+60*s} ${y+30*s} ${x+70*s} ${y-20*s} ${x+60*s} ${y-50*s} C ${x+45*s} ${y-95*s} ${x-35*s} ${y-95*s} ${x-45*s} ${y-40*s} C ${x-50*s} ${y-10*s} ${x-30*s} ${y} ${x-25*s} ${y+20*s}`;
  F(d+' Z',t0,t1,'#f6c7a8',out); P(d+' Z',t0,t1,{strokeWidth:6},out); P(`M${x-10*s} ${y-30*s} C ${x+5*s} ${y-55*s} ${x+35*s} ${y-45*s} ${x+30*s} ${y-15*s} C ${x+25*s} ${y+5*s} ${x+5*s} ${y+5*s} ${x+5*s} ${y+20*s}`,lerp(t0,t1,0.5),t1,{strokeWidth:5},out);}

/* ======================= EP04 SCENES ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover
  let o=END(0); scene(o);
  T('Какой самолёт',CX,400,104,-1,-0.6,{out:o});
  T('над домом?',CX,515,104,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-220} 545 Q ${CX} 567 ${CX+220} 539`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  plane(470,700,1.05,-1,-0.6,o,-6);
  smallCloud(160,700,0.8,-1,-0.6,o); smallCloud(760,860,0.7,-1,-0.6,o);
  ground(70,840,1250,-1,-0.6,o);
  house(330,1250,0.95,-1,-0.6,o); pine(140,1250,0.9,-1,-0.6,o); pine(700,1250,1.0,-1,-0.6,o);
  T('?',600,1040,140,S(0,1.2),S(0,1.6),{color:RED,out:o});
  // L1 plane broadcasts where / altitude / speed
  o=END(1); scene(o);
  plane(470,560,1.25,S(1,0),S(1,0.8),o,-4);
  waves(470,700,1.3,S(1,0.8),S(1,1.4),o,1,'#f39c12'); waves(470,700,1.3,S(1,0.8),S(1,1.4),o,-1,'#f39c12');
  chip(70,900,260,100,'координаты',S(1,W(1,9)-0.3),S(1,W(1,9)+0.2),o,{size:50});
  chip(340,900,230,100,'высота',S(1,W(1,10)-0.3),S(1,W(1,10)+0.2),o,{size:50});
  chip(590,900,230,100,'скорость',S(1,W(1,12)-0.3),S(1,W(1,12)+0.2),o,{size:50});
  T('ADS-B, 1090 МГц',CX,1130,64,S(1,2.4),S(1,3.0),{color:BLUE,out:o});
  // L2 USB receiver the size of a flash drive
  o=END(2); scene(o);
  dongle(470,950,2.2,S(2,0),S(2,1.0),o);
  T('USB-приёмник',CX,340,96,S(2,0.3),S(2,0.9),{out:o});
  T('размером с флешку',CX,450,66,S(2,1.2),S(2,1.8),{out:o});
  // L3 program decodes, Claude reads list of aircraft
  o=END(3); scene(o);
  table(270,1150,380,S(3,0),S(3,0.3),o);
  laptop(270,1150,1.35,S(3,0),S(3,0.7),o);
  radarScreen(270,810,0.7,S(3,0.3),S(3,1.0),o);
  T('декодирует сигнал',270,1320,52,S(3,0.8),S(3,1.4),{out:o});
  cloud(650,560,0.95,S(3,1.0),S(3,1.6),o);
  T('Claude',650,585,84,S(3,1.4),S(3,1.8),{color:BLUE,out:o});
  A(420,850,560,660,S(3,2.4),S(3,2.8),{stroke:INK},o,-0.1);
  chip(500,760,340,90,'список самолётов',S(3,2.8),S(3,3.4),o,{size:44});
  // L4 Q&A
  o=END(4); scene(o);
  house(300,1250,1.0,S(4,0),S(4,0.6),o); ground(70,840,1250,S(4,0),S(4,0.3),o);
  plane(580,1060,0.5,S(4,0.2),S(4,0.7),o,-6);
  cloud(730,880,0.45,S(4,1.6),S(4,2.0),o); T('Claude',730,893,40,S(4,1.8),S(4,2.0),{color:BLUE,out:o});
  bubble(90,330,560,140,S(4,0.6),S(4,1.0),o,{tailX:250,tailDir:-1});
  T('Что гудит над домом?',370,420,58,S(4,1.0),S(4,1.6),{out:o});
  bubble(230,550,600,220,S(4,2.0),S(4,2.4),o,{fill:'#e6f4ea',tailX:660,tailDir:1});
  T('Claude:',270,605,42,S(4,2.3),S(4,2.5),{color:BLUE,anchor:'start',out:o});
  T('Позывной ABC123',530,665,52,S(4,2.4),S(4,2.8),{color:DGRN,out:o,font:'cap',bold:0});
  T('10 600 м · 840 км/ч',530,735,50,S(4,2.8),S(4,3.3),{color:DGRN,out:o,font:'cap',bold:0});
  T('пример',760,520,44,S(4,2.4),S(4,2.8),{color:'#888',out:o});
  // L5 rooftop antenna, 100+ km range
  o=END(5); scene(o);
  ground(70,840,1250,S(5,0),S(5,0.3),o);
  house(CX,1250,1.1,S(5,0),S(5,0.7),o);
  roofAntenna(CX-70,1250-198-80,1.0,S(5,0.6),S(5,1.0),o);
  A(240,600,365,830,S(5,1.9),S(5,2.4),{stroke:BLUE,strokeWidth:5},o,0.1); A(700,660,410,835,S(5,2.1),S(5,2.6),{stroke:BLUE,strokeWidth:5},o,-0.1);
  T('сигнал → антенна',CX,1330,52,S(5,2.4),S(5,2.9),{color:BLUE,out:o});
  T('100+ км',CX,420,140,S(5,W(5,6)-0.4),S(5,W(5,6)+0.3),{color:RED,out:o});
  plane(170,560,0.35,S(5,1.4),S(5,1.8),o,-6); plane(760,620,0.35,S(5,1.6),S(5,2.0),o,-6);
  // L6 receive only + CTA
  o=S(6,2.35); scene(o);
  ear(330,800,2.2,S(6,0),S(6,0.6),o);
  waves(560,760,1.4,S(6,0.4),S(6,0.9),o,-1);
  T('только слушаем',CX,1080,84,S(6,0.5),S(6,1.1),{color:DGRN,out:o});
  promptikCTA2(S,W,tl,6,CX,2.15);
  buildCaps(tl);
};
function promptikCTA2(S,W,tl,line,CX,start){
  const S2=(i,off)=>S(i,start+off), W2=(i,k)=>W(i,k)-start;
  promptikCTA(S2,W2,tl,line,CX);
}
