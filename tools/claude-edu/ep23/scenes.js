/* ======================= EP23 SCENES (Claude builds a house in Minecraft via minecraft-mcp-server) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: finished block house + Claude-bot (result visible at frame 0)
  let o=END(0); scene(o);
  T('Лень строить',CX,340,100,-1,-0.6,{color:RED,out:o});
  T('в Minecraft?',CX,440,100,-1,-0.6,{color:RED,out:o});
  T('Claude построит дом за тебя',CX,530,58,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 556 Q ${CX} 576 ${CX+300} 550`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  grassBase(520,820,56,5,-1,-0.6,o);
  bigHouse(520,820,56,-1,-0.6,o);
  blockBot(150,1060,0.6,-1,-0.6,o);
  pickaxe(210,950,0.55,-1,-0.6,o);
  bubble(70,650,230,96,-1,-0.6,o,{tailX:150,tailDir:1});
  T('готово!',185,712,44,-1,-0.6,{out:o,font:'cap',bold:0});
  klodSticker(CX,1185,-1,-0.6,Math.min(o,3.4));
  // L1 free open program lets Claude into your world as a builder
  o=END(1); scene(o);
  chip(110,300,690,110,'бесплатно · открытый код',S(1,W(1,0)-0.1),S(1,W(1,1)+0.2),o,{size:50,color:DGRN});
  laptop(220,800,1.25,S(1,0),S(1,0.5),o); table(220,800,330,S(1,0.1),S(1,0.4),o);
  T('Claude',220,610,44,S(1,0.4),S(1,0.7),{color:BLUE,out:o,font:'cap',bold:0});
  A(360,700,480,700,S(1,W(1,3)),S(1,W(1,4)+0.1),{stroke:BLUE,strokeWidth:7},o,-0.25);
  grassBase(650,640,42,3,S(1,W(1,5)),S(1,W(1,7)),o);
  blockBot(650,760,0.55,S(1,W(1,7)-0.1),S(1,W(1,8)),o,{label:''});
  pickaxe(705,665,0.5,S(1,W(1,8)-0.1),S(1,W(1,8)+0.2),o);
  T('строитель',650,980,60,S(1,W(1,8)),S(1,W(1,8)+0.3),{color:BLUE,out:o});
  chip(140,1060,630,96,'minecraft-mcp-server',S(1,W(1,2)),S(1,W(1,3)+0.2),o,{size:40,color:'#6b6b6b'});
  // L2 send a picture of a house -> builds a similar one
  o=END(2); scene(o);
  photoCard(60,320,330,400,S(2,W(2,0)-0.1),S(2,W(2,2)),o);
  A(400,560,470,560,S(2,W(2,2)+0.1),S(2,W(2,3)),{stroke:BLUE,strokeWidth:8},o,-0.2);
  grassBase(640,690,42,5,S(2,W(2,2)),S(2,W(2,3)),o);
  bigHouse(640,690,42,S(2,W(2,3)),S(2,W(2,5)+0.5),o);
  blockBot(230,1060,0.55,S(2,W(2,3)-0.1),S(2,W(2,3)+0.3),o);
  T('по картинке',640,1060,62,S(2,W(2,5)),S(2,W(2,5)+0.3),{color:BLUE,out:o});
  // L3 18 commands: walk, fly, place, break
  o=END(3); scene(o);
  T('22 команды',CX,390,110,S(3,0),S(3,W(3,2)+0.2),{color:RED,out:o});
  tile(80,470,350,320,'ходит',S(3,W(3,3)-0.1),S(3,W(3,3)+0.3),o);
  blockBot(170,700,0.42,S(3,W(3,3)-0.05),S(3,W(3,3)+0.3),o,{label:''});
  footsteps(250,690,S(3,W(3,3)+0.1),S(3,W(3,4)),o);
  tile(480,470,350,320,'летает',S(3,W(3,4)-0.1),S(3,W(3,4)+0.3),o);
  wings(655,620,0.9,S(3,W(3,4)-0.05),S(3,W(3,4)+0.2),o);
  blockBot(655,680,0.42,S(3,W(3,4)-0.05),S(3,W(3,4)+0.3),o,{label:''});
  A(770,690,770,540,S(3,W(3,4)+0.1),S(3,W(3,4)+0.4),{stroke:BLUE,strokeWidth:7},o,-0.2);
  tile(80,830,350,320,'ставит',S(3,W(3,5)-0.1),S(3,W(3,5)+0.3),o);
  cube(210,920,62,S(3,W(3,5)),S(3,W(3,5)+0.3),o,{top:'#c8925f',left:'#a8743f',right:'#8a5e32'});
  T('+',340,990,120,S(3,W(3,5)+0.1),S(3,W(3,5)+0.3),{color:GRN,out:o});
  tile(480,830,350,320,'ломает',S(3,W(3,7)-0.1),S(3,W(3,7)+0.3),o);
  cube(600,920,62,S(3,W(3,7)),S(3,W(3,7)+0.3),o,{top:'#b9bcc2',left:'#8f939b',right:'#6f737b'});
  crack(600,960,1.1,S(3,W(3,7)+0.2),S(3,W(3,8)),o);
  pickaxe(735,1000,0.75,S(3,W(3,7)+0.1),S(3,W(3,7)+0.4),o);
  // L4 honest: Minecraft Java only, one block per command, complex builds with errors (#232)
  o=END(4); scene(o);
  T('Честно:',CX,360,92,S(4,0),S(4,0.35),{out:o});
  chip(110,450,690,120,'только Minecraft Java',S(4,W(4,1)-0.1),S(4,W(4,3)+0.2),o,{size:58});
  [0,1,2,3].forEach(i=>cube(170+i*115,720,52,S(4,W(4,4)+i*0.2),S(4,W(4,4)+i*0.2+0.2),o,{top:'#c8925f',left:'#a8743f',right:'#8a5e32'}));
  hourglass(735,760,0.95,S(4,W(4,6)),S(4,W(4,7)),o);
  T('1 блок = 1 команда',CX,960,62,S(4,W(4,6)),S(4,W(4,7)+0.3),{color:BLUE,out:o});
  T('сложное —',CX,1080,76,S(4,W(4,9)),S(4,W(4,9)+0.3),{color:RED,out:o});
  T('с ошибками',CX,1170,76,S(4,W(4,10)),S(4,W(4,11)+0.3),{color:RED,out:o});
  // L5 CTA
  promptikCTA(S,W,tl,5,CX);
  buildCaps(tl);
};
