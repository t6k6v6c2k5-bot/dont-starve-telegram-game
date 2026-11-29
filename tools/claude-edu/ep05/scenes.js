/* ======================= EP05 SCENES (TV) ======================= */
const CX=455;
function speaker(x,y,s,t0,t1,out,waves_=2){F(`M${x-30*s} ${y-20*s} h ${24*s} l ${30*s} ${-26*s} v ${92*s} l ${-30*s} ${-26*s} h ${-24*s} z`,t0,t1,'#ffd76a',out);
  P(`M${x-30*s} ${y-20*s} h ${24*s} l ${30*s} ${-26*s} v ${92*s} l ${-30*s} ${-26*s} h ${-24*s} z`,t0,t1,{strokeWidth:5},out);
  for(let i=1;i<=waves_;i++)P(`M${x+40*s+i*18*s} ${y-18*s-i*10*s} q ${22*s} ${30*s+i*10*s} 0 ${76*s+i*20*s}`,lerp(t0,t1,0.5+i*0.2),lerp(t0,t1,0.7+i*0.15),{strokeWidth:5},out);}
function powerIcon(x,y,s,t0,t1,out){P(`M${x-38*s} ${y-30*s} A ${50*s} ${50*s} 0 1 0 ${x+38*s} ${y-30*s}`,t0,lerp(t0,t1,0.7),{stroke:RED,strokeWidth:8},out);L(x,y-60*s,x,y,lerp(t0,t1,0.6),t1,{stroke:RED,strokeWidth:8},out);}
function terminal(x,y,w,h,t0,t1,out,line){F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.4),'#1e2430',out);
  P(`M${x} ${y} h ${w} v ${h} h ${-w} z M${x} ${y+34} h ${w}`,t0,lerp(t0,t1,0.5),{strokeWidth:5},out);
  for(let i=0;i<3;i++)C(x+22+i*24,y+17,13,lerp(t0,t1,0.4),lerp(t0,t1,0.5),{fill:[RED,YEL,GRN][i],fillStyle:'solid',strokeWidth:2},out);
  T(line,x+24,y+90,46,lerp(t0,t1,0.5),t1,{anchor:'start',color:'#4fd18b',out,font:'cap',bold:0});}
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover
  let o=END(0); scene(o);
  T('Пульт не нужен.',CX,400,104,-1,-0.6,{out:o});
  T('Claude включит сам.',CX,515,98,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-260} 545 Q ${CX} 567 ${CX+260} 539`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  tv(CX,870,0.95,-1,-0.6,o,{show:(x,y,w,h,a,b)=>{F(`M${x-60} ${y-42} h 120 v 84 h -120 z`,a,b,'#e0483e',o);playIcon(x+4,y,0.9,a,b,o);}});
  ground(70,840,1250,-1,-0.6,o);
  F('M245 1060 h 420 v 110 h -420 z',-1,-0.6,'#c8925f',o); P('M245 1060 h 420 v 110 h -420 z M455 1060 v 110 M275 1170 v 80 M635 1170 v 80',-1,-0.6,{stroke:WOOD,strokeWidth:5},o);
  F('M107 840 h 66 v 126 h -66 z',-1,-0.6,'#3a3f4b',o); F('M113 852 h 54 v 100 h -54 z',-1,-0.6,'#eef3fb',o); P('M115 840 h 50 q 8 0 8 8 v 110 q 0 8 -8 8 h -50 q -8 0 -8 -8 v -110 q 0 -8 8 -8 z',-1,-0.6,{strokeWidth:4},o);
  R(120,866,40,14,-1,-0.6,{stroke:BLUE,strokeWidth:2.5,fill:'#cfe0fb',fillStyle:'solid'},o);
  remote(760,1120,0.55,-1,-0.6,o); L(700,1000,820,1240,-1,-0.6,{stroke:RED,strokeWidth:9},o);
  bubble(80,600,440,130,S(0,0.4),S(0,0.8),o,{tailX:120,tailDir:-1});
  T('Включи на YouTube',300,652,52,S(0,0.8),S(0,1.3),{out:o}); T('музыку для учёбы',300,708,52,S(0,1.1),S(0,1.6),{out:o});
  // L1 open free project, home network
  o=END(1); scene(o);
  T('открытый бесплатный проект',CX,340,64,S(1,0),S(1,0.6),{out:o});
  laptop(210,1130,1.3,S(1,0.4),S(1,1.0),o); table(210,1130,330,S(1,0.4),S(1,0.6),o);
  router(CX,800,1.3,S(1,0.9),S(1,1.4),o);
  tv(680,1040,0.7,S(1,1.2),S(1,1.8),o);
  for(let i=1;i<=3;i++)P(`M${CX-24*i} ${690-12*i} Q ${CX} ${670-26*i} ${CX+24*i} ${690-12*i}`,S(1,1.4+i*0.1),S(1,1.5+i*0.1),{stroke:GRN,strokeWidth:5},o);
  A(330,960,360,850,S(1,W(1,6)-0.2),S(1,W(1,6)+0.2),{stroke:BLUE,strokeWidth:6},o,0);
  A(560,840,620,920,S(1,W(1,7)),S(1,W(1,7)+0.4),{stroke:BLUE,strokeWidth:6},o,0);
  T('домашняя сеть',CX,560,60,S(1,W(1,9)-0.3),S(1,W(1,9)+0.3),{color:DGRN,out:o});
  // L2 brands
  o=END(2); scene(o);
  tv(CX,560,0.8,S(2,0),S(2,0.6),o,{show:(x,y,w,h,a,b)=>playIcon(x,y,1.0,a,b,o)});
  const br=[['LG',1],['Samsung',2],['Roku',3],['Android TV',4],['Fire TV',7]];
  br.forEach(([n,k],i)=>{const col=i%2, row=Math.floor(i/2); const x=i===4?CX-150:90+col*400, y=830+row*140;
    chip(x,y,300,100,n,S(2,W(2,k)-0.2),S(2,W(2,k)+0.25),o,{size:50});});
  // L3 search by title, foreign services; no Kinopoisk/ivi
  o=END(3); scene(o);
  F('M100 330 h 710 v 110 h -710 z',S(3,0),S(3,0.3),'#ffffff',o);
  P('M120 330 h 670 q 20 0 20 20 v 70 q 0 20 -20 20 h -670 q -20 0 -20 -20 v -70 q 0 -20 20 -20 z',S(3,0),S(3,0.4),{strokeWidth:5},o);
  C(160,385,46,S(3,0.3),S(3,0.5),{strokeWidth:5},o); L(176,401,196,421,S(3,0.4),S(3,0.6),{strokeWidth:6},o);
  T('название сериала…',220,402,54,S(3,0.5),S(3,1.1),{anchor:'start',color:'#777',out:o});
  chip(90,520,320,100,'Netflix',S(3,W(3,6)-0.2),S(3,W(3,6)+0.3),o,{size:52});
  chip(450,520,320,100,'YouTube',S(3,W(3,7)-0.2),S(3,W(3,7)+0.3),o,{size:52});
  chip(200,650,510,100,'и другие зарубежные сервисы',S(3,W(3,9)-0.2),S(3,W(3,11)),o,{size:38});
  const tn=W(3,12);
  chip(90,860,320,100,'Кинопоиск',S(3,tn-0.2),S(3,tn+0.3),o,{size:50,color:'#555'});
  chip(450,860,320,100,'ivi',S(3,tn),S(3,tn+0.4),o,{size:60,color:'#555'});
  for(const [cx,dt] of [[390,0.4],[750,0.5]]){L(cx-26,846,cx+26,898,S(3,tn+dt),S(3,tn+dt+0.15),{stroke:RED,strokeWidth:9},o);L(cx+26,846,cx-26,898,S(3,tn+dt+0.1),S(3,tn+dt+0.25),{stroke:RED,strokeWidth:9},o);}
  T('нет',CX,1080,80,S(3,tn+0.6),S(3,tn+0.9),{color:RED,out:o});
  // L4 volume + power = remote by words
  o=END(4); scene(o);
  speaker(230,700,2.0,S(4,W(4,1)-0.2),S(4,W(4,1)+0.4),o,3);
  powerIcon(640,720,1.8,S(4,W(4,3)-0.2),S(4,W(4,3)+0.4),o);
  T('громкость',230,900,60,S(4,W(4,1)),S(4,W(4,1)+0.4),{out:o}); T('выключение',640,900,60,S(4,W(4,3)),S(4,W(4,3)+0.4),{out:o});
  remote(300,1150,0.65,S(4,W(4,4)),S(4,W(4,4)+0.4),o);
  T('пульт — словами',560,1180,60,S(4,W(4,5)),S(4,W(4,5)+0.5),{color:BLUE,out:o});
  // L5 same network + one-time terminal setup
  o=END(5); scene(o);
  laptop(200,900,1.0,S(5,0),S(5,0.6),o); table(200,900,280,S(5,0),S(5,0.3),o);
  router(CX,660,0.8,S(5,0.4),S(5,0.9),o);
  tv(690,840,0.5,S(5,0.6),S(5,1.1),o);
  for(let i=1;i<=3;i++)P(`M${CX-22*i} ${600-10*i} Q ${CX} ${582-24*i} ${CX+22*i} ${600-10*i}`,S(5,W(5,3)-0.1+i*0.08),S(5,W(5,3)+i*0.08),{stroke:GRN,strokeWidth:5},o);
  A(300,820,380,690,S(5,W(5,3)),S(5,W(5,3)+0.4),{stroke:BLUE,strokeWidth:6},o,0); A(530,690,620,760,S(5,W(5,4)),S(5,W(5,4)+0.4),{stroke:BLUE,strokeWidth:6},o,0);
  T('одна сеть',CX,470,60,S(5,W(5,3)-0.2),S(5,W(5,3)+0.3),{color:DGRN,out:o});
  terminal(120,1040,680,150,S(5,W(5,8)-0.3),S(5,W(5,8)+0.6),o,'$ stv setup');
  T('один раз',700,1250,52,S(5,W(5,9)),S(5,W(5,9)+0.4),{color:'#777',out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
