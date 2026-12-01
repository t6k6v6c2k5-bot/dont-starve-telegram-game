/* ======================= EP20 SCENES (Claude prints on a receipt printer) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: printer + torn receipt with today's to-do list (result visible at frame 0)
  let o=END(0); scene(o);
  T('Забываешь дела?',CX,340,104,-1,-0.6,{color:RED,out:o});
  T('Claude печатает их на чеке',CX,450,62,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 478 Q ${CX} 498 ${CX+300} 470`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  strip(140,760,230,130,-1,-0.6,o,{shadow:false});
  [0,1,2].forEach(i=>L(165,790+i*24,320-i*30,790+i*24,-1,-0.6,{stroke:'#9a9a9a',strokeWidth:4,roughness:0.4},o));
  printer(80,870,1.0,-1,-0.6,o);
  strip(470,540,360,520,-1,-0.6,o);
  pt('СЕГОДНЯ',650,605,42,-1,-0.6,o,{anchor:'middle'});
  dash(495,805,640,-1,-0.6,o);
  checklist(500,710,[['молоко',true],['позвонить маме',false],['отчёт до 15:00',false],['спортзал',false]],31,-1,-0.6,o,78);
  dash(495,805,985,-1,-0.6,o);
  pt('печатает Claude',650,1030,28,-1,-0.6,o,{anchor:'middle',color:'#6b6b6b'});
  A(400,860,465,800,-1,-0.6,{stroke:BLUE,strokeWidth:7},o,-0.2);
  klodSticker(CX,1110,-1,-0.6,Math.min(o,3.4));
  // L1 what you need: receipt printer + free open skill
  o=END(1); scene(o);
  printer(250,330,1.2,S(1,W(1,0)),S(1,W(1,2)+0.2),o);
  T('чековый принтер',CX,660,60,S(1,W(1,1)),S(1,W(1,2)+0.3),{out:o});
  T('+',CX,780,100,S(1,W(1,3)),S(1,W(1,3)+0.2),{color:BLUE,out:o});
  skillCard(245,820,420,250,S(1,W(1,4)-0.1),S(1,W(1,6)+0.2),o);
  T('бесплатно, открытый код',CX,1150,52,S(1,W(1,5)),S(1,W(1,6)+0.4),{color:GRN,out:o});
  // L2 price + no ink
  o=END(2); scene(o);
  printer(80,420,0.9,S(2,0),S(2,W(2,1)+0.2),o);
  priceTag(420,450,'~$30',S(2,W(2,2)),S(2,W(2,5)+0.2),o,300,72);
  inkX(150,790,S(2,W(2,6)-0.1),S(2,W(2,8)+0.3),o);
  T('краска',370,880,64,S(2,W(2,6)),S(2,W(2,6)+0.3),{anchor:'start',out:o});
  T('не нужна',370,960,64,S(2,W(2,7)),S(2,W(2,8)+0.3),{anchor:'start',color:RED,out:o});
  roll(220,1160,62,S(2,W(2,8)),S(2,W(2,8)+0.5),o);
  T('только термобумага',380,1180,48,S(2,W(2,8)+0.1),S(2,W(2,8)+0.6),{anchor:'start',color:'#6b6b6b',out:o});
  // L3 "план на день" -> strip with weather and to-dos
  o=END(3); scene(o);
  bubble(80,290,520,130,S(3,0),S(3,W(3,1)),o,{tailX:470,tailDir:1});
  T('«план на день»',340,378,62,S(3,W(3,1)),S(3,W(3,3)+0.3),{out:o});
  pHead(720,350,0.9,S(3,0),S(3,0.5),o);
  strip(200,490,500,790,S(3,W(3,4)-0.1),S(3,W(3,5)+0.2),o);
  pt('ПЛАН НА ДЕНЬ',450,560,46,S(3,W(3,5)),S(3,W(3,5)+0.3),o,{anchor:'middle'});
  pt('пятница',450,605,30,S(3,W(3,5)+0.1),S(3,W(3,5)+0.4),o,{anchor:'middle',color:'#6b6b6b'});
  dash(225,675,635,S(3,W(3,5)+0.2),S(3,W(3,6)),o);
  weatherIcon(290,715,S(3,W(3,5)+0.2),S(3,W(3,6)+0.3),o);
  pt('+3°, без дождя',380,730,38,S(3,W(3,6)),S(3,W(3,7)+0.1),o);
  dash(225,675,800,S(3,W(3,7)),S(3,W(3,7)+0.2),o);
  checklist(240,880,[['созвон в 10:00',false],['купить подарок',false],['оплатить интернет',false],['прогулка 30 мин',true]],34,S(3,W(3,7)+0.1),S(3,W(3,9)+0.2),o,80);
  dash(225,675,1170,S(3,W(3,9)+0.1),S(3,W(3,9)+0.3),o);
  pt('Хорошего дня!',450,1230,36,S(3,W(3,9)+0.2),S(3,W(3,9)+0.5),o,{anchor:'middle'});
  // L4 shopping list, recipe, sudoku
  o=END(4); scene(o);
  T('Ещё печатает:',CX,330,76,S(4,0),S(4,W(4,1)+0.3),{out:o});
  strip(70,400,240,540,S(4,W(4,2)-0.1),S(4,W(4,2)+0.3),o);
  pt('ПОКУПКИ',190,460,32,S(4,W(4,2)),S(4,W(4,2)+0.3),o,{anchor:'middle'});
  dash(85,295,485,S(4,W(4,2)),S(4,W(4,2)+0.3),o);
  checklist(90,555,[['молоко',false],['хлеб',false],['бананы',true],['сыр',false],['яйца',false]],30,S(4,W(4,2)+0.2),S(4,W(4,4)),o,66);
  strip(330,400,240,540,S(4,W(4,4)-0.1),S(4,W(4,4)+0.3),o);
  pt('РЕЦЕПТ',450,460,32,S(4,W(4,4)),S(4,W(4,4)+0.3),o,{anchor:'middle'});
  pt('Блины',450,510,34,S(4,W(4,4)+0.1),S(4,W(4,4)+0.4),o,{anchor:'middle',color:'#a04a2a'});
  dash(345,555,535,S(4,W(4,4)+0.1),S(4,W(4,4)+0.4),o);
  checklist(348,600,[['мука 200 г',false],['молоко 0,5 л',false],['2 яйца',false],['сахар',false]],25,S(4,W(4,4)+0.15),S(4,W(4,5)+0.1),o,62);
  pt('жарить по 1 мин',450,880,24,S(4,W(4,5)),S(4,W(4,6)),o,{anchor:'middle',color:'#6b6b6b'});
  strip(590,400,240,540,S(4,W(4,6)-0.1),S(4,W(4,6)+0.3),o);
  pt('СУДОКУ',710,460,32,S(4,W(4,6)),S(4,W(4,6)+0.3),o,{anchor:'middle'});
  sudoku(620,510,30,S(4,W(4,6)),S(4,W(4,6)+0.55),o);
  pt('уровень: легко',710,760,24,S(4,W(4,6)+0.4),S(4,W(4,6)+0.65),o,{anchor:'middle',color:'#6b6b6b'});
  T('покупки',190,1060,52,S(4,W(4,2)),S(4,W(4,3)+0.2),{color:BLUE,out:o});
  T('рецепты',450,1060,52,S(4,W(4,4)),S(4,W(4,4)+0.3),{color:BLUE,out:o});
  T('судоку',710,1060,52,S(4,W(4,6)),S(4,W(4,6)+0.3),{color:BLUE,out:o});
  // L5 honest: computer with Claude Code; receipt fades in the sun
  o=END(5); scene(o);
  T('Честно:',CX,350,92,S(5,0),S(5,0.35),{out:o});
  laptop(250,760,1.5,S(5,W(5,1)),S(5,W(5,2)+0.3),o);
  T('нужен компьютер',250,850,48,S(5,W(5,1)),S(5,W(5,2)+0.3),{out:o});
  T('с Claude Code',250,920,52,S(5,W(5,4)),S(5,W(5,5)+0.3),{color:BLUE,out:o});
  sun(720,500,S(5,W(5,8)-0.2),S(5,W(5,8)+0.3),o);
  strip(560,610,260,400,S(5,W(5,6)),S(5,W(5,7)+0.3),o);
  F(`M560 610 h 260 v 400 h -260 z`,S(5,W(5,8)),S(5,W(5,10)+0.4),'#f3e9b5',o,0.55);
  [0,1,2,3,4].forEach(i=>L(590,680+i*60,780-(i%2)*60,680+i*60,S(5,W(5,7)+i*0.05),S(5,W(5,7)+0.2+i*0.05),{stroke:'#cfc8b8',strokeWidth:6,roughness:0.4},o));
  [0,1,2].forEach(i=>L(690+i*40,560,670+i*40,600,S(5,W(5,9)),S(5,W(5,9)+0.2),{stroke:'#e8a92a',strokeWidth:5},o));
  T('выцветает',690,1110,60,S(5,W(5,8)),S(5,W(5,9)+0.2),{color:RED,out:o});
  T('на солнце',690,1180,52,S(5,W(5,9)),S(5,W(5,10)+0.3),{out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
