/* ======================= EP13 SCENES (PCB by Claude) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: finished board + hook
  let o=END(0); scene(o);
  T('Не умеешь',CX,350,100,-1,-0.6,{color:RED,out:o});
  T('рисовать платы?',CX,455,100,-1,-0.6,{color:RED,out:o});
  T('Claude сделает за тебя',CX,550,60,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 578 Q ${CX} 600 ${CX+300} 572`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  pcb(110,630,690,430,-1,-0.6,o,{label:'by Claude'});
  klodSticker(CX,1120,-1,-0.6,Math.min(o,3.4));
  // L1 idea → Claude draws the board
  o=END(1); scene(o);
  bubble(80,330,560,140,S(1,0),S(1,0.25),o,{tailX:200,tailDir:1});
  T('Хочу метеостанцию!',360,418,58,S(1,0.05),S(1,0.35),{out:o});
  pHead(200,610,1.15,S(1,0.1),S(1,0.45),o);
  bulb(700,420,0.8,S(1,0.2),S(1,0.6),o);
  A(320,640,470,700,S(1,W(1,0)),S(1,W(1,1)),{stroke:BLUE,strokeWidth:8},o,-0.2);
  T('Claude',640,680,68,S(1,W(1,0)),S(1,W(1,1)),{color:BLUE,out:o});
  pcb(130,780,660,330,S(1,W(1,1)),S(1,W(1,4)+0.3),o,{parts:[S(1,W(1,2)),S(1,W(1,3)+0.2)],traces:[S(1,W(1,3)),S(1,W(1,4)+0.4)]});
  // L2 KiCad editor: parts placed, then traces routed
  o=END(2); scene(o);
  editor(70,320,780,830,S(2,0),S(2,0.45),o,'KiCad');
  pcb(130,450,660,420,S(2,0.3),S(2,W(2,2)),o,{shadow:false,parts:[S(2,W(2,2)-0.1),S(2,W(2,4)+0.3)],traces:[S(2,W(2,5)-0.1),S(2,W(2,7)+0.3)]});
  chip(120,950,300,100,'детали',S(2,W(2,3)),S(2,W(2,4)+0.2),o,{size:52,color:BLUE});
  chip(480,950,320,100,'дорожки',S(2,W(2,6)),S(2,W(2,7)+0.2),o,{size:52,color:'#b07a1c'});
  // L3 reddit case: ordered a board fully made by Claude
  o=END(3); scene(o);
  redditCard(80,320,760,400,S(3,0),S(3,W(3,2)+0.2),o,{title:'Моя первая плата —\nцеликом от Claude',votes:'2340'});
  pcb(230,770,450,290,S(3,W(3,3)-0.1),S(3,W(3,5)),o,{label:'v1'});
  chip(90,1100,330,100,'заказал ✓',S(3,W(3,3)),S(3,W(3,4)),o,{size:50,color:GRN});
  T('100% Claude',650,1170,62,S(3,W(3,6)),S(3,W(3,8)+0.2),{color:BLUE,out:o});
  // L4 files → factory → parcel → you
  o=END(4); scene(o);
  [0,1].forEach(i=>{const x=90+i*34,y=350+i*30;F(rbox(x,y,190,240,14),S(4,0+i*0.1),S(4,0.3+i*0.1),'#ffffff',o);P(rbox(x,y,190,240,14),S(4,i*0.1),S(4,0.3+i*0.1),{strokeWidth:4},o);});
  T('Gerber',219,480,46,S(4,0.25),S(4,0.5),{out:o,font:'cap',bold:0,color:'#2d4a7a'});
  [0,1,2].forEach(i=>L(150,520+i*26,290,520+i*26,S(4,0.4+i*0.05),S(4,0.55+i*0.05),{stroke:'#9aa3ad',strokeWidth:3},o));
  A(330,470,440,520,S(4,W(4,1)),S(4,W(4,2)),{stroke:BLUE,strokeWidth:8},o,-0.2);
  factory(470,720,1.25,S(4,W(4,2)-0.1),S(4,W(4,3)+0.3),o);
  T('завод',640,790,56,S(4,W(4,3)),S(4,W(4,3)+0.3),{out:o});
  A(620,830,560,930,S(4,W(4,4)-0.1),S(4,W(4,4)+0.2),{stroke:BLUE,strokeWidth:8},o,0.2);
  parcel(400,990,1.2,S(4,W(4,4)),S(4,W(4,5)+0.2),o);
  pHead(220,1060,0.95,S(4,W(4,6)-0.1),S(4,W(4,7)+0.2),o);
  T('плата у тебя',600,1290,58,S(4,W(4,7)-0.1),S(4,W(4,7)+0.3),{color:GRN,out:o});
  // L5 honest: check the schematic yourself
  o=END(5); scene(o);
  T('Честно:',CX,370,92,S(5,0),S(5,0.35),{out:o});
  schematic(100,450,600,430,S(5,W(5,1)-0.1),S(5,W(5,3)+0.2),o);
  C(330,620,70,S(5,W(5,3)),S(5,W(5,3)+0.2),{fill:'#fde2df',fillStyle:'solid',stroke:RED,strokeWidth:5},o);
  T('!',330,642,64,S(5,W(5,3)),S(5,W(5,3)+0.2),{color:RED,out:o});
  magnifier(600,720,105,S(5,W(5,4)-0.2),S(5,W(5,4)+0.25),o);
  T('проверь сам',CX,1070,84,S(5,W(5,4)),S(5,W(5,5)+0.3),{color:RED,out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
