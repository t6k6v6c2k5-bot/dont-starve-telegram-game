/* ======================= EP25 SCENES ($30 LED panel: Claude draws pixel art, checks the snapshot, fixes it) ======================= */
const CX=455;
const SPARKART=['................','.......OO.......','.......OO.......','..O....OO....O..','...OO..OO..OO...','....OOOOOOOO....','......OOOO......','.OOOOOOOOOOOOOO.',
'.OOOOOOOOOOOOOO.','......OOOO......','....OOOOOOOO....','...OO..OO..OO...','..O....OO....O..','.......OO.......','.......OO.......','................'];
const HEART=['................','................','...RRR....RRR...','..RRRRR..RRRRR..','.RRRRRRRRRRRRRR.','.RRRRRRRRRRRRRR.','.RRRRRRRRRRRRRR.','..RRRRRRRRRRRR..',
'...RRRRRRRRRR...','....RRRRRRRR....','.....RRRRRR.....','......RRRR......','.......RR.......','................','................','................'];
// rocket without fins (the "mistake") + fins only (the fix)
const NOFINS=ROCKET.map((r,i)=>i>=9&&i<=11?r.replace(/R/g,'.'):r);
const FINS=ROCKET.map((r,i)=>i>=9&&i<=11?r.replace(/[^R]/g,'.'):'.'.repeat(16));
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: finished panel with pixel rocket BIG + "$30"
  let o=END(0); scene(o);
  T('Панель за $30',CX,335,108,-1,-0.6,{color:RED,out:o});
  T('Claude рисует на ней пиксель-арт',CX,432,48,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 460 Q ${CX} 480 ${CX+300} 454`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  let g0=panel(110,540,400,-1,-0.6,o);
  pix(ROCKET,g0,-1,-0.6,o);
  priceTag(570,540,'$30',-1,-0.6,o,210,96,160);
  spark(640,800,40,-1,-0.6,o);
  T('Claude',700,815,54,-1,-0.6,{anchor:'start',color:INK,out:o});
  A(690,860,560,920,-1,-0.6,{stroke:BLUE,strokeWidth:7},o,-0.2);
  T('1024 светодиода',700,975,42,-1,-0.6,{color:'#6b6b6b',out:o});
  klodSticker(CX,1175,-1,-0.6,Math.min(o,3.4));
  // L1 open program DeskDot links them over Bluetooth
  o=END(1); scene(o);
  T('Открытая программа',CX,340,80,S(1,0),S(1,W(1,1)+0.3),{out:o});
  laptop(250,730,1.6,S(1,0.05),S(1,0.5),o);
  T('DeskDot',250,810,64,S(1,W(1,2)),S(1,W(1,2)+0.4),{color:'#f08a24',out:o});
  btIcon(475,560,1.1,S(1,W(1,3)),S(1,W(1,3)+0.4),o);
  A(420,650,540,650,S(1,W(1,3)+0.2),S(1,W(1,4)+0.1),{stroke:BLUE,strokeWidth:6},o,0.25);
  let g1=panel(580,500,240,S(1,W(1,2)-0.3),S(1,W(1,3)),o);
  pix(SPARKART,g1,S(1,W(1,4)),S(1,W(1,6)),o,{mode:'rows'});
  T('по Bluetooth',CX,920,58,S(1,W(1,5)),S(1,W(1,6)+0.4),{color:BLUE,out:o});
  T('бесплатно, лицензия MIT',CX,1000,52,S(1,W(1,6)),S(1,W(1,6)+0.5),{color:GRN,out:o});
  T('без пайки и проводов',CX,1100,46,S(1,W(1,6)+0.3),S(1,W(1,6)+0.8),{color:'#6b6b6b',out:o});
  // L2 example: "draw a rocket" -> draws -> looks at snapshot -> fixes
  o=END(2); scene(o);
  bubble(80,250,520,120,S(2,0),S(2,W(2,1)),o,{tailX:200,tailDir:1});
  T('«Нарисуй ракету»',340,330,54,S(2,W(2,0)),S(2,W(2,1)+0.3),{out:o});
  spark(730,300,42,S(2,W(2,2)-0.2),S(2,W(2,2)+0.2),o);
  T('Claude',730,395,46,S(2,W(2,2)),S(2,W(2,2)+0.3),{out:o});
  let g2=panel(120,460,440,S(2,0.1),S(2,0.7),o);
  pix(NOFINS,g2,S(2,W(2,3)-0.2),S(2,W(2,4)+0.1),o,{mode:'rows'});
  camera(730,600,1.0,S(2,W(2,5)),S(2,W(2,6)),o);
  T('снимок',730,730,50,S(2,W(2,6)),S(2,W(2,7)+0.2),{out:o});
  A(625,640,675,620,S(2,W(2,5)),S(2,W(2,6)),{stroke:BLUE,strokeWidth:6},o,0.2);
  const fix=S(2,W(2,9));
  mark(730,850,'no',S(2,W(2,7)),S(2,W(2,8)),fix,46);
  T('забыл крылья',730,950,44,S(2,W(2,7)+0.2),S(2,W(2,8)+0.2),{color:RED,out:fix});
  pix(FINS,g2,fix,fix+0.35,o);
  mark(730,850,'yes',fix,fix+0.3,o,46);
  T('исправил!',730,950,52,fix+0.1,fix+0.4,{color:GRN,out:o});
  T('сам видит, что вышло',CX,1130,54,S(2,W(2,4)+0.2),S(2,W(2,5)+0.2),{color:BLUE,out:o});
  // L3 honest: verified only on Windows, hobby project
  o=END(3); scene(o);
  T('Честно:',CX,345,92,S(3,0),S(3,0.35),{out:o});
  chip(110,440,300,100,'Windows',S(3,W(3,1)-0.2),S(3,W(3,1)+0.2),o,{size:56});
  mark(470,490,'yes',S(3,W(3,1)),S(3,W(3,1)+0.3),o,40);
  T('проверено',530,505,52,S(3,W(3,1)),S(3,W(3,2)+0.2),{anchor:'start',color:GRN,out:o});
  chip(110,590,300,100,'Mac',S(3,W(3,5)+0.2),S(3,W(3,5)+0.5),o,{size:56});
  mark(470,640,'?',S(3,W(3,5)+0.3),S(3,W(3,5)+0.6),o,40);
  T('пока нет',530,655,48,S(3,W(3,5)+0.4),S(3,W(3,6)+0.1),{anchor:'start',color:'#6b6b6b',out:o});
  T('любительский проект,',CX,850,64,S(3,W(3,8)),S(3,W(3,9)+0.1),{out:o});
  T('не от производителя панели',CX,930,46,S(3,W(3,9)),S(3,W(3,9)+0.4),{color:'#6b6b6b',out:o});
  let g3=panel(355,1030,200,S(3,W(3,8)),S(3,W(3,9)),o);
  pix(HEART,g3,S(3,W(3,9)),S(3,W(3,9)+0.4),o);
  // L4 CTA
  promptikCTA(S,W,tl,4,CX);
  buildCaps(tl);
};
