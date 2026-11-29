/* ======================= EP08 SCENES (Home Assistant) ======================= */
const CX=455;
function thermo(x,y,s,t0,t1,out){P(`M${x-14*s} ${y} v ${-110*s} a ${14*s} ${14*s} 0 0 1 ${28*s} 0 v ${110*s}`,t0,t1,{strokeWidth:5},out);
  C(x,y+18*s,44*s,t0,t1,{fill:RED,fillStyle:'solid',strokeWidth:5},out);F(`M${x-6*s} ${y} v ${-70*s} h ${12*s} v ${70*s} z`,t0,t1,RED,out);}
function socket(x,y,s,t0,t1,out){R(x-50*s,y-50*s,100*s,100*s,t0,t1,{fill:'#ffffff',fillStyle:'solid',strokeWidth:5},out);
  C(x,y,70*s,t0,t1,{strokeWidth:4},out);C(x-14*s,y,12*s,t0,t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);C(x+14*s,y,12*s,t0,t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);}
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: flat with lights on + phone "Выключи свет" → lights go off on «выключит»
  let o=END(0); scene(o);
  T('Забыл выключить свет?',CX,400,92,-1,-0.6,{color:RED,out:o});
  T('Claude выключит.',CX,515,96,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-250} 545 Q ${CX} 567 ${CX+250} 539`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  flat(100,760,460,400,-1,-0.6,o,{lit:[1,1,1,1],dark:S(0,W(0,7))});
  phoneChat(720,960,1.0,-1,-0.6,o,['Выключи','свет'],32);
  A(610,900,575,900,S(0,W(0,3)),S(0,W(0,3)+0.3),{stroke:BLUE,strokeWidth:7},o,0);
  // L1 Home Assistant hub = brain
  o=END(1); scene(o);
  hub(CX,640,1.5,S(1,0),S(1,0.6),o);
  T('Home Assistant',CX,840,70,S(1,W(1,2)),S(1,W(1,3)+0.3),{color:'#18a6d6',out:o});
  T('мозг умного дома',CX,920,56,S(1,W(1,4)),S(1,W(1,6)+0.2),{out:o});
  bulb(190,1180,0.7,S(1,W(1,4)),S(1,W(1,4)+0.4),o,{rays:false});
  socket(455,1150,0.9,S(1,W(1,5)),S(1,W(1,5)+0.3),o);
  thermo(720,1160,0.8,S(1,W(1,6)),S(1,W(1,6)+0.3),o);
  for(const [x,k] of [[190,4],[455,5],[720,6]])L(CX,960,x,1060,S(1,W(1,k)-0.1),S(1,W(1,k)+0.2),{stroke:'#18bcf2',strokeWidth:4},o);
  // L2 connect to Claude by a link
  o=END(2); scene(o);
  cloud(250,560,0.8,S(2,0),S(2,0.5),o); T('Claude',250,585,70,S(2,0.4),S(2,0.8),{color:BLUE,out:o});
  hub(680,1020,1.1,S(2,0.2),S(2,0.7),o);
  A(330,660,620,920,S(2,W(2,4)),S(2,W(2,5)+0.2),{stroke:BLUE,strokeWidth:7},o,-0.2);
  chip(90,1180,520,96,'https://…/api/mcp',S(2,W(2,5)),S(2,W(2,6)+0.2),o,{size:40,color:BLUE});
  // L3 from the office: phone with the message
  o=END(3); scene(o);
  F('M110 430 h 220 v 700 h -220 z',S(3,0),S(3,0.4),'#cfd8e6',o);
  P('M110 430 h 220 v 700 h -220 z',S(3,0),S(3,0.4),{strokeWidth:5},o);
  for(let r=0;r<6;r++)for(let c=0;c<2;c++)R(140+c*100,470+r*105,60,60,S(3,0.2+0.03*(r*2+c)),S(3,0.3+0.03*(r*2+c)),{fill:'#8fb3e0',fillStyle:'solid',strokeWidth:3},o);
  T('офис',220,1190,52,S(3,W(3,1)),S(3,W(3,2)+0.2),{out:o});
  phoneChat(600,820,1.35,S(3,W(3,2)),S(3,W(3,7)+0.2),o,['Выключи','свет','во всей','квартире'],30);
  // L4 lights go off + socket + temperature
  o=END(4); scene(o);
  flat(100,560,460,400,S(4,0),S(4,0.5),o,{lit:[1,1,1,1],dark:S(4,W(4,1))});
  socket(700,560,0.9,S(4,W(4,3)-0.2),S(4,W(4,3)+0.2),o);
  T('выкл.',700,680,46,S(4,W(4,3)),S(4,W(4,3)+0.3),{color:'#777',out:o});
  thermo(700,900,0.8,S(4,W(4,6)-0.2),S(4,W(4,6)+0.2),o);
  chip(560,1010,280,100,'дома 21°',S(4,W(4,6)),S(4,W(4,7)+0.2),o,{size:48,color:RED});
  // L5 honest limits
  o=END(5); scene(o);
  T('Честно:',CX,350,90,S(5,0),S(5,0.4),{out:o});
  bulb(200,640,0.8,S(5,W(5,1)),S(5,W(5,3)),o);
  T('умные лампы',420,640,62,S(5,W(5,2)),S(5,W(5,3)+0.2),{anchor:'start',out:o});
  house(220,1150,0.8,S(5,W(5,5)),S(5,W(5,6)),o);
  cloud(640,920,0.7,S(5,W(5,8)-0.2),S(5,W(5,9)),o);
  T('интернет',640,945,46,S(5,W(5,9)),S(5,W(5,9)+0.3),{color:BLUE,out:o});
  A(330,1010,540,960,S(5,W(5,8)),S(5,W(5,9)+0.2),{stroke:BLUE,strokeWidth:6},o,-0.2);
  T('доступ к дому',640,1130,54,S(5,W(5,6)),S(5,W(5,7)+0.2),{out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
