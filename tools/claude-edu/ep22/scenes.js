/* ======================= EP22 SCENES ($20 stick: Claude asks permission, you press a button) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: the finished device BIG + "$20" (result visible at frame 0)
  let o=END(0); scene(o);
  T('Брелок за $20',CX,335,108,-1,-0.6,{color:RED,out:o});
  T('Claude спрашивает: «можно?»',CX,435,54,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 462 Q ${CX} 482 ${CX+300} 456`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  let sc=stick(100,510,1.75,-1,-0.6,o,{led:true});
  F(`M${100+157.5-24.5-26} ${534.5-26} a 26 26 0 1 0 52 0 a 26 26 0 1 0 -52 0`,-1,-0.6,'#ff3b3b',o,0.45);
  pet(sc.x+sc.w/2,sc.y+120,1.3,-1,-0.6,o,'alert');
  st('можно',sc.x+sc.w/2,sc.y+232,40,-1,-0.6,o,{color:'#ffd23f'});
  st('git push?',sc.x+sc.w/2,sc.y+282,36,-1,-0.6,o);
  st('A да · B нет',sc.x+sc.w/2,sc.y+334,26,-1,-0.6,o,{color:'#9fe0b4'});
  priceTag(470,520,'$20',-1,-0.6,o,250,104,170);
  decision(555,820,'yes',-1,-0.6,o,58);decision(735,820,'no',-1,-0.6,o,58);
  T('да',555,940,52,-1,-0.6,{color:GRN,out:o});T('нет',735,940,52,-1,-0.6,{color:RED,out:o});
  A(520,980,420,1030,-1,-0.6,{stroke:BLUE,strokeWidth:7},o,-0.2);
  T('одной кнопкой',650,1060,44,-1,-0.6,{color:'#6b6b6b',out:o});
  klodSticker(CX,1175,-1,-0.6,Math.min(o,3.4));
  // L1 open firmware from Anthropic, Bluetooth link
  o=END(1); scene(o);
  T('Открытая прошивка',CX,340,82,S(1,0),S(1,W(1,1)+0.3),{out:o});
  F(rbox(110,470,320,300,24),S(1,0.1),S(1,0.4),'#ffffff',o);P(rbox(110,470,320,300,24),S(1,0.1),S(1,0.5),{strokeWidth:5},o);
  T('</>',270,600,110,S(1,0.3),S(1,0.7),{color:BLUE,out:o});
  [0,1,2].forEach(i=>L(150,660+i*32,390-i*60,660+i*32,S(1,0.5+i*0.1),S(1,0.7+i*0.1),{stroke:'#9aa3ad',strokeWidth:6},o));
  waves(470,620,S(1,W(1,1)),S(1,W(1,2)),o,1);
  let sc1=stick(600,450,1.15,S(1,W(1,1)-0.2),S(1,W(1,2)),o);
  pet(sc1.x+sc1.w/2,sc1.y+110,0.85,S(1,W(1,2)),S(1,W(1,2)+0.4),o,'idle');
  T('Bluetooth',530,920,44,S(1,W(1,2)),S(1,W(1,2)+0.4),{color:BLUE,out:o});
  spark(230,1045,42,S(1,W(1,2)),S(1,W(1,3)),o);
  T('от Anthropic',300,1070,76,S(1,W(1,3)),S(1,W(1,4)+0.3),{anchor:'start',color:INK,out:o});
  T('бесплатно, лицензия MIT',CX,1180,50,S(1,W(1,4)),S(1,W(1,4)+0.5),{color:GRN,out:o});
  // L2 example: Claude wants to run a command -> stick blinks -> press A/B
  o=END(2); scene(o);
  bubble(80,250,560,130,S(2,0),S(2,W(2,1)),o,{tailX:200,tailDir:1});
  T('Claude: можно git push?',360,335,46,S(2,W(2,1)),S(2,W(2,3)+0.2),{out:o});
  laptop(240,650,1.5,S(2,0),S(2,0.6),o);
  let sc2=stick(570,330,1.4,S(2,0.1),S(2,0.7),o);
  const lx=570+126-19.6, ly=330+19.6;
  pet(sc2.x+sc2.w/2,sc2.y+100,1.0,S(2,0.5),S(2,0.9),Math.min(o,S(2,W(2,4))),'idle');
  pet(sc2.x+sc2.w/2,sc2.y+100,1.0,S(2,W(2,4)),S(2,W(2,4)+0.15),S(2,W(2,8)+0.2),'alert');
  st('git push?',sc2.x+sc2.w/2,sc2.y+210,30,S(2,W(2,4)),S(2,W(2,4)+0.2),o,{color:'#ffd23f'});
  for(let k=0;k<6;k++){const t=S(2,W(2,4)+k*0.42);F(`M${lx-34} ${ly} a 34 34 0 1 0 68 0 a 34 34 0 1 0 -68 0`,t,t+0.05,'#ff3b3b',Math.min(o,t+0.2),0.8);}
  [[-60,-10,-90,-40],[60,-10,90,-40],[0,-30,0,-70]].forEach(([a1,b1,a2,b2],i)=>L(lx+a1*0.6,ly+b1,lx+a2,ly+b2,S(2,W(2,4)+i*0.08),S(2,W(2,4)+0.2+i*0.08),{stroke:RED,strokeWidth:6},o));
  T('брелок мигает!',260,790,56,S(2,W(2,5)),S(2,W(2,5)+0.3),{color:RED,out:o});
  // finger presses button A
  const fx=570+56+31.5, fy=330+367+90;
  P(`M${fx-30} ${fy+260} V ${fy+30} q 0 -30 30 -30 q 30 0 30 30 V ${fy+260}`,S(2,W(2,6)),S(2,W(2,6)+0.35),{stroke:INK,strokeWidth:5,fill:'#f2c29b',fillStyle:'solid'},o);
  P(`M${fx-14} ${fy+18} q 14 -10 28 0`,S(2,W(2,6)+0.3),S(2,W(2,6)+0.45),{stroke:'#b07a5a',strokeWidth:4},o);
  pet(sc2.x+sc2.w/2,sc2.y+100,1.0,S(2,W(2,8)+0.2),S(2,W(2,8)+0.35),o,'happy');
  decision(170,960,'yes',S(2,W(2,8)),S(2,W(2,9)+0.2),o,62);
  T('A — да',170,1110,56,S(2,W(2,8)),S(2,W(2,9)+0.2),{color:GRN,out:o});
  decision(400,960,'no',S(2,W(2,10)),S(2,W(2,10)+0.3),o,62);
  T('B — нет',400,1110,56,S(2,W(2,10)),S(2,W(2,10)+0.3),{color:RED,out:o});
  // L3 honest: Claude desktop app on Mac/Windows, developer mode
  o=END(3); scene(o);
  T('Честно:',CX,345,92,S(3,0),S(3,0.35),{out:o});
  laptop(CX,700,1.8,S(3,W(3,1)),S(3,W(3,2)+0.3),o);
  spark(CX,600,30,S(3,W(3,3)),S(3,W(3,3)+0.3),o);
  T('приложение Claude',CX,790,58,S(3,W(3,2)),S(3,W(3,3)+0.4),{color:BLUE,out:o});
  chip(120,850,280,100,'Mac',S(3,W(3,5)),S(3,W(3,5)+0.3),o,{size:56});
  T('или',CX,915,44,S(3,W(3,6)),S(3,W(3,6)+0.2),{color:'#6b6b6b',out:o});
  chip(510,850,280,100,'Windows',S(3,W(3,7)),S(3,W(3,7)+0.3),o,{size:56});
  gear(190,1085,46,S(3,W(3,8)),S(3,W(3,9)+0.2),o);
  T('режим',270,1070,62,S(3,W(3,9)),S(3,W(3,9)+0.3),{anchor:'start',out:o});
  T('разработчика',270,1140,62,S(3,W(3,10)),S(3,W(3,10)+0.4),{anchor:'start',color:RED,out:o});
  T('функция для мейкеров, без поддержки',CX,1235,36,S(3,W(3,10)+0.3),S(3,W(3,10)+0.7),{color:'#6b6b6b',out:o});
  // L4 CTA
  promptikCTA(S,W,tl,4,CX);
  buildCaps(tl);
};
