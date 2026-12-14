// Records a vertical 1080x1920 timelapse of the city as an MP4 for Reels/TikTok.
// Frames are captured with a fake clock, so the video is smooth however slow the machine is.
//
//   node tools/record-video.cjs [out.mp4] [url-params]
//   node tools/record-video.cjs reel.mp4 "timelapse&seconds=12"
//   node tools/record-video.cjs promo.mp4 "timelapse&demo=400&time=tl&title=КРИВОЙ РОГ&subtitle=Подпишись — получи квартиру"
//
// Needs Playwright (with Chromium) and ffmpeg. BASE env var picks the site (default: production).
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');

const out = path.resolve(process.argv[2] || 'reel.mp4');
const extra = process.argv[3] || 'timelapse&seconds=12';
const base = process.env.BASE || 'https://pixel-city.vladgol2284.workers.dev';
const seconds = parseFloat((extra.match(/seconds=([\d.]+)/) || [])[1] || '20');
const FPS = 30, TAIL = 2.5; // extra seconds holding the final frame

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000); // time only moves when we step a frame
  const url = `${base}${base.includes("?") ? "&" : "/?"}video${/(^|&)time=/.test(extra) ? '' : '&time=day'}&${extra}`;
  await page.goto(url);
  await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 30000 });
  const total = Math.ceil((seconds + 1.2 + TAIL) * FPS);
  for (let i = 0; i < total; i++) {
    await page.clock.runFor(1000 / FPS);
    // wait (in real time) for map tiles under the camera, so no frame shows holes
    for (let k = 0; k < 60 && await page.evaluate(() => window.__city && window.__city.pending()); k++) { await page.waitForTimeout(80); await page.clock.runFor(1); }
    await page.screenshot({ path: path.join(dir, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    if (i % 60 === 0) process.stdout.write(`frame ${i}/${total}\r`);
  }
  await browser.close();
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.status !== 0) process.exit(1);
  console.log('\nsaved', out);
})();
