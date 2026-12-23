// Собирает воркер: все файлы игры сжаты и лежат внутри него
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import crypto from 'crypto';
const src = new URL('../public/', import.meta.url).pathname, out = new URL('../dist/', import.meta.url).pathname; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out + 'f', { recursive: true });
const MT = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2', bin: 'application/octet-stream', jpg: 'image/jpeg' }, list = []; let sum = 0;
const walk = d => { for (const n of fs.readdirSync(src + d)) { const p = d + n; if (n.startsWith('_')) continue; if (fs.statSync(src + p).isDirectory()) { walk(p + '/'); continue; } const raw = fs.readFileSync(src + p), ext = p.split('.').pop(), gz = ext !== 'woff2' && ext !== 'jpg', data = gz ? zlib.gzipSync(raw, { level: 9 }) : raw, id = 'f' + list.length; fs.writeFileSync(out + 'f/' + id + '.dat', data); sum += data.length; list.push({ p: '/' + p, id, t: MT[ext], gz, e: crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16), im: /^(assets|fonts)\/|three\./.test(p) }); } }; walk('');
fs.writeFileSync(out + 'worker.js', list.map(f => `import ${f.id} from './f/${f.id}.dat';`).join('\n') + `
import { bot } from '../tools/bot.mjs';
const F = {${list.map(f => `${JSON.stringify(f.p)}: [${f.id}, ${JSON.stringify(f.t)}, ${f.gz}, '"${f.e}"', ${f.im}]`).join(',\n')}};
export default {
  async fetch(req, env) {
    if (req.method === 'POST' && new URL(req.url).pathname === '/tg') return bot(req, env);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const p = new URL(req.url).pathname, f = F[p === '/' ? '/index.html' : p]; if (!f) return new Response('Not found', { status: 404 });
    const h = new Headers({ 'content-type': f[1], etag: f[3], 'cache-control': f[4] ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' });
    if ((req.headers.get('if-none-match') || '').includes(f[3])) return new Response(null, { status: 304, headers: h });
    if (!f[2]) return new Response(req.method === 'HEAD' ? null : f[0], { headers: h });
    if (/gzip/.test(req.headers.get('accept-encoding') || '')) { h.set('content-encoding', 'gzip'); return new Response(req.method === 'HEAD' ? null : f[0], { headers: h, encodeBody: 'manual' }); }
    return new Response(req.method === 'HEAD' ? null : new Response(f[0]).body.pipeThrough(new DecompressionStream('gzip')), { headers: h });
  },
};
`); console.log('файлов', list.length, 'вес', (sum / 1024 / 1024).toFixed(2), 'МБ');
