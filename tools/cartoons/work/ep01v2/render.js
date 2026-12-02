// node render.js [preview t1,t2 outdir] — рендер кадров через локальный http-сервер (fetch + кэш картинок)
const {chromium}=require('playwright'); const {spawn}=require('child_process'); const path=require('path'); const http=require('http'); const fs=require('fs');
const DIR=path.resolve(__dirname,'../../..'); // tools/ — чтобы был доступ к neurokadr/fonts
const T=JSON.parse(fs.readFileSync(path.join(__dirname,'timeline.json'))); const FPS=T.fps, DUR=T.dur;
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf'};
const srv=http.createServer((q,r)=>{const f=path.join(DIR,decodeURIComponent(q.url.split('?')[0])); fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();} r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'max-age=3600'}); r.end(d);});}).listen(0);
(async()=>{
  const port=srv.address().port; const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
  await p.goto(`http://127.0.0.1:${port}/cartoons/work/ep01v2/anim.html`); await p.evaluate(()=>init());
  const draw=async t=>{await p.evaluate(t=>{render(t);return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},t);};
  if(process.argv[2]==='preview'){
    for(const t of process.argv[3].split(',')){await draw(+t); await p.screenshot({path:path.join(process.argv[4],`pv_${t}.jpg`),type:'jpeg',quality:80});}
  } else {
    const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(FPS),'-i','-','-i',path.join(__dirname,'mix.wav'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-preset','medium','-c:a','aac','-b:a','192k','-shortest',path.join(__dirname,'out.mp4')],{stdio:['pipe','inherit','inherit']});
    const N=Math.round(DUR*FPS);
    for(let i=0;i<N;i++){await draw(i/FPS); const buf=await p.screenshot({type:'jpeg',quality:92}); if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r)); if(i%300==0) console.log('frame',i,'/',N);}
    ff.stdin.end(); await new Promise(r=>ff.on('close',r)); console.log('ok out.mp4');
  }
  await b.close(); srv.close();
})();
