// node build.js [--only-check t1,t2,...]  -> out/ep01_silent.mp4
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');const {execSync}=require('child_process');
const tl=JSON.parse(fs.readFileSync('timeline.json','utf8'));const fps=tl.fps;
const arg=process.argv[2]==='--only-check'?process.argv[3].split(',').map(Number):null;
function scroll(t){const k=tl.scroll;for(let i=1;i<k.length;i++)if(t<=k[i][0]){const [t0,y0]=k[i-1],[t1,y1]=k[i];const u=(t-t0)/(t1-t0);const e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;return y0+(y1-y0)*e}return k[k.length-1][1]}
(async()=>{
  const times=arg||[...Array(Math.round(tl.duration*fps)).keys()].map(i=>i/fps);
  fs.mkdirSync('out/site',{recursive:true});fs.mkdirSync('out/frames',{recursive:true});
  const b=await chromium.launch();
  const sp=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
  await sp.goto('file://'+path.resolve('site.html'));await sp.evaluate(()=>document.fonts.ready);
  const vp=await b.newPage({viewport:{width:1080,height:1920}});
  await vp.goto('file://'+path.resolve('video.html'));await vp.evaluate(()=>document.fonts.ready);
  await vp.evaluate(tl=>setup(tl),tl);
  for(const [i,t] of times.entries()){
    const n=arg?`chk_${t}`:String(i).padStart(4,'0');
    const sf=path.resolve(`out/site/${n}.jpg`);
    await sp.evaluate(([y,s,fr])=>render(y,s,fr),[scroll(t),Math.max(0,t),Math.round(t*fps)]);
    await sp.screenshot({path:sf,type:'jpeg',quality:90});
    await vp.evaluate(([t,f])=>seek(t,f),[t,'file://'+sf]);
    await vp.screenshot({path:`out/frames/${n}.jpg`,type:'jpeg',quality:93});
  }
  await b.close();
  if(!arg){execSync(`ffmpeg -y -loglevel error -framerate ${fps} -i out/frames/%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 17 out/ep01_silent.mp4`);console.log('done out/ep01_silent.mp4');}
  else console.log('checks done');
})();
