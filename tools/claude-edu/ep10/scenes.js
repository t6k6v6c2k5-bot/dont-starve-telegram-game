/* ======================= EP10 SCENES (mindcraft) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: lonely player in a block world → Claude-bot joins
  let o=END(0); scene(o);
  T('Не с кем играть',CX,370,92,-1,-0.6,{color:RED,out:o});
  T('в Minecraft?',CX,465,92,-1,-0.6,{color:RED,out:o});
  T('Claude зайдёт в твой мир',CX,560,64,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-290} 590 Q ${CX} 612 ${CX+290} 584`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  cubeField(455,960,55,4,4,-1,-0.6,o);
  blockPlayer(330,1060,0.75,-1,-0.6,o);
  blockTree(640,960,40,-1,-0.6,o);
  blockBot(470,1110,0.7,S(0,W(0,7)-0.2),S(0,W(0,7)+0.4),o);
  // L1 project mindcraft puts Claude in the world as a player
  o=END(1); scene(o);
  laptop(220,1000,1.15,S(1,0),S(1,0.5),o); table(220,1000,320,S(1,0),S(1,0.3),o);
  chip(80,640,300,90,'mindcraft',S(1,W(1,1)-0.2),S(1,W(1,1)+0.3),o,{size:46,color:DGRN});
  cubeField(640,860,45,3,3,S(1,W(1,2)),S(1,W(1,2)+0.5),o);
  blockBot(640,960,0.6,S(1,W(1,5)-0.2),S(1,W(1,6)),o);
  A(330,860,520,860,S(1,W(1,2)),S(1,W(1,3)),{stroke:BLUE,strokeWidth:7},o,-0.25);
  T('игрок',640,1110,54,S(1,W(1,6)),S(1,W(1,6)+0.3),{color:BLUE,out:o});
  // L2 «иди за мной»
  o=END(2); scene(o);
  gameChat(80,300,750,[['<ты> иди за мной'],['<Claude> иду!','#7fd0ff']],S(2,W(2,1)-0.2),S(2,W(2,5)),o);
  cubeField(455,880,60,4,4,S(2,0),S(2,0.4),o);
  blockPlayer(600,1060,0.7,S(2,0.2),S(2,0.5),o);
  blockBot(360,1050,0.7,S(2,W(2,4)-0.2),S(2,W(2,5)),o);
  A(390,1000,520,960,S(2,W(2,5)),S(2,W(2,6)+0.2),{stroke:BLUE,strokeWidth:7,strokeLineDash:[14,10]},o,-0.2);
  // L3 «добудь 10 брёвен»
  o=END(3); scene(o);
  gameChat(80,300,750,[['<ты> добудь 10 брёвен']],S(3,0),S(3,W(3,2)+0.2),o);
  blockTree(620,1000,48,S(3,0.2),S(3,0.8),o);
  blockBot(300,1180,0.72,S(3,W(3,3)-0.2),S(3,W(3,4)),o);
  axe(350,1080,0.9,S(3,W(3,5)-0.1),S(3,W(3,5)+0.2),o);
  cube(470,1040,40,S(3,W(3,6)),S(3,W(3,6)+0.2),o,{top:'#c8925f',left:'#7a5230',right:'#5e3e22'});
  chip(470,1150,360,96,'брёвна: 10',S(3,W(3,6)),S(3,W(3,6)+0.3),o,{size:46,color:'#8b5e3c'});
  // L4 craft / cook / fight
  o=END(4); scene(o);
  craftTable(220,560,95,S(4,W(4,0)-0.1),S(4,W(4,0)+0.3),o); T('верстак',220,770,56,S(4,W(4,0)),S(4,W(4,1)+0.2),{out:o});
  meat(640,560,1.4,S(4,W(4,2)-0.1),S(4,W(4,2)+0.3),o); flame2(620,700,1.0,S(4,W(4,2)),S(4,W(4,2)+0.3),o); T('жарит еду',640,770,56,S(4,W(4,2)),S(4,W(4,3)+0.2),{out:o});
  zombie(700,1200,0.8,S(4,W(4,4)-0.2),S(4,W(4,4)+0.2),o);
  blockBot(280,1220,0.8,S(4,W(4,4)-0.2),S(4,W(4,4)+0.2),o,{label:''});
  sword(360,1050,1.0,S(4,W(4,5)-0.1),S(4,W(4,5)+0.2),o);
  T('бьёт зомби',CX,880,56,S(4,W(4,5)),S(4,W(4,5)+0.3),{color:RED,out:o});
  // L5 honest
  o=END(5); scene(o);
  T('Честно:',CX,380,90,S(5,0),S(5,0.4),{out:o});
  chip(110,540,690,120,'только Java-версия',S(5,W(5,1)-0.1),S(5,W(5,2)+0.2),o,{size:60});
  chip(110,710,690,120,'платный API-ключ',S(5,W(5,3)-0.1),S(5,W(5,4)+0.2),o,{size:60});
  T('в России Claude',CX,950,68,S(5,W(5,5)-0.1),S(5,W(5,6)+0.2),{color:RED,out:o});
  T('официально недоступен',CX,1040,62,S(5,W(5,7)),S(5,W(5,8)+0.2),{color:RED,out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
