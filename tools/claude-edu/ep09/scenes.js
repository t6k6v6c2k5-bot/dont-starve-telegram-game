/* ======================= EP09 SCENES (Garmin sleep) ======================= */
const CX=455;
function dumbbell(x,y,s,t0,t1,out){R(x-90*s,y-8*s,180*s,16*s,t0,t1,{fill:'#9aa3b2',fillStyle:'solid',strokeWidth:4},out);
  for(const d of [-1,1]){R(x+d*90*s-(d>0?0:30*s),y-40*s,30*s,80*s,t0,t1,{fill:'#4a5468',fillStyle:'solid',strokeWidth:4},out);}}
function tile(x,y,w,h,t0,t1,out){F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.5),'#ffffff',out);P(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.6),{strokeWidth:5},out);}
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: night, awake person in bed, watch
  let o=END(0); scene(o);
  F('M60 620 h 790 v 680 h -790 z',-1,-0.6,NIGHT,o);
  T('Почему ты',CX,370,96,-1,-0.6,{color:RED,out:o});
  T('плохо спишь?',CX,470,96,-1,-0.6,{color:RED,out:o});
  T('Claude прочитает часы',CX,570,64,-1,-0.6,{color:BLUE,out:o});
  moon(700,740,1.0,-1,-0.6,o); stars([[560,700],[620,820],[180,720],[300,680],[420,760]],-1,-0.6,o);
  bed(420,1270,1.0,-1,-0.6,o,{awake:true});
  watch(700,1010,0.6,-1,-0.6,o,{face:(x,y,w,h,a,b)=>{heart(x-25,y-5,0.5,a,b,o);T('58',x+22,y+12,44,a,b,{color:'#fff',out:o,font:'cap',bold:0});}});
  T('3:47',200,1000,64,S(0,0.4),S(0,0.8),{color:MOON,out:o,font:'cap',bold:0});
  // L1 free plugin gives Claude Garmin data
  o=END(1); scene(o);
  watch(260,860,1.2,S(1,0),S(1,0.6),o,{face:(x,y,w,h,a,b)=>{T('Garmin',x,y+14,40,a,b,{color:'#fff',out:o,font:'cap',bold:0});}});
  cloud(640,560,0.85,S(1,W(1,3)-0.2),S(1,W(1,3)+0.3),o); T('Claude',640,585,74,S(1,W(1,3)),S(1,W(1,3)+0.4),{color:BLUE,out:o});
  A(370,740,560,640,S(1,W(1,4)),S(1,W(1,6)),{stroke:BLUE,strokeWidth:7},o,-0.2);
  chip(450,980,380,100,'плагин бесплатный',S(1,W(1,0)),S(1,W(1,1)+0.3),o,{size:42,color:DGRN});
  // L2 data tiles
  o=END(2); scene(o);
  const k0=W(2,0),k1=W(2,2),k2=W(2,5),k3=W(2,7);
  T('пример',CX,1100,40,S(2,k0),S(2,k0+0.3),{color:'#999',out:o});
  tile(80,330,360,340,S(2,k0-0.2),S(2,k0+0.2),o); T('фазы сна',260,390,46,S(2,k0),S(2,k0+0.3),{out:o});
  sleepChart(110,420,300,220,[1,2,2,1,0,1,2,3,1],S(2,k0),S(2,k0+0.6),o,{label:false});
  tile(470,330,360,340,S(2,k1-0.2),S(2,k1+0.2),o); T('пульс в покое',650,390,42,S(2,k1),S(2,k1+0.3),{out:o});
  heart(600,540,1.2,S(2,k1+0.1),S(2,k1+0.3),o); T('58',700,560,80,S(2,k1+0.2),S(2,k1+0.5),{color:RED,out:o,font:'cap',bold:0});
  tile(80,700,360,340,S(2,k2-0.2),S(2,k2+0.2),o); T('вариабельность',260,760,40,S(2,k2),S(2,k2+0.3),{out:o});
  P('M110 900 l 40 0 l 15 -70 l 20 140 l 18 -90 l 15 20 l 40 0 l 15 -50 l 20 100 l 15 -50 l 40 0',S(2,k2+0.1),S(2,k2+0.6),{stroke:'#8e6ad1',strokeWidth:6},o);
  T('45 мс',260,1010,46,S(2,k2+0.3),S(2,k2+0.6),{color:'#8e6ad1',out:o,font:'cap',bold:0});
  tile(470,700,360,340,S(2,k3-0.2),S(2,k3+0.2),o); T('шаги',650,760,46,S(2,k3),S(2,k3+0.3),{out:o});
  T('8 400',650,900,90,S(2,k3+0.1),S(2,k3+0.4),{color:DGRN,out:o,font:'cap',bold:0});
  // L3 compare weeks
  o=END(3); scene(o);
  bubble(80,290,750,150,S(3,0),S(3,0.4),o,{tailX:200,tailDir:-1});
  T('Почему эта неделя хуже?',CX,385,50,S(3,0.2),S(3,W(3,4)+0.2),{out:o});
  T('прошлая',100,560,46,S(3,W(3,4)),S(3,W(3,4)+0.3),{anchor:'start',color:'#777',out:o});
  sleepChart(80,580,750,250,[1,2,2,1,2,2,1,1,2,2,1,1],S(3,W(3,4)),S(3,W(3,5)+0.3),o,{label:false});
  T('эта',100,920,46,S(3,W(3,5)),S(3,W(3,5)+0.3),{anchor:'start',color:RED,out:o});
  sleepChart(80,940,750,250,[1,1,0,1,2,1,0,1,1,0,1,1],S(3,W(3,5)+0.2),S(3,W(3,7)+0.2),o,{label:false});
  // L4 example: late workout → shorter deep sleep
  o=END(4); scene(o);
  T('Например:',CX,360,80,S(4,0),S(4,0.4),{color:'#777',out:o});
  dumbbell(250,560,1.1,S(4,W(4,1)),S(4,W(4,3)+0.2),o); T('21:30',600,580,80,S(4,W(4,2)),S(4,W(4,3)+0.2),{color:BLUE,out:o,font:'cap',bold:0});
  T('глубокий сон',CX,760,58,S(4,W(4,4)),S(4,W(4,5)+0.2),{color:'#2f5fb3',out:o});
  T('обычно',110,860,42,S(4,W(4,5)),S(4,W(4,5)+0.2),{anchor:'start',color:'#777',out:o});
  F('M110 880 h 600 v 70 h -600 z',S(4,W(4,5)),S(4,W(4,6)),'#2f5fb3',o); P('M110 880 h 600 v 70 h -600 z',S(4,W(4,5)),S(4,W(4,6)),{strokeWidth:4},o);
  T('после тренировки',110,1030,42,S(4,W(4,6)),S(4,W(4,6)+0.2),{anchor:'start',color:'#777',out:o});
  F('M110 1050 h 440 v 70 h -440 z',S(4,W(4,6)),S(4,W(4,7)),'#2f5fb3',o); P('M110 1050 h 440 v 70 h -440 z',S(4,W(4,6)),S(4,W(4,7)),{strokeWidth:4},o);
  P('M550 1050 h 160 v 70 h -160 z',S(4,W(4,8)),S(4,W(4,8)+0.3),{stroke:RED,strokeWidth:4,strokeLineDash:[10,8]},o);
  T('−20 мин',630,1200,64,S(4,W(4,8)),S(4,W(4,9)+0.2),{color:RED,out:o,font:'cap',bold:0});
  // L5 honest
  o=END(5); scene(o);
  T('Честно:',CX,360,90,S(5,0),S(5,0.4),{out:o});
  chip(180,470,550,120,'это не диагноз',S(5,W(5,1)),S(5,W(5,3)+0.2),o,{size:62,color:RED});
  watch(230,900,0.9,S(5,W(5,4)-0.2),S(5,W(5,4)+0.3),o,{face:(x,y,w,h,a,b)=>{heart(x-25,y-5,0.5,a,b,o);T('58',x+22,y+12,44,a,b,{color:'#fff',out:o,font:'cap',bold:0});}});
  cloud(640,860,0.8,S(5,W(5,6)-0.2),S(5,W(5,7)),o); T('Claude',640,885,66,S(5,W(5,7)),S(5,W(5,7)+0.3),{color:BLUE,out:o});
  A(350,900,530,880,S(5,W(5,5)),S(5,W(5,6)+0.2),{stroke:BLUE,strokeWidth:7,strokeLineDash:[14,10]},o,0.1);
  T('данные уходят в Claude',CX,1180,50,S(5,W(5,5)),S(5,W(5,7)+0.2),{out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
