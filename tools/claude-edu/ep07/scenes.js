/* ======================= EP07 SCENES (5 things listicle) ======================= */
const CX=455;
function badge(n,t0,t1,out){C(140,370,150,t0,t1,{fill:YEL,fillStyle:'solid',strokeWidth:5},out);T(String(n),140,405,100,t0,t1,{out,font:'cap',bold:0});}
function head(n,title,t0,out){badge(n,t0,t0+0.3,out);T(title,240,405,92,t0+0.1,t0+0.5,{anchor:'start',out});}
function bookmark(x,y,s,t0,t1,out){const d=`M${x-40*s} ${y-60*s} h ${80*s} v ${130*s} l ${-40*s} ${-34*s} l ${-40*s} ${34*s} z`;F(d,t0,t1,RED,out);P(d,t0,t1,{strokeWidth:5},out);}
function progress(i,t0,out){ // 5 dots showing position in the list
  for(let k=1;k<=5;k++)C(CX-120+(k-1)*60,1300,k===i?30:20,t0,t0+0.2,{fill:k<=i?BLUE:'#d7dce3',fillStyle:'solid',strokeWidth:2.5},out);}
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: "5 вещей + Claude" with mini collage
  let o=END(0); scene(o);
  T('5 вещей,',CX,390,120,-1,-0.6,{color:RED,out:o});
  T('к которым можно',CX,490,72,-1,-0.6,{out:o});
  T('подключить Claude',CX,575,80,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 605 Q ${CX} 627 ${CX+300} 599`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  car(185,900,0.55,-1,-0.6,o);
  tv(455,830,0.42,-1,-0.6,o,{show:(x,y,w,h,a,b)=>{F(`M${x-34} ${y-24} h 68 v 48 h -68 z`,a,b,'#e0483e',o);playIcon(x+2,y,0.5,a,b,o);}});
  printer3d(720,920,0.42,-1,-0.6,o,{layers:10,lt0:-1,lt1:-0.7});
  plane(330,1110,0.55,-1,-0.6,o,-8);
  radio(640,1140,0.65,-1,-0.6,o,{lit:true});
  // 1 car
  o=END(1); scene(o); head(1,'Машина',S(1,0),o); progress(1,S(1,0),o);
  ground(70,840,1180,S(1,0.1),S(1,0.3),o);
  car(400,1180,1.05,S(1,0.1),S(1,0.6),o);
  bubble(470,540,330,190,S(1,W(1,1)-0.2),S(1,W(1,1)+0.1),o,{tailX:560,tailDir:-1});
  engineIcon(635,640,1.0,S(1,W(1,1)),S(1,W(1,1)+0.3),o);
  chip(90,560,360,100,'P0302: пропуски',S(1,W(1,2)),S(1,W(1,3)+0.2),o,{size:46,color:RED});
  // 2 TV
  o=END(2); scene(o); head(2,'Телевизор',S(2,0),o); progress(2,S(2,0),o);
  tv(CX,780,1.0,S(2,0.1),S(2,0.6),o,{show:(x,y,w,h,a,b)=>{F(`M${x-70} ${y-48} h 140 v 96 h -140 z`,S(2,W(2,2)),S(2,W(2,2)+0.2),'#e0483e',o);playIcon(x+4,y,1.0,S(2,W(2,2)),S(2,W(2,2)+0.25),o);}});
  bubble(150,1010,610,130,S(2,W(2,3)),S(2,W(2,3)+0.3),o,{tailX:400,tailDir:-1});
  T('«Включи музыку для учёбы»',CX,1090,46,S(2,W(2,3)+0.1),S(2,W(2,5)+0.2),{out:o});
  // 3 3D printer
  o=END(3); scene(o); head(3,'3D-принтер',S(3,0),o); progress(3,S(3,0),o);
  ground(80,830,1230,S(3,0.1),S(3,0.3),o);
  printer3d(380,1230,1.0,S(3,0.1),S(3,0.6),o,{layers:10,lt0:S(3,W(3,3)),lt1:S(3,W(3,5)+0.2)});
  hookRender(640,560,0.7,S(3,W(3,1)),S(3,W(3,2)+0.1),o);
  T('чертёж',700,770,52,S(3,W(3,1)+0.2),S(3,W(3,2)+0.3),{color:DGRN,out:o});
  // 4 planes
  o=END(4); scene(o); head(4,'USB-приёмник',S(4,0),o); progress(4,S(4,0),o);
  dongle(370,1060,1.5,S(4,0.1),S(4,0.6),o);
  plane(520,620,0.85,S(4,W(4,3)),S(4,W(4,3)+0.5),o,-8);
  A(400,660,170,725,S(4,W(4,4)),S(4,W(4,4)+0.4),{stroke:BLUE,strokeWidth:6,strokeLineDash:[14,10]},o,0.2);
  chip(440,800,400,100,'рейс · высота',S(4,W(4,5)),S(4,W(4,6)+0.2),o,{size:46,color:BLUE});
  house(700,1260,0.6,S(4,W(4,5)),S(4,W(4,6)+0.2),o);
  // 5 radio in forest → station at home
  o=END(5); scene(o); head(5,'Рация',S(5,0),o); progress(5,S(5,0),o);
  ground(70,840,1180,S(5,0.1),S(5,0.3),o);
  pine(110,1180,0.75,S(5,0.1),S(5,0.5),o); pine(230,1180,0.95,S(5,0.15),S(5,0.55),o);
  radio(370,1095,1.0,S(5,W(5,1)-0.2),S(5,W(5,1)+0.3),o,{lit:true});
  T('нет сети',300,820,56,S(5,W(5,5)),S(5,W(5,6)+0.2),{color:RED,out:o});
  house(650,1180,1.15,S(5,W(5,7)-0.3),S(5,W(5,7)+0.2),o,{cut:true});
  table(650,1150,220,S(5,W(5,8)-0.1),S(5,W(5,8)+0.1),o); laptop(650,1150,0.85,S(5,W(5,8)-0.1),S(5,W(5,8)+0.3),o);
  for(let i=0;i<3;i++)P(`M${440+i*36} ${960-i*14} q 14 -16 28 0`,S(5,W(5,7)+i*0.12),S(5,W(5,7)+i*0.12+0.15),{stroke:BLUE,strokeWidth:5},o);
  A(450,900,520,930,S(5,W(5,7)+0.3),S(5,W(5,7)+0.6),{stroke:BLUE,strokeWidth:5},o,-0.4);
  T('компьютер дома',650,1250,48,S(5,W(5,8)),S(5,W(5,9)+0.2),{color:DGRN,out:o});
  // 6 CTA: save + KLOD
  o=99; scene(o); const i6=6;
  bookmark(170,400,1.0,S(i6,0),S(i6,0.3),o);
  T('Сохрани,',260,390,88,S(i6,0.05),S(i6,0.4),{anchor:'start',out:o});
  T('чтобы не потерять',260,470,60,S(i6,0.3),S(i6,W(i6,3)+0.1),{anchor:'start',out:o});
  T('Инструкции ко всем пяти —',CX,600,58,S(i6,W(i6,4)),S(i6,W(i6,4)+0.5),{color:BLUE,out:o});
  const tk=W(i6,5);
  R(100,660,710,200,S(i6,tk-0.1),S(i6,tk+0.2),{strokeWidth:5,fill:'#ffffff',fillStyle:'solid'},o);
  C(185,760,96,S(i6,tk),S(i6,tk+0.2),{fill:YEL,fillStyle:'solid',strokeWidth:4},o);
  T('ты',185,776,46,S(i6,tk+0.1),S(i6,tk+0.3),{out:o});
  T('КЛОД',260,810,150,S(i6,W(i6,6)-0.1),S(i6,W(i6,6)+0.4),{anchor:'start',color:RED,out:o});
  P('M270 844 Q 400 864 530 840',S(i6,W(i6,6)+0.4),S(i6,W(i6,6)+0.7),{stroke:YEL,strokeWidth:14,roughness:1.4},o);
  T('в комментариях',CX,960,64,S(i6,W(i6,7)),S(i6,W(i6,8)+0.3),{out:o});
  P('M730 650 c -12 -22 -44 -10 -30 14 l 30 30 l 30 -30 c 14 -24 -18 -36 -30 -14',S(i6,W(i6,8)),S(i6,W(i6,8)+0.3),{stroke:RED,strokeWidth:4,fill:'#f7b4b4',fillStyle:'solid'},o);
  buildCaps(tl);
};
