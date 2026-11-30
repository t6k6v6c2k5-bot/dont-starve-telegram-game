/* ======================= EP08 DOODLES (smart home) ======================= */
// light bulb; on = glowing yellow with rays
function bulb(x,y,s,t0,t1,out,{on=true,rays=true}={}){
  let [a,b]=sub(t0,t1,0,0.6);
  const glass=`M${x-34*s} ${y+20*s} C ${x-70*s} ${y-10*s} ${x-62*s} ${y-90*s} ${x} ${y-92*s} C ${x+62*s} ${y-90*s} ${x+70*s} ${y-10*s} ${x+34*s} ${y+20*s} Z`;
  F(glass,a,b,on?'#ffe46b':'#eef0f3',out); P(glass,a,b,{strokeWidth:5},out);
  P(`M${x-14*s} ${y+20*s} L ${x-8*s} ${y-30*s} M${x+14*s} ${y+20*s} L ${x+8*s} ${y-30*s} M${x-8*s} ${y-30*s} q ${8*s} ${-12*s} ${16*s} 0`,lerp(a,b,0.5),b,{strokeWidth:3,stroke:on?'#c98a00':'#9aa3b2'},out);
  [a,b]=sub(t0,t1,0.5,0.8);
  F(`M${x-30*s} ${y+20*s} h ${60*s} v ${36*s} h ${-60*s} z`,a,b,'#9aa3b2',out);
  P(`M${x-30*s} ${y+20*s} h ${60*s} v ${36*s} h ${-60*s} z M${x-30*s} ${y+32*s} h ${60*s} M${x-30*s} ${y+44*s} h ${60*s}`,a,b,{strokeWidth:4},out);
  if(on&&rays){[a,b]=sub(t0,t1,0.75,1);
    for(let k=0;k<7;k++){const an=Math.PI*(1.05+k*0.15), r1=95*s, r2=130*s;
      L(x+Math.cos(an)*r1,y-40*s+Math.sin(an)*r1,x+Math.cos(an)*r2,y-40*s+Math.sin(an)*r2,lerp(a,b,k/7),lerp(a,b,(k+1)/7),{stroke:'#f5b800',strokeWidth:6},out);}}
}
// apartment cut-away: 2x2 rooms with lamps; lit[i] = whether room i light on (0 TL,1 TR,2 BL,3 BR)
function flat(x,y,w,h,t0,t1,out,{lit=[1,1,1,1],dark=null}={}){
  let [a,b]=sub(t0,t1,0,0.4);
  const rooms=[[x,y],[x+w/2,y],[x,y+h/2],[x+w/2,y+h/2]];
  rooms.forEach(([rx,ry],i)=>F(`M${rx} ${ry} h ${w/2} v ${h/2} h ${-w/2} z`,a,b,lit[i]?'#fff3c4':'#5b6478',out));
  P(`M${x} ${y} h ${w} v ${h} h ${-w} z M${x+w/2} ${y} v ${h} M${x} ${y+h/2} h ${w}`,a,b,{strokeWidth:6},out);
  const roof=`M${x-30} ${y} L ${x+w/2} ${y-120} L ${x+w+30} ${y} Z`; F(roof,a,b,'#e86a55',out); P(roof,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.4,1);
  rooms.forEach(([rx,ry],i)=>{const cx=rx+w/4, cy=ry+20;
    L(cx,ry,cx,cy+20,a,b,{strokeWidth:3},out);
    F(`M${cx-26} ${cy+20} h 52 l -10 -22 h -32 z`,a,b,lit[i]?'#ffd76a':'#8a93a6',out);
    P(`M${cx-26} ${cy+20} h 52 l -10 -22 h -32 z`,a,b,{strokeWidth:3},out);
    if(lit[i])F(`M${cx-26} ${cy+20} L ${cx-70} ${ry+h/2-6} L ${cx+70} ${ry+h/2-6} L ${cx+26} ${cy+20} Z`,a,b,'#fff8d8',out,0.9);});
  // optional: a set of rooms going dark at time `dark`
  if(dark!==null){rooms.forEach(([rx,ry],i)=>{if(!lit[i])return;F(`M${rx+3} ${ry+3} h ${w/2-6} v ${h/2-6} h ${-(w/2-6)} z`,dark,dark+0.25,'#5b6478',out);
    const cx=rx+w/4,cy=ry+20;F(`M${cx-26} ${cy+20} h 52 l -10 -22 h -32 z`,dark,dark+0.25,'#8a93a6',out);P(`M${cx-26} ${cy+20} h 52 l -10 -22 h -32 z`,dark,dark+0.25,{strokeWidth:3},out);L(cx,ry+3,cx,cy+20,dark,dark+0.25,{strokeWidth:3},out);});}
}
// Home Assistant style hub (small white box with house logo)
function hub(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  const d=`M${x-70*s} ${y-70*s} h ${140*s} q ${14*s} 0 ${14*s} ${14*s} v ${112*s} q 0 ${14*s} ${-14*s} ${14*s} h ${-140*s} q ${-14*s} 0 ${-14*s} ${-14*s} v ${-112*s} q 0 ${-14*s} ${14*s} ${-14*s} z`;
  F(d,a,b,'#ffffff',out); P(d,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1);
  P(`M${x-36*s} ${y+30*s} v ${-36*s} l ${36*s} ${-32*s} l ${36*s} ${32*s} v ${36*s} z`,a,b,{stroke:'#18bcf2',strokeWidth:6},out);
  C(x,y+4*s,14*s,b-0.1,b,{fill:'#18bcf2',fillStyle:'solid',stroke:'#18bcf2',strokeWidth:2},out);}
// smartphone with a chat
function phoneChat(x,y,s,t0,t1,out,msg,fs=22){let [a,b]=sub(t0,t1,0,0.4);
  const d=`M${x-90*s} ${y-170*s} h ${180*s} q ${20*s} 0 ${20*s} ${20*s} v ${300*s} q 0 ${20*s} ${-20*s} ${20*s} h ${-180*s} q ${-20*s} 0 ${-20*s} ${-20*s} v ${-300*s} q 0 ${-20*s} ${20*s} ${-20*s} z`;
  F(d,a,b,'#2b2b2b',out); F(`M${x-92*s} ${y-140*s} h ${184*s} v ${260*s} h ${-184*s} z`,a,b,'#f4f6fa',out); P(d,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.4,1);
  const ms=Array.isArray(msg)?msg:[msg];
  F(`M${x-88*s} ${y-80*s} h ${176*s} v ${20*s+ms.length*fs*1.4*s} h ${-176*s} z`,a,lerp(a,b,0.3),'#d8e8fb',out);
  ms.forEach((m,k)=>T(m,x,y-80*s+fs*1.25*s+k*fs*1.4*s,fs*s,lerp(a,b,0.3+0.3*k),lerp(a,b,0.6+0.3*k),{out,font:'cap',bold:0}));}
