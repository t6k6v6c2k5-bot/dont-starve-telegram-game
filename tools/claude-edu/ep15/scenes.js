/* ======================= EP15 SCENES (Claude rents robotic telescopes) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: nebula photo "shot by Claude" + hook
  let o=END(0); scene(o);
  T('Нет телескопа?',CX,345,104,-1,-0.6,{color:RED,out:o});
  T('Claude снимет космос сам',CX,440,64,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-290} 470 Q ${CX} 492 ${CX+290} 464`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  photo(135,520,640,560,-1,-0.6,o,{label:'снял Claude',s:1.25,seed:4});
  redditTag(470,535,-1,-0.6,o,{votes:'2862'});
  klodSticker(CX,1135,-1,-0.6,o);
  // L1 Claude shoots while you sleep
  o=END(1); scene(o);
  skyPanel(80,300,750,400,S(1,0),S(1,0.4),o,{stars:55,seed:8});
  moon(730,380,44,S(1,0.2),S(1,0.45),o);
  pHead(220,520,1.05,S(1,0.1),S(1,0.5),o);
  T('Claude',220,640,52,S(1,0.3),S(1,0.6),{color:'#ffffff',out:o});
  A(310,500,470,470,S(1,W(1,1)),S(1,W(1,1)+0.35),{stroke:YEL,strokeWidth:7},o,-0.2);
  photo(500,360,250,290,S(1,W(1,1)+0.1),S(1,W(1,3)+0.2),o,{s:0.55,seed:9});
  klodSticker(CX,1135,tl.lines[1].t0-0.05,tl.lines[1].t0-0.04,Math.min(o,3.35));
  bed(150,1060,1.25,S(1,W(1,4)-0.15),S(1,W(1,6)+0.35),o);
  // L2 rents robot telescopes in Chile, Spain, Utah
  o=END(2); scene(o);
  chip(190,300,530,100,'аренда по часам',S(2,W(2,0)),S(2,W(2,1)+0.3),o,{size:54,color:'#2d4a7a'});
  skyPanel(70,440,770,690,S(2,0.1),S(2,0.5),o,{stars:70,seed:12});
  ridge(70,1130,770,S(2,0.3),S(2,0.6),o);
  observatory(210,1000,0.85,S(2,W(2,2)-0.1),S(2,W(2,4)),o,{label:'Чили'});
  observatory(455,960,0.85,S(2,W(2,4)),S(2,W(2,5)+0.1),o,{label:'Испания'});
  observatory(700,1000,0.85,S(2,W(2,5)+0.1),S(2,W(2,7)+0.2),o,{label:'Юта'});
  // L3 picks the target, books the slot, stacks the frames
  o=END(3); scene(o);
  skyPanel(70,300,380,360,S(3,0),S(3,0.35),o,{stars:30,seed:21});
  nebula(260,480,0.62,S(3,0.1),S(3,W(3,1)),o);
  target(260,480,92,S(3,W(3,1)),S(3,W(3,2)+0.2),o);
  T('цель',260,720,58,S(3,W(3,2)-0.1),S(3,W(3,2)+0.25),{out:o});
  bookingCard(480,300,360,360,S(3,W(3,3)-0.1),S(3,W(3,4)+0.4),o);
  [0,1,2].forEach(i=>rawFrame(90+i*36,800+i*36,190,190,S(3,W(3,6)-0.15+i*0.08),S(3,W(3,6)+0.05+i*0.08),o,30+i));
  A(370,930,470,930,S(3,W(3,6)+0.15),S(3,W(3,7)),{stroke:BLUE,strokeWidth:8},o,0);
  photo(500,780,330,370,S(3,W(3,7)-0.1),S(3,W(3,7)+0.55),o,{label:'снимок',s:0.72,seed:6});
  // L4 three nights: 57 positions of 8 asteroids → Minor Planet Center
  o=END(4); scene(o);
  skyPanel(70,300,770,520,S(4,0),S(4,0.35),o,{stars:60,seed:33});
  [0,1,2].forEach(i=>moon(150+i*90,370,30,S(4,W(4,i)-0.05),S(4,W(4,i)+0.2),o));
  T('3 ночи',530,392,56,S(4,W(4,1)),S(4,W(4,2)+0.2),{color:'#ffffff',out:o});
  asteroid(250,620,0.9,S(4,W(4,6)-0.2),S(4,W(4,7)),o);
  asteroid(640,560,0.65,S(4,W(4,6)),S(4,W(4,7)+0.15),o);
  [[120,700],[160,680],[200,662],[310,560],[350,540],[560,620],[600,600],[700,520],[740,500]].forEach(([mx,my],i)=>mark(mx,my,S(4,W(4,3)+i*0.06),S(4,W(4,3)+0.1+i*0.06),o));
  T('57 замеров',CX,780,76,S(4,W(4,3)),S(4,W(4,5)),{color:YEL,out:o});
  chip(250,860,410,96,'8 астероидов',S(4,W(4,6)),S(4,W(4,7)+0.2),o,{size:54});
  A(455,970,455,1030,S(4,W(4,8)-0.1),S(4,W(4,8)+0.2),{stroke:BLUE,strokeWidth:8},o,0);
  envelope(185,1040,540,240,S(4,W(4,8)),S(4,W(4,9)+0.3),o);
  T('Центр малых планет',CX,1250,52,S(4,W(4,9)),S(4,W(4,11)+0.2),{out:o,color:'#2d4a7a'});
  // L5 honest: telescope is paid, start with a free planetarium
  o=END(5); scene(o);
  T('Честно:',CX,370,92,S(5,0),S(5,0.35),{out:o});
  observatory(250,720,1.05,S(5,W(5,1)-0.15),S(5,W(5,1)+0.3),o,{label:''});
  priceTag(420,560,1.25,S(5,W(5,2)-0.1),S(5,W(5,2)+0.35),o);
  A(455,760,455,830,S(5,W(5,3)),S(5,W(5,4)+0.1),{stroke:BLUE,strokeWidth:8},o,0);
  planetLaptop(CX,1160,1.3,S(5,W(5,5)),S(5,W(5,8)),o);
  chip(270,1215,370,92,'бесплатно',S(5,W(5,7)),S(5,W(5,7)+0.3),o,{size:56,color:GRN,fill:'#e6f6ea'});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
