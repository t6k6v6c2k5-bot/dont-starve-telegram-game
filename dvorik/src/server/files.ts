export { V } from '../../dist/pack/index.js'; import F from '../../dist/pack/index.js';
const T: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', jpg: 'image/jpeg', json: 'application/json; charset=utf-8', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
export function file(req: Request, u: URL): Response {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  let p = u.pathname === '/' ? '/index.html' : u.pathname; if (!Object.hasOwn(F, p)) { if (/\.[a-z0-9]+$/i.test(p)) return new Response('Нет такого файла', { status: 404 }); p = '/index.html'; }
  const [b, h] = F[p], x = p.slice(p.lastIndexOf('.') + 1), tag = `W/"${h}"`, html = x === 'html';
  const hd: Record<string, string> = { 'content-type': T[x] ?? 'application/octet-stream', etag: tag, 'x-content-type-options': 'nosniff', 'cache-control': html ? 'no-cache' : u.searchParams.has('v') || x === 'woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=86400, stale-while-revalidate=604800' };
  if (html) hd['referrer-policy'] = 'no-referrer'; if (req.headers.get('if-none-match')?.includes(h)) return new Response(null, { status: 304, headers: hd }); return new Response(req.method === 'HEAD' ? null : b, { headers: hd });
}
