/* ======================= EP10 DOODLES (receipt printer) ======================= */
// thermal receipt printer; paper grows from slot: paperLen 0..1 animated between pt0..pt1, lines = receipt text
function receiptPrinter(x,y,s,t0,t1,out,{lines=[],pt0=null,pt1=null,paperH=520}={}){
  let [a,b]=sub(t0,t1,0,0.6);
  const body=`M${x-150*s} ${y-60*s} h ${300*s} q ${24*s} 0 ${24*s} ${24*s} v ${120*s} q 0 ${16*s} ${-16*s} ${16*s} h ${-316*s} q ${-16*s} 0 ${-16*s} ${-16*s} v ${-120*s} q 0 ${-24*s} ${24*s} ${-24*s} z`;
  F(body,a,b,'#3a3f4b',out); P(body,a,b,{strokeWidth:5},out);
  F(`M${x-110*s} ${y-60*s} h ${220*s} v ${-18*s} h ${-220*s} z`,a,b,'#1e2430',out);
  [a,b]=sub(t0,t1,0.5,1);
  C(x+110*s,y+30*s,22*s,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:3},out);
  R(x-120*s,y+10*s,120*s,20*s,a,b,{fill:'#5b6478',fillStyle:'solid',strokeWidth:2},out);
  if(pt0===null)return;
  // paper rising out of the slot (drawn as flat fill + outline; text lines reveal in sequence)
  const pw=290*s, top=y-78*s-paperH*s;
  const zig=(yy)=>{let d=`M${x-pw/2} ${yy}`;for(let i=0;i<10;i++)d+=` l ${pw/20} ${-10*s} l ${pw/20} ${10*s}`;return d;};
  F(`${zig(top)} V ${y-78*s} H ${x-pw/2} Z`,pt0,lerp(pt0,pt1,0.3),'#ffffff',out);
  P(`${zig(top)} V ${y-78*s} M ${x-pw/2} ${top} V ${y-78*s} M ${x+pw/2} ${top} V ${y-78*s}`,pt0,lerp(pt0,pt1,0.3),{strokeWidth:4},out);
  lines.forEach(([txt,col,sz],i)=>{const u0=lerp(pt0,pt1,0.3+0.7*i/lines.length),u1=lerp(pt0,pt1,0.3+0.7*(i+1)/lines.length);
    T(txt,x-pw/2+16*s,top+48*s+i*42*s,(sz||26)*s,u0,u1,{anchor:'start',color:col||INK,out,font:'cap',bold:0});});
}
function sunIcon(x,y,s,t0,t1,out){C(x,y,60*s,t0,t1,{fill:YEL,fillStyle:'solid',stroke:'#e0a000',strokeWidth:4},out);
  for(let k=0;k<8;k++){const a=k*Math.PI/4;L(x+Math.cos(a)*42*s,y+Math.sin(a)*42*s,x+Math.cos(a)*60*s,y+Math.sin(a)*60*s,t0,t1,{stroke:'#e0a000',strokeWidth:4},out);}}
function alarmClock(x,y,s,t0,t1,out,time='7:00'){
  C(x,y,170*s,t0,t1,{fill:'#ffffff',fillStyle:'solid',strokeWidth:6},out);
  C(x-60*s,y-75*s,50*s,t0,t1,{fill:RED,fillStyle:'solid',strokeWidth:4},out);C(x+60*s,y-75*s,50*s,t0,t1,{fill:RED,fillStyle:'solid',strokeWidth:4},out);
  L(x-50*s,y+80*s,x-65*s,y+105*s,t0,t1,{strokeWidth:5},out);L(x+50*s,y+80*s,x+65*s,y+105*s,t0,t1,{strokeWidth:5},out);
  T(time,x,y+16*s,48*s,t0,t1,{out,font:'cap',bold:0});}
