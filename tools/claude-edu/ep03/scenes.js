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
  bubble(470,700,330,190,-1,-0.6,o,{tailX:560,tailDir:-1});
  engineIcon(635,800,1.0,-1,-0.6,o);
  for(let i=0;i<3;i++)L(540+i*95,690-((i%2)*10),555+i*95,668-((i%2)*10),S(0,0.4+i*0.2),S(0,0.6+i*0.2),{stroke:'#f39c12',strokeWidth:6},o);
  // L1 adapter goes into the port under the steering wheel
  o=END(1); scene(o);
  T('разъём обычно под рулём',CX,340,76,S(1,0),S(1,0.6),{out:o});
  steering(CX,900,1.0,S(1,0),S(1,1.0),o);
  const px=CX+150, py=1060;
  F(`M${px-80} ${py} h 160 v 46 h -160 z`,S(1,1.0),S(1,1.2),'#1f2229',o);
  P(`M${px-80} ${py} h 160 v 46 h -160 z`,S(1,1.0),S(1,1.3),{stroke:'#e7c46a',strokeWidth:4},o);
  T('OBD-II',px,py+110,60,S(1,1.2),S(1,1.6),{out:o});
  adapter(px,py-210,1.0,S(1,1.6),S(1,2.4),o);
  A(px-150,py-260,px-90,py-60,S(1,2.4),S(1,2.8),{stroke:RED},o,-0.2);
  T('недорогой адаптер',250,640,58,S(1,2.6),S(1,3.2),{out:o,rot:-4});
  // L2 reads codes + sensors, bluetooth to the laptop
  o=END(2); scene(o);
  adapter(230,1110,1.6,S(2,0),S(2,0.6),o);
  chip(80,560,330,100,'коды ошибок',S(2,0.6),S(2,1.1),o,{size:52});
  chip(80,700,330,100,'датчики',S(2,1.0),S(2,1.5),o,{size:52});
  A(380,1000,520,1080,S(2,1.6),S(2,2.1),{stroke:BLUE,strokeWidth:7},o,0.2);
  table(640,1170,360,S(2,2.0),S(2,2.3),o);
  laptop(640,1170,1.25,S(2,2.2),S(2,2.9),o);
  T('ноутбук',640,960,64,S(2,2.8),S(2,3.3),{out:o});
  // L3 Claude reads errors via MCP and explains
  o=END(3); scene(o);
  laptop(230,1170,1.2,S(3,0),S(3,0.6),o); table(230,1170,330,S(3,0),S(3,0.3),o);
  cloud(640,600,0.95,S(3,0.4),S(3,1.0),o);
  T('Claude',640,625,84,S(3,0.9),S(3,1.3),{color:BLUE,out:o});
  // MCP plug
  F('M420 880 h 70 v 50 h -70 z',S(3,1.2),S(3,1.5),'#ffd76a',o);
  P('M420 880 h 70 v 50 h -70 z M440 880 v -26 M470 880 v -26 M455 930 v 40',S(3,1.2),S(3,1.6),{strokeWidth:5},o);
  T('MCP-сервер',455,1010,52,S(3,1.4),S(3,1.8),{color:DGRN,out:o});
  A(330,1010,420,930,S(3,1.6),S(3,1.9),{stroke:INK},o,0);
  A(490,860,580,680,S(3,1.8),S(3,2.2),{stroke:INK},o,0);
  bubble(470,1040,360,150,S(3,2.4),S(3,2.8),o,{fill:'#e6f4ea',tailX:520,tailDir:-1});
  T('объясняю',650,1100,56,S(3,2.8),S(3,3.2),{color:DGRN,out:o});
  T('простыми словами',650,1160,50,S(3,3.0),S(3,3.5),{color:DGRN,out:o});
  // L4 P0302 example: spark plug + coil
  o=END(4); scene(o);
  F('M110 330 h 690 v 230 h -690 z',S(4,0),S(4,0.2),'#fff7e0',o);
  P('M126 330 h 658 q 16 0 16 16 v 198 q 0 16 -16 16 h -658 q -16 0 -16 -16 v -198 q 0 -16 16 -16 z',S(4,0),S(4,0.4),{strokeWidth:5,stroke:'#f39c12'},o);
  T('P0302',CX,450,120,S(4,0.2),S(4,0.8),{color:RED,out:o,font:'cap',bold:0});
  T('пропуски зажигания, 2-й цилиндр',CX,520,46,S(4,0.9),S(4,1.6),{out:o});
  sparkPlug(290,1200,2.6,S(4,1.7),S(4,2.4),o); coil(620,1200,2.4,S(4,1.9),S(4,2.6),o);
  T('свеча',290,1300,60,S(4,2.3),S(4,2.7),{out:o}); T('катушка',620,1300,60,S(4,2.5),S(4,2.9),{out:o});
  P('M210 700 l 20 22 l 36 -44',S(4,2.7),S(4,2.9),{stroke:GRN,strokeWidth:9},o);
  P('M540 700 l 20 22 l 36 -44',S(4,2.9),S(4,3.1),{stroke:GRN,strokeWidth:9},o);
  // L5 read-only + parked
  o=END(5); scene(o);
  ground(70,840,1250,S(5,0),S(5,0.3),o);
  car(370,1250,0.9,S(5,0),S(5,0.8),o);
  parkingSign(760,1250,0.9,S(5,0.3),S(5,0.9),o);
  T('только чтение',CX,380,86,S(5,0.6),S(5,1.2),{color:DGRN,out:o});
  T('только на стоянке',CX,490,74,S(5,1.0),S(5,1.6),{out:o});
  // battery warning
  F('M600 640 h 200 v 120 h -200 z',S(5,W(5,8)-0.3),S(5,W(5,8)),'#ffe9a8',o);
  P('M600 640 h 200 v 120 h -200 z M640 640 v -20 h 30 v 20 M730 640 v -20 h 30 v 20',S(5,W(5,8)-0.3),S(5,W(5,8)+0.2),{strokeWidth:5},o);
  T('−',650,725,80,S(5,W(5,8)),S(5,W(5,8)+0.2),{out:o}); T('+',745,725,70,S(5,W(5,8)),S(5,W(5,8)+0.2),{out:o});
  L(580,620,820,780,S(5,W(5,10)),S(5,W(5,10)+0.25),{stroke:RED,strokeWidth:9},o);
  T('не оставляй адаптер',700,860,48,S(5,W(5,9)),S(5,W(5,9)+0.6),{out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};

