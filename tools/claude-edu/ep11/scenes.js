/* ======================= EP11 SCENES (head unit / adb) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: car dash with a cheap head unit full of ads
  let o=END(0); scene(o);
  T('Магнитола врёт?',CX,370,100,-1,-0.6,{color:RED,out:o});
  T('Claude выведет на чистую воду',CX,465,58,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-300} 492 Q ${CX} 514 ${CX+300} 486`,-1,-0.6,{stroke:YEL,strokeWidth:14,roughness:1.4},o);
  dash(CX,900,1.05,-1,-0.6,o); headunit(CX,860,1.15,-1,-0.6,o,{ads:false});
  T('8 ядер? Android 15?',CX,1115,60,-1,-0.6,{color:INK,out:o});
  klodSticker(-1,-0.6,o);
  // L1 box: 8 cores, Android 15
  o=END(1); scene(o);
  T('На коробке:',CX,380,86,S(1,0),S(1,0.4),{out:o});
  box(CX,820,1.25,S(1,0.1),S(1,W(1,2)),o,[]);
  T('8 ядер',CX,770,96,S(1,W(1,2)-0.1),S(1,W(1,3)+0.1),{color:BLUE,out:o});
  T('Android 15',CX,880,96,S(1,W(1,5)-0.1),S(1,W(1,6)+0.1),{color:GRN,out:o});
  T('?',760,560,150,S(1,W(1,6)),S(1,W(1,6)+0.3),{color:RED,out:o});
  // L2 adb over wifi → real specs
  o=END(2); scene(o);
  laptop(220,700,1.2,S(2,0),S(2,0.5),o); table(220,700,330,S(2,0),S(2,0.3),o);
  headunit(650,560,0.6,S(2,0.3),S(2,0.8),o,{ads:false});
  wifi(450,620,1.0,S(2,W(2,3)-0.1),S(2,W(2,4)),o);
  chip(335,760,240,90,'ADB',S(2,W(2,5)-0.1),S(2,W(2,5)+0.3),o,{size:52,color:DGRN});
  T('Внутри:',CX,925,80,S(2,W(2,6)-0.1),S(2,W(2,6)+0.3),{out:o});
  cpu(250,1080,0.85,4,S(2,W(2,7)-0.1),S(2,W(2,8)+0.1),o);
  T('4 ядра, не 8',250,1265,66,S(2,W(2,8)),S(2,W(2,9)),{color:RED,out:o});
  droid(650,1110,0.85,'9',S(2,W(2,10)-0.1),S(2,W(2,11)+0.1),o);
  T('Android 9, не 15',650,1265,56,S(2,W(2,11)),S(2,W(2,11)+0.4),{color:RED,out:o});
  // L3 call recorder + assistant hog
  o=END(3); scene(o);
  T('Нашёл внутри:',CX,370,80,S(3,0),S(3,0.4),{out:o});
  recCall(330,640,1.6,S(3,W(3,1)-0.1),S(3,W(3,2)+0.1),o);
  T('запись звонков',CX,860,64,S(3,W(3,2)-0.1),S(3,W(3,2)+0.3),{color:RED,out:o});
  T('голосовой ассистент:',CX,1010,66,S(3,W(3,4)-0.1),S(3,W(3,4)+0.3),{out:o});
  loadBar(110,1060,690,0.33,S(3,W(3,5)),S(3,W(3,7)),o,'≈30% CPU');
  T('даже когда молчит',CX,1220,62,S(3,W(3,7)-0.1),S(3,W(3,7)+0.3),{color:'#6b665e',out:o});
  // L4 backup, disable junk, CarPlay + camera still work
  o=END(4); scene(o);
  folder(210,520,1.2,S(4,0),S(4,W(4,1)),o,'бэкап');
  [['сбор логов',440],['запись звонков',580],['ассистент',720]].forEach(([t,y],k)=>{
    chip(400,y-60,430,100,t,S(4,W(4,2)-0.2+k*0.12),S(4,W(4,2)+0.1+k*0.12),o,{size:46});
    cross(615,y-10,46,S(4,W(4,3)-0.1+k*0.15),S(4,W(4,3)+0.15+k*0.15),o);});
  chip(90,960,340,110,'CarPlay',S(4,W(4,4)-0.1),S(4,W(4,4)+0.2),o,{size:56,color:BLUE});
  tick(260,1140,1.3,S(4,W(4,7)-0.1),S(4,W(4,7)+0.15),o);
  camIcon(640,1010,1.2,S(4,W(4,6)-0.1),S(4,W(4,6)+0.2),o);
  tick(640,1140,1.3,S(4,W(4,7)),S(4,W(4,7)+0.25),o);
  T('работает',CX,1265,64,S(4,W(4,7)),S(4,W(4,7)+0.3),{color:GRN,out:o});
  // L5 honest
  o=END(5); scene(o);
  T('Честно:',CX,380,90,S(5,0),S(5,0.4),{out:o});
  chip(110,520,690,120,'нужен режим разработчика',S(5,W(5,2)-0.1),S(5,W(5,3)+0.2),o,{size:52});
  chip(110,690,690,120,'и доступ по ADB',S(5,W(5,3)),S(5,W(5,3)+0.4),o,{size:52});
  headunit(CX,1030,0.7,S(5,W(5,4)-0.1),S(5,W(5,5)+0.2),o,{ads:false});
  T('есть не на всех магнитолах',CX,1265,58,S(5,W(5,6)-0.1),S(5,W(5,7)+0.2),{color:RED,out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
