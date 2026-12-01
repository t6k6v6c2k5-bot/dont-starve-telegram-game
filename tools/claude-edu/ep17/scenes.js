/* ======================= EP17 SCENES (Claude builds a swimmable underwater world in one HTML file) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: real screenshot (MIT) + hook
  let o=END(0); scene(o);
  T('Своя игра без кода?',CX,345,100,-1,-0.6,{color:RED,out:o});
  T('Claude построил подводный мир',CX,435,58,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 462 Q ${CX} 484 ${CX+300} 456`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  shotWin(95,500,720,'assets/whale-fluke.jpg',-1,-0.6,o);
  redditTag(250,1010,-1,-0.6,o,{votes:'15,7k'});
  klodSticker(CX,1135,-1,-0.6,o);
  // L1 Claude built an underwater world you can swim in
  o=END(1); scene(o);
  shotWin(95,290,720,'assets/light-rays.jpg',S(1,0),S(1,0.5),o);
  klodSticker(CX,1135,tl.lines[1].t0-0.05,tl.lines[1].t0-0.04,Math.min(o,3.35));
  T('плавай:',190,935,62,S(1,W(1,5)-0.1),S(1,W(1,5)+0.2),{out:o});
  key(330,870,'W',S(1,W(1,5)),S(1,W(1,5)+0.15),o);
  key(250,950,'A',S(1,W(1,6)),S(1,W(1,6)+0.15),o);key(330,950,'S',S(1,W(1,6)+0.08),S(1,W(1,6)+0.23),o);key(410,950,'D',S(1,W(1,6)+0.16),S(1,W(1,6)+0.31),o);
  pHead(660,960,0.95,S(1,W(1,2)),S(1,W(1,3)),o);
  mask(660,955,0.95,S(1,W(1,3)),S(1,W(1,4)),o);
  bubbles(760,880,S(1,W(1,4)),S(1,W(1,7)),o,4);
  // L2 wrote all the code itself and checked the picture itself
  o=END(2); scene(o);
  T('весь код — сам',CX,350,76,S(2,0),S(2,W(2,3)),{out:o,color:BLUE});
  codeLaptop(455,760,1.25,S(2,0.05),S(2,W(2,3)+0.3),o);
  pHead(770,470,0.7,S(2,W(2,1)),S(2,W(2,2)+0.2),o);
  T('пишет',455,860,56,S(2,W(2,2)),S(2,W(2,3)+0.2),{out:o});
  critic(170,930,S(2,W(2,5)-0.1),S(2,W(2,7)+0.5),o);
  T('проверяет',640,1010,58,S(2,W(2,6)),S(2,W(2,7)+0.2),{out:o});
  T('картинку',640,1075,58,S(2,W(2,7)),S(2,W(2,7)+0.35),{out:o});
  // L3 one file of 97 KB — smaller than a photo
  o=END(3); scene(o);
  T('1 файл',CX,350,92,S(3,0),S(3,W(3,1)+0.2),{out:o});
  fileIcon(130,450,1.2,'index.html','97 КБ',S(3,W(3,1)-0.1),S(3,W(3,5)+0.2),o);
  T('<',395,620,140,S(3,W(3,6)-0.1),S(3,W(3,6)+0.2),{out:o,color:RED});
  photoIcon(470,400,330,430,S(3,W(3,6)),S(3,W(3,7)+0.3),o);
  T('фото с телефона',635,890,50,S(3,W(3,7)),S(3,W(3,7)+0.4),{out:o});
  chip(105,980,700,100,'без картинок, моделей и звуков',S(3,W(3,6)+0.25),S(3,W(3,7)+0.3),o,{size:44});
  // L4 two million kelp leaves, a sunken ship and manta rays
  o=END(4); scene(o);
  seaPanel(70,290,770,840,S(4,0),S(4,0.5),o);
  [[150,1060,560],[250,1080,430],[720,1070,600],[790,1090,380],[640,1090,330]].forEach(([kx,ky,kh],i)=>kelp(kx,ky,kh,S(4,W(4,1)+i*0.1),S(4,W(4,3)+i*0.1),o,{sw:i%2?0.8:1}));
  chip(195,330,520,96,'2 000 000 листьев',S(4,W(4,1)),S(4,W(4,2)+0.3),o,{size:54,color:DGRN,fill:'#eafbe9'});
  ship(450,1040,0.95,S(4,W(4,5)-0.1),S(4,W(4,6)+0.2),o);
  manta(480,560,1.05,S(4,W(4,7)),S(4,W(4,8)+0.3),o);
  fish(300,700,0.9,S(4,W(4,4)),S(4,W(4,4)+0.25),o,'#ffb347',1);fish(620,760,0.7,S(4,W(4,4)+0.1),S(4,W(4,4)+0.35),o,'#ff8fa3',-1);fish(560,470,0.6,S(4,W(4,4)+0.2),S(4,W(4,4)+0.45),o,'#ffd23f',-1);
  bubbles(600,980,S(4,W(4,6)),S(4,W(4,8)+0.4),o,5);
  // L5 honest: 3 days because of limits, and a fresh Chrome is needed
  o=END(5); scene(o);
  T('Честно:',CX,370,92,S(5,0),S(5,0.35),{out:o});
  gauge(660,640,S(5,W(5,1)-0.1),S(5,W(5,2)+0.3),o);
  calendar3(90,480,S(5,W(5,3)-0.1),S(5,W(5,5)+0.3),o);
  T('3 дня',255,810,72,S(5,W(5,5)),S(5,W(5,6)+0.2),{out:o,color:RED});
  browserChip(225,920,S(5,W(5,7)),S(5,W(5,9)+0.3),o);
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
