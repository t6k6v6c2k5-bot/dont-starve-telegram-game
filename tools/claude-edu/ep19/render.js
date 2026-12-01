// node render.js  -> out/slide_01.jpg ... (1080x1350, JPEG q90)
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});
  await p.goto('file://'+path.resolve(__dirname,'slides.html'));
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>setTimeout(r,300));overlays();});
  const ids=await p.$$eval('section.s',a=>a.map(s=>s.id));
  for(const [i,id] of ids.entries()){const el=await p.$('#'+id);
    await el.screenshot({path:path.join(__dirname,'out',`slide_${String(i+1).padStart(2,'0')}.jpg`),type:'jpeg',quality:90});}
  // overflow check: any element extending beyond its section or overlapping handle
  const issues=await p.evaluate(()=>{const out=[];document.querySelectorAll('section.s').forEach(s=>{const sb=s.getBoundingClientRect();
    s.querySelectorAll('*').forEach(e=>{if(e.closest('svg.ov'))return;const r=e.getBoundingClientRect();if(!r.width)return;
      if(r.right>sb.right+1||r.bottom>sb.bottom+1||r.left<sb.left-1)out.push(s.id+' overflow '+e.tagName+'.'+e.className);
      if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow==='visible'&&e.children.length===0)out.push(s.id+' textoverflow '+e.textContent.slice(0,40));});});return out;});
  console.log(ids.length,'slides',issues.join('\n'));
  await b.close();
})();
