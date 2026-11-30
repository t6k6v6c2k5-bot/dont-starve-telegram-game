/* ======================= EP12 SCENES (limits) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: empty limit gauge + sad Promptik + chat "лимит исчерпан"
  let o=END(0); scene(o);
  T('Кончился лимит',CX,360,96,-1,-0.6,{color:RED,out:o});
  T('в Claude?',CX,460,96,-1,-0.6,{color:RED,out:o});
  T('3 официальных приёма',CX,555,62,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-280} 585 Q ${CX} 606 ${CX+280} 580`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  chatWin(110,650,440,430,-1,-0.6,o,{msgs:3});
  F(rbox(140,960,380,90,16),-1,-0.6,'#fde2df',o); P(rbox(140,960,380,90,16),-1,-0.6,{stroke:RED,strokeWidth:4},o);
  T('Лимит исчерпан',330,1017,40,-1,-0.6,{out:o,font:'cap',bold:0,color:RED});
  gauge(600,760,200,96,0.08,-1,-0.6,o,{label:'лимит'});
  pHead(700,1000,0.9,-1,-0.6,o,{sad:true});
  klodSticker(CX,1150,-1,-0.6,Math.min(o,3.4));
  // L1 long chat drains → new chat
  o=END(1); scene(o);
  T('1',120,330,120,S(1,0),S(1,0.3),{color:RED,out:o});
  chatWin(90,390,380,800,S(1,0.05),S(1,W(1,2)+0.2),o,{msgs:9,tiny:true,title:'старый чат'});
  gauge(560,470,230,90,0.15,S(1,W(1,3)-0.2),S(1,W(1,5)),o);
  T('тратит быстрее',675,640,48,S(1,W(1,4)),S(1,W(1,5)+0.2),{color:RED,out:o});
  A(480,820,600,820,S(1,W(1,6)-0.2),S(1,W(1,6)+0.2),{stroke:BLUE,strokeWidth:7},o,-0.2);
  chatWin(590,740,260,300,S(1,W(1,6)-0.1),S(1,W(1,7)+0.2),o,{msgs:1,title:'новый'});
  chip(570,1070,290,90,'+ Новый чат',S(1,W(1,7)-0.1),S(1,W(1,7)+0.3),o,{size:40,color:BLUE});
  // L2 project folder caches files
  o=END(2); scene(o);
  T('2',120,330,120,S(2,0),S(2,0.3),{color:RED,out:o});
  folder(330,620,330,260,S(2,0.05),S(2,W(2,3)),o,'Проект');
  doc(130,460,1.0,S(2,W(2,1)),S(2,W(2,2)),o); doc(720,440,1.0,S(2,W(2,2)),S(2,W(2,3)),o,'#dbe8fb');
  A(230,560,340,650,S(2,W(2,3)),S(2,W(2,4)),{stroke:BLUE,strokeWidth:6},o,0.2); A(720,560,640,640,S(2,W(2,3)),S(2,W(2,4)),{stroke:BLUE,strokeWidth:6},o,-0.2);
  T('повторно —',300,1060,60,S(2,W(2,5)-0.1),S(2,W(2,6)),{out:o});
  coin(560,1040,44,S(2,W(2,7)-0.2),S(2,W(2,7)),o); coin(640,1040,44,S(2,W(2,7)-0.1),S(2,W(2,7)+0.1),o);
  coin(720,1040,44,S(2,W(2,7)),S(2,W(2,7)+0.2),o);
  L(530,1100,770,985,S(2,W(2,8)-0.1),S(2,W(2,8)+0.2),{stroke:RED,strokeWidth:8},o);
  T('меньше',640,1170,62,S(2,W(2,8)),S(2,W(2,8)+0.3),{color:GRN,out:o});
  // L3 batch questions into one message
  o=END(3); scene(o);
  T('3',120,330,120,S(3,0),S(3,0.3),{color:RED,out:o});
  ['вопрос 1','вопрос 2','вопрос 3','вопрос 4'].forEach((q,i)=>{const y=420+i*130;
    bubble(90,y,300,90,S(3,0.05+i*0.15),S(3,0.35+i*0.15),o);
    T(q,240,y+60,42,S(3,0.2+i*0.15),S(3,0.45+i*0.15),{out:o});});
  A(410,640,520,640,S(3,W(3,3)-0.2),S(3,W(3,3)+0.1),{stroke:BLUE,strokeWidth:8},o,-0.15);
  bubble(540,440,300,420,S(3,W(3,4)-0.2),S(3,W(3,5)),o,{fill:'#dbe8fb',tailX:760,tailDir:1});
  ['1. …','2. …','3. …','4. …'].forEach((q,i)=>T(q,580,530+i*80,48,S(3,W(3,4)+i*0.1),S(3,W(3,4)+0.2+i*0.1),{anchor:'start',out:o}));
  T('одно сообщение',690,980,52,S(3,W(3,5)),S(3,W(3,5)+0.3),{color:GRN,out:o});
  // L4 settings → usage bars
  o=END(4); scene(o);
  gear(200,470,70,S(4,0),S(4,0.5),o); T('Настройки',520,495,70,S(4,W(4,2)-0.2),S(4,W(4,4)),{out:o});
  R(100,620,710,430,S(4,W(4,0)),S(4,W(4,1)),{strokeWidth:5,fill:'#ffffff',fillStyle:'solid'},o);
  T('Сессия · 5 ч',130,700,48,S(4,W(4,1)),S(4,W(4,2)),{anchor:'start',out:o});
  gauge(130,730,600,70,0.62,S(4,W(4,1)),S(4,W(4,3)),o,{col:YEL});
  T('Неделя',130,890,48,S(4,W(4,2)),S(4,W(4,3)),{anchor:'start',out:o});
  gauge(130,920,600,70,0.3,S(4,W(4,2)),S(4,W(4,4)),o,{col:GRN});
  // L5 honest
  o=END(5); scene(o);
  T('Честно:',CX,380,90,S(5,0),S(5,0.4),{out:o});
  T('лимит не отменить',CX,500,72,S(5,0.3),S(5,W(5,3)),{color:RED,out:o});
  clock(240,780,120,S(5,W(5,3)),S(5,W(5,5)+0.2),o,'5 часов');
  calendar(530,650,270,S(5,W(5,6)-0.2),S(5,W(5,7)+0.2),o,'неделя');
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
