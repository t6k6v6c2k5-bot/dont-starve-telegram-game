// node build.js [--only-check t1,t2] [--audio voice.mp3]
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');const {execSync}=require('child_process');
const tl=JSON.parse(fs.readFileSync('timeline.json','utf8'));const fps=tl.fps;
const ci=process.argv.indexOf('--only-check');const arg=ci>0?process.argv[ci+1].split(',').map(Number):null;
(async()=>{
  const times=arg||[...Array(Math.round(tl.duration*fps)).keys()].map(i=>i/fps);
  fs.mkdirSync('out/frames',{recursive:true});
  const b=await chromium.launch();const vp=await b.newPage({viewport:{width:1080,height:1920}});
  await vp.goto('file://'+path.resolve('video.html'));await vp.evaluate(()=>document.fonts.ready);
  await vp.evaluate(tl=>setup(tl),tl);
  await vp.evaluate(async()=>{await document.fonts.ready; await new Promise(r=>setTimeout(r,300)); fitAll();});
  for(const [i,t] of times.entries()){const n=arg?`chk_${t}`:String(i).padStart(4,'0');
    await vp.evaluate(t=>seek(t),t);await vp.screenshot({path:`out/frames/${n}.jpg`,type:'jpeg',quality:93});}
  await b.close();
  if(!arg){execSync(`ffmpeg -y -loglevel error -framerate ${fps} -i out/frames/%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 17 out/silent.mp4`);console.log('done out/silent.mp4');}
  else console.log('checks done');
})();
