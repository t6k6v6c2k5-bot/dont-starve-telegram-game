/* ======================= EP03 SCENES ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: hook + car + glowing check-engine
  let o=END(0); scene(o);
  T('Горит «Чек»?',CX,420,110,-1,-0.6,{color:RED,out:o});
  T('Спроси Claude.',CX,545,104,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-230} 575 Q ${CX} 597 ${CX+230} 569`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  smallCloud(160,260,0.8,-1,-0.6,o); smallCloud(720,240,0.6,-1,-0.6,o);
  ground(70,840,1250,-1,-0.6,o);
  car(450,1250,1.15,-1,-0.6,o);
  bubble(470,780,330,190,-1,-0.6,o,{tailX:560,tailDir:-1});
  engineIcon(635,880,1.0,-1,-0.6,o);
  for(let i=0;i<3;i++)L(540+i*95,770-((i%2)*10),555+i*95,748-((i%2)*10),S(0,0.4+i*0.2),S(0,0.6+i*0.2),{stroke:'#f39c12',strokeWidth:6},o);
  // L1 cheap adapter → port under the steering wheel
  o=END(1); scene(o);
  T('недорогой адаптер',CX,340,84,S(1,0),S(1,0.6),{out:o});
  steering(CX,820,1.0,S(1,0.2),S(1,1.1),o);
  const px=CX, py=1080;
  adapter(px-230,py-40,1.0,S(1,0.6),S(1,1.4),o);
  F(`M${px-80} ${py} h 160 v 46 h -160 z`,S(1,W(1,4)-0.2),S(1,W(1,4)),'#1f2229',o);
  P(`M${px-80} ${py} h 160 v 46 h -160 z`,S(1,W(1,4)-0.2),S(1,W(1,4)+0.1),{stroke:'#e7c46a',strokeWidth:4},o);
  A(px-150,py-60,px-90,py+10,S(1,W(1,4)),S(1,W(1,4)+0.4),{stroke:RED},o,-0.3);
  T('разъём OBD-II обычно под рулём',CX,1210,52,S(1,W(1,4)),S(1,W(1,4)+0.7),{out:o});
  // L2 reads codes + sensors → laptop; clone warning
  o=END(2); scene(o);
  adapter(230,980,1.6,S(2,0),S(2,0.6),o);
  chip(80,420,330,100,'коды ошибок',S(2,0.6),S(2,1.1),o,{size:52});
  chip(80,560,330,100,'датчики',S(2,1.0),S(2,1.5),o,{size:52});
  A(380,880,520,960,S(2,1.6),S(2,2.1),{stroke:BLUE,strokeWidth:7},o,0.2);
  table(640,1060,360,S(2,2.0),S(2,2.3),o);
  laptop(640,1060,1.25,S(2,2.2),S(2,2.9),o);
  T('ноутбук',640,850,64,S(2,2.8),S(2,3.3),{out:o});
  chip(460,420,380,100,'клоны — не всегда!',S(2,1.4),S(2,1.9),o,{size:46,color:RED});
  // L3 Claude reads errors via MCP and explains
  o=END(3); scene(o);
  laptop(230,1050,1.2,S(3,0),S(3,0.6),o); table(230,1050,330,S(3,0),S(3,0.3),o);
  cloud(640,480,0.95,S(3,0.4),S(3,1.0),o);
  T('Claude',640,505,84,S(3,0.9),S(3,1.3),{color:BLUE,out:o});
  F('M420 760 h 70 v 50 h -70 z',S(3,1.2),S(3,1.5),'#ffd76a',o);
  P('M420 760 h 70 v 50 h -70 z M440 760 v -26 M470 760 v -26 M455 810 C 455 850 400 860 380 880',S(3,1.2),S(3,1.6),{strokeWidth:5},o);
  T('MCP-сервер',405,730,52,S(3,1.4),S(3,1.8),{color:DGRN,anchor:'end',out:o});
  A(455,734,515,585,S(3,1.8),S(3,2.2),{stroke:INK},o,0);
  T('объясняю',690,650,56,S(3,2.6),S(3,3.0),{color:DGRN,out:o});
  T('простыми словами',690,710,46,S(3,2.9),S(3,3.4),{color:DGRN,out:o});
  // L4 P0302 example: spark plug + coil
  o=END(4); scene(o);
  F('M110 330 h 690 v 230 h -690 z',S(4,0),S(4,0.2),'#fff7e0',o);
  P('M126 330 h 658 q 16 0 16 16 v 198 q 0 16 -16 16 h -658 q -16 0 -16 -16 v -198 q 0 -16 16 -16 z',S(4,0),S(4,0.4),{strokeWidth:5,stroke:'#f39c12'},o);
  T('P0302',CX,450,120,S(4,0.2),S(4,0.8),{color:RED,out:o,font:'cap',bold:0});
  T('пропуски зажигания, 2-й цилиндр',CX,520,46,S(4,0.9),S(4,1.6),{out:o});
  engineIcon(CX,700,1.5,S(4,1.0),S(4,1.6),o);
  sparkPlug(290,1200,2.6,S(4,W(4,8)-0.3),S(4,W(4,8)+0.3),o); coil(620,1200,2.4,S(4,W(4,10)-0.3),S(4,W(4,10)+0.3),o);
  T('1. свеча',290,1300,60,S(4,W(4,8)),S(4,W(4,8)+0.4),{out:o}); T('2. катушка',620,1300,60,S(4,W(4,10)),S(4,W(4,10)+0.4),{out:o});
  // L5 read-only + parked
  o=END(5); scene(o);
  ground(70,840,1250,S(5,0),S(5,0.3),o);
  car(370,1250,0.9,S(5,0),S(5,0.8),o);
  parkingSign(760,1250,0.9,S(5,0.3),S(5,0.9),o);
  T('только чтение',CX,380,86,S(5,0.6),S(5,1.2),{color:DGRN,out:o});
  T('только на стоянке',CX,490,74,S(5,1.0),S(5,1.6),{out:o});
  // battery warning
  F('M600 640 h 200 v 120 h -200 z',S(5,W(5,7)-0.3),S(5,W(5,7)),'#ffe9a8',o);
  P('M600 640 h 200 v 120 h -200 z M640 640 v -20 h 30 v 20 M730 640 v -20 h 30 v 20',S(5,W(5,7)-0.3),S(5,W(5,7)+0.2),{strokeWidth:5},o);
  T('−',690,725,70,S(5,W(5,7)),S(5,W(5,7)+0.2),{out:o}); T('+',780,725,60,S(5,W(5,7)),S(5,W(5,7)+0.2),{out:o});
  F('M612 652 h 40 v 96 h -40 z',S(5,W(5,11)),S(5,W(5,11)+0.2),'#e0483e',o);
  A(740,660,740,760,S(5,W(5,11)),S(5,W(5,11)+0.3),{stroke:RED,strokeWidth:7},o,0);
  T('не оставляй в разъёме',640,850,44,S(5,W(5,7)),S(5,W(5,7)+0.6),{out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};

