/* ======================= EP06 SCENES (3D print) ======================= */
const CX=455;
function tiles(x,y,cols,rows,sz,t0,t1,out){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){F(`M${x+c*sz} ${y+r*sz} h ${sz-6} v ${sz-6} h ${-(sz-6)} z`,t0,t1,'#dce9f5',out);}
  P(`M${x-4} ${y-4} h ${cols*sz+2} v ${rows*sz+2} h ${-(cols*sz+2)} z`,t0,t1,{stroke:'#b9c9da',strokeWidth:3},out);}
function dialog(x,y,w,t0,t1,tk,out){ // permission dialog; tk = time of "Разрешить" click
  F(`M${x} ${y} h ${w} v 250 h ${-w} z`,t0,lerp(t0,t1,0.4),'#ffffff',out);
  P(`M${x} ${y} h ${w} v 250 h ${-w} z`,t0,lerp(t0,t1,0.5),{strokeWidth:5},out);
  T('Claude хочет',x+w/2,y+70,50,lerp(t0,t1,0.3),lerp(t0,t1,0.6),{out});
  T('запустить печать',x+w/2,y+128,50,lerp(t0,t1,0.4),lerp(t0,t1,0.7),{out});
  R(x+40,y+160,(w-120)/2,66,lerp(t0,t1,0.6),t1,{strokeWidth:3,fill:'#eef0f3',fillStyle:'solid'},out);
  T('Отмена',x+40+(w-120)/4,y+205,38,lerp(t0,t1,0.7),t1,{color:'#777',out});
  const bx=x+80+(w-120)/2;
  R(bx,y+160,(w-120)/2,66,lerp(t0,t1,0.6),t1,{strokeWidth:3,fill:'#d4efdc',fillStyle:'solid',stroke:GRN},out);
  T('Разрешить',bx+(w-120)/4,y+205,38,lerp(t0,t1,0.7),t1,{color:DGRN,out});
  // pointer click
  const cx_=bx+(w-120)/2-16, cy_=y+212;
  P(`M${cx_} ${cy_} l 0 70 l 18 -18 l 14 30 l 12 -6 l -14 -30 l 26 -2 z`,tk-0.2,tk,{strokeWidth:4,fill:'#ffffff',fillStyle:'solid'},out);
  C(cx_,cy_,34,tk,tk+0.15,{stroke:GRN,strokeWidth:4},tk+0.35);
}
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  // L0 cover: broken hook on tiled wall + printer printing a new one
  let o=END(0); scene(o);
  T('Сломалась деталь?',CX,400,100,-1,-0.6,{color:RED,out:o});
  T('Claude её начертит',CX,515,90,-1,-0.6,{color:BLUE,out:o});
  P(`M${CX-260} 545 Q ${CX} 567 ${CX+260} 539`,-1,-0.6,{stroke:YEL,strokeWidth:16,roughness:1.4},o);
  tiles(80,650,3,5,84,-1,-0.6,o);
  hook(130,700,1.25,-1,-0.6,o,{broken:true});
  ground(380,850,1250,-1,-0.6,o);
  printer3d(610,1250,0.8,-1,-0.6,o,{layers:10,lt0:S(0,1.2),lt1:S(0,3.3)});
  A(300,1000,420,1080,S(0,0.6),S(0,1.0),{stroke:RED,strokeWidth:7},o,-0.3);
  // L1 describe in words + caliper 5 mm
  o=END(1); scene(o);
  bubble(80,300,750,230,S(1,0),S(1,0.4),o,{tailX:200,tailDir:-1});
  T('«Крючок для полотенца,',CX,390,58,S(1,0.4),S(1,W(1,4)),{out:o});
  T('отверстие 5 мм»',CX,465,58,S(1,W(1,5)-0.1),S(1,W(1,7)),{out:o});
  caliper(150,700,1.3,S(1,W(1,5)-0.2),S(1,W(1,7)+0.2),o,'5.0');
  hook(330,930,1.15,S(1,W(1,2)),S(1,W(1,4)+0.3),o,{color:'#d6e6fb'});
  A(250,1000,345,975,S(1,W(1,6)),S(1,W(1,6)+0.3),{stroke:RED,strokeWidth:6},o,0);
  T('⌀5',220,1010,52,S(1,W(1,6)),S(1,W(1,6)+0.3),{color:RED,out:o,font:'cap',bold:0});
  // L2 model as code + picture
  o=END(2); scene(o);
  codeScreen(80,290,750,340,[['difference() {','#e8e8e8'],['  cube([20, 60, 5]);','#4fd18b'],['  translate([10,50,-1])','#f5c542'],['    cylinder(d=5, h=7);','#f5c542'],['}','#e8e8e8']],S(2,0),S(2,W(2,4)),o);
  T('модель = чертёж из кода',CX,700,54,S(2,W(2,5)),S(2,W(2,6)+0.3),{color:DGRN,out:o});
  const pk=W(2,8);
  F('M170 760 h 570 v 520 h -570 z',S(2,pk-0.3),S(2,pk),'#ffffff',o);
  P('M170 760 h 570 v 520 h -570 z M170 806 h 570',S(2,pk-0.3),S(2,pk+0.1),{strokeWidth:5},o);
  T('предпросмотр',190,795,32,S(2,pk-0.2),S(2,pk+0.1),{anchor:'start',color:'#777',out:o,font:'cap',bold:0});
  hookRender(400,890,1.3,S(2,pk),S(2,pk+0.7),o);
  // L3 MCP + slicer → layers → printer
  o=END(3); scene(o);
  laptop(210,1000,1.05,S(3,0),S(3,0.6),o); table(210,1000,300,S(3,0),S(3,0.3),o);
  chip(80,320,330,90,'MCP-сервер',S(3,W(3,2)-0.2),S(3,W(3,3)),o,{size:46,color:DGRN});
  chip(470,320,330,90,'слайсер',S(3,W(3,4)-0.2),S(3,W(3,5)),o,{size:46,color:DGRN});
  const lk=W(3,5);
  for(let i=0;i<7;i++){const y=760-i*34, w=i<5?200:70, x=i<5?355:485;
    F(`M${x} ${y} h ${w} v 26 h ${-w} z`,S(3,lk+i*0.12),S(3,lk+i*0.12+0.2),PLA,o);
    P(`M${x} ${y} h ${w} v 26 h ${-w} z`,S(3,lk+i*0.12),S(3,lk+i*0.12+0.2),{strokeWidth:3,stroke:'#b8652a'},o);}
  T('слои',455,820,50,S(3,lk+0.6),S(3,lk+1.0),{out:o});
  A(270,850,345,720,S(3,W(3,4)),S(3,W(3,4)+0.4),{stroke:BLUE,strokeWidth:6},o,0.2);
  printer3d(660,1250,0.62,S(3,W(3,8)-0.5),S(3,W(3,8)+0.3),o);
  A(560,620,640,930,S(3,W(3,8)),S(3,W(3,8)+0.4),{stroke:BLUE,strokeWidth:6},o,-0.2);
  // L4 permission → print → part in hand
  o=END(4); scene(o);
  dialog(150,290,610,S(4,0),S(4,0.8),S(4,W(4,1)+0.1),o);
  ground(80,830,1250,S(4,W(4,2)),S(4,W(4,2)+0.3),o);
  printer3d(320,1250,0.75,S(4,W(4,2)-0.3),S(4,W(4,2)+0.3),o,{layers:10,lt0:S(4,W(4,2)),lt1:S(4,W(4,6)-0.05),layersOut:S(4,W(4,6)+0.15)});
  A(360,1050,560,1000,S(4,W(4,6)),S(4,W(4,6)+0.35),{stroke:BLUE,strokeWidth:6},o,-0.25);
  hookRender(640,960,0.95,S(4,W(4,6)+0.2),S(4,W(4,8)),o);
  P('M590 1180 l 30 30 l 60 -70',S(4,W(4,8)),S(4,W(4,9)),{stroke:GRN,strokeWidth:12},o);
  T('готово',700,1290,56,S(4,W(4,8)),S(4,W(4,9)+0.2),{color:DGRN,out:o});
  // L5 honest limits
  o=END(5); scene(o);
  T('Честно:',CX,350,90,S(5,0),S(5,0.4),{out:o});
  printer3d(230,720,0.5,S(5,W(5,1)),S(5,W(5,3)),o);
  T('свой принтер',470,600,60,S(5,W(5,2)),S(5,W(5,3)+0.2),{anchor:'start',out:o});
  caliper(110,860,1.0,S(5,W(5,4)-0.1),S(5,W(5,6)),o,'5.1');
  T('меряешь размеры',600,975,50,S(5,W(5,5)),S(5,W(5,6)+0.2),{out:o});
  hook(200,1030,0.85,S(5,W(5,9)-0.2),S(5,W(5,10)),o);
  C(220,1065,30,S(5,W(5,12)),S(5,W(5,12)+0.2),{fill:'#9aa3b2',fillStyle:'solid',strokeWidth:3},o);
  P('M205 1050 l 30 30 M235 1050 l -30 30',S(5,W(5,12)+0.1),S(5,W(5,12)+0.3),{stroke:RED,strokeWidth:6},o);
  T('с первого раза',420,1110,54,S(5,W(5,8)),S(5,W(5,10)+0.2),{anchor:'start',out:o});
  T('может не сесть',420,1180,54,S(5,W(5,12)),S(5,W(5,14)+0.2),{anchor:'start',color:RED,out:o});
  // L6 CTA
  promptikCTA(S,W,tl,6,CX);
  buildCaps(tl);
};
