/* ======================= EP26 SCENES (6 board games vs Claude — Game Master MCP, honest Battleship) ======================= */
const CX=455;
window.setup=function(tl){
  const S=(i,off=0)=>tl.lines[i].t0+(i>0?0.2:0)+off, END=i=>tl.lines[i].t1;
  const W=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)]-tl.lines[i].t0-0.2;
  const WT=(i,k)=>tl.lines[i].wt[Math.min(k,tl.lines[i].wt.length-1)];
  // ---------- L0 cover: BIG "6" + six game boxes ----------
  let o=END(0); scene(o);
  T('6',165,520,300,-1,-0.6,{color:RED,out:o,bold:2.5});
  T('настольных игр',300,395,72,-1,-0.6,{anchor:'start',out:o});
  T('против Claude',300,475,72,-1,-0.6,{anchor:'start',color:BLUE,out:o});
  P(`M300 500 Q 520 520 760 494`,-1,-0.6,{stroke:YEL,strokeWidth:14,roughness:1.4},o);
  spark(800,440,34,-1,-0.6,o);
  const TX=[70,335,600], TY=[560,790], TW=240, TH=210;
  const lab=['шахматы','морской бой','4 в ряд','шашки','крестики-нолики','нарды'];
  lab.forEach((l,k)=>{const x=TX[k%3],y=TY[Math.floor(k/3)];tile(x,y,TW,TH,'',-1,-0.6,o);T(l,x+TW/2,y+TH-16,l.length>12?28:34,-1,-0.6,{out:o,color:'#5a4a3a'});});
  { // chess tile
    const x=TX[0]+55,y=TY[0]+14,s=130,c=board(x,y,s,8,-1,-0.6,o);
    piece(x+4*c+c/2,y+7*c+c*0.95,0.45,'k',true,-1,-0.6,o);piece(x+3*c+c/2,y+2*c+c*0.95,0.45,'q',false,-1,-0.6,o);
    piece(x+5*c+c/2,y+4*c+c*0.95,0.4,'p',true,-1,-0.6,o);piece(x+2*c+c/2,y+3*c+c*0.95,0.4,'p',false,-1,-0.6,o);
  }
  { // battleship tile
    const x=TX[1]+62,y=TY[0]+24,c=seaGrid(x,y,132,-1,-0.6,o);
    ship(x,y,c,1,1,4,'h',-1,-0.6,o);ship(x,y,c,7,3,3,'v',-1,-0.6,o);ship(x,y,c,2,6,2,'h',-1,-0.6,o);
    boom(x,y,c,2,1,-1,-0.6,o);splash(x,y,c,5,5,-1,-0.6,o);splash(x,y,c,4,8,-1,-0.6,o);
  }
  c4(TX[2]+40,TY[0]+18,160,-1,-0.6,o);
  checkersMini(TX[0]+55,TY[1]+14,130,-1,-0.6,o);
  ttt(TX[1]+55,TY[1]+18,130,-1,-0.6,o);
  bgMini(TX[2]+30,TY[1]+22,180,128,-1,-0.6,o);
  T('бесплатно · open-source',CX,1070,58,S(0,W(0,7)),S(0,W(0,8)+0.4),{color:GRN,out:o});
  klodSticker(CX,1150,-1,-0.6,Math.min(o,3.4));
  // ---------- L1 Game Master keeps the board and the rules ----------
  o=END(1); scene(o);
  T('Game Master',CX,345,96,S(1,0),S(1,W(1,1)+0.2),{color:'#e07b1f',out:o});
  T('хранит доску и правила',CX,420,50,S(1,W(1,2)),S(1,W(1,3)+0.3),{color:'#6b6b6b',out:o});
  const bx=255,by=470,bs=400,c1=board(bx,by,bs,8,S(1,W(1,2)-0.3),S(1,W(1,3)),o);
  const sq=(f,r)=>[bx+f*c1+c1/2,by+(8-r)*c1+c1*0.93];
  const pc=(f,r,k,w,s=0.62)=>{const [x,y]=sq(f,r);piece(x,y,s,k,w,S(1,W(1,3)),S(1,W(1,4)),o);};
  pc(4,1,'k',true);pc(3,1,'q',true);pc(4,4,'p',true);pc(5,2,'p',true);pc(6,2,'p',true);
  pc(4,8,'k',false);pc(3,8,'q',false);pc(3,5,'p',false);pc(5,7,'p',false);pc(6,7,'p',false);
  { // illegal move: pawn e4 -> e6
    const [x1,y1]=sq(4,4),[x2,y2]=sq(4,6);
    A(x1+30,y1-40,x2+30,y2-30,S(1,W(1,5)),S(1,W(1,7)),{stroke:RED,strokeWidth:7},o,0.35);
    mark(x2+30,y2-25,'no',S(1,W(1,7)),S(1,W(1,8)),o,34);
  }
  T('так ходить нельзя!',CX,960,64,S(1,W(1,7)),S(1,W(1,8)+0.3),{color:RED,out:o});
  T('Claude играет по правилам',CX,1050,52,S(1,W(1,8)),S(1,W(1,8)+0.45),{color:BLUE,out:o});
  // ---------- L2 Battleship: your ships are hidden from Claude ----------
  o=END(2); scene(o);
  T('Морской бой',CX,340,90,S(2,0),S(2,W(2,2)+0.2),{out:o});
  const gx1=75,gx2=495,gy=450,gs=350;
  const c2=seaGrid(gx1,gy,gs,S(2,W(2,1)-0.2),S(2,W(2,2)),o);
  [[1,1,5,'h'],[7,2,4,'v'],[2,5,3,'h'],[0,6,3,'v'],[4,8,2,'h']].forEach(([cc,r,n,d],k)=>ship(gx1,gy,c2,cc,r,n,d,S(2,W(2,2)+k*0.08),S(2,W(2,2)+k*0.08+0.2),o));
  T('твоё поле',gx1+gs/2,gy+gs+62,50,S(2,W(2,2)),S(2,W(2,3)),{out:o});
  seaGrid(gx2,gy,gs,S(2,W(2,3)-0.2),S(2,W(2,4)),o);
  for(let i=0;i<10;i++)for(let j=0;j<10;j++)if((i*3+j*7)%5===0)qmark(gx2,gy,c2,j,i,S(2,W(2,4)),S(2,W(2,4)+0.3),o);
  eyeOff(gx2+gs/2,gy+gs/2,1.3,S(2,W(2,4)),S(2,W(2,5)+0.2),o);
  spark(gx2+42,gy+gs+48,22,S(2,W(2,6)-0.1),S(2,W(2,6)+0.2),o);
  T('видит Claude',gx2+gs/2+20,gy+gs+62,50,S(2,W(2,6)),S(2,W(2,6)+0.3),{out:o});
  // Claude fires: miss then hit, shown on both boards
  splash(gx1,gy,c2,4,3,S(2,W(2,7)),S(2,W(2,7)+0.15),o);splash(gx2,gy,c2,4,3,S(2,W(2,7)),S(2,W(2,7)+0.15),o);
  boom(gx1,gy,c2,7,4,S(2,W(2,8)),S(2,W(2,8)+0.2),o);boom(gx2,gy,c2,7,4,S(2,W(2,8)),S(2,W(2,8)+0.2),o);
  T('программа прячет твои корабли',CX,965,50,S(2,W(2,4)),S(2,W(2,8)),{color:BLUE,out:o});
  mark(200,1075,'yes',S(2,W(2,9)),S(2,W(2,10)),o,40);
  T('всё по-честному',260,1095,64,S(2,W(2,9)),S(2,W(2,10)+0.3),{anchor:'start',color:GRN,out:o});
  // ---------- L3 honest: small project, every move spends Claude's limit ----------
  o=END(3); scene(o);
  T('Честно:',CX,345,92,S(3,0),S(3,0.35),{out:o});
  star(150,480,40,S(3,W(3,1)-0.1),S(3,W(3,1)+0.2),o);
  T('4 звезды на GitHub',210,500,54,S(3,W(3,1)),S(3,W(3,2)),{anchor:'start',out:o});
  T('проект маленький',CX,600,64,S(3,W(3,2)),S(3,W(3,3)),{out:o});
  T('лимит Claude',CX,710,58,S(3,W(3,4)-0.1),S(3,W(3,5)),{color:BLUE,out:o});
  const mt=[WT(3,5),WT(3,6),WT(3,6)+0.2,WT(3,7),WT(3,7)+0.2,WT(3,8),WT(3,8)+0.2];
  meter(110,760,690,110,9,mt,S(3,W(3,4)-0.1),S(3,W(3,5)-0.05),o);
  const segW=(690-20)/9;
  mt.forEach((t,k)=>{const i=8-k;T('-1',110+10+i*segW+segW/2,832,50,t-0.05,t+0.12,{color:RED,out:t+0.45});});
  { // a little chess pawn making "a move"
    const x=160,y=1080;board(x-60,y-120,120,4,S(3,W(3,4)),S(3,W(3,5)),o);
    A(x-30,y-30,x+30,y-90,S(3,W(3,5)),S(3,W(3,6)),{stroke:RED,strokeWidth:6},o,0.3);
  }
  T('каждый ход Claude =',290,1010,52,S(3,W(3,5)),S(3,W(3,6)+0.2),{anchor:'start',out:o});
  T('его сообщение',290,1075,52,S(3,W(3,6)),S(3,W(3,7)),{anchor:'start',color:'#6b6b6b',out:o});
  // ---------- L4 CTA ----------
  promptikCTA(S,W,tl,4,CX);
  buildCaps(tl);
};
