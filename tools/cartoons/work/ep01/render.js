// node render.js [preview t1,t2,... outdir] — без аргументов рендерит все кадры в frames.mp4 (без звука)
const {chromium}=require('playwright'); const {spawn}=require('child_process'); const path=require('path');
const FPS=30, DUR=38.5;
(async()=>{
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
  await p.goto('file://'+path.resolve(__dirname,'anim.html')); await p.evaluate(()=>document.fonts.ready);
  if(process.argv[2]==='preview'){
    for(const t of process.argv[3].split(',')){ await p.evaluate(t=>render(t),+t);
      await p.screenshot({path:path.join(process.argv[4]||'.',`pv_${t}.jpg`),type:'jpeg',quality:80}); }
    return b.close();
  }
  const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(FPS),'-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium',path.join(__dirname,'frames.mp4')],{stdio:['pipe','inherit','inherit']});
  const N=Math.round(DUR*FPS);
  for(let i=0;i<N;i++){ await p.evaluate(t=>render(t),i/FPS);
    const buf=await p.screenshot({type:'jpeg',quality:92}); if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r));
    if(i%150==0) console.log('frame',i,'/',N); }
  ff.stdin.end(); await new Promise(r=>ff.on('close',r)); await b.close(); console.log('ok frames.mp4');
})();
