import { tr } from './i18n.js';
// Превью-хостинг готовых сайтов (/s/<id>/...), скриншоты через Browser Rendering и подсказки по размещению.
import puppeteer from '@cloudflare/puppeteer';
import { Sites } from './db.js';

const MIME = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
  txt: 'text/plain; charset=utf-8',
  md: 'text/plain; charset=utf-8',
  xml: 'application/xml',
  webmanifest: 'application/manifest+json',
};

/** Это статический сайт, который можно показать в браузере? */
export const isStaticSite = (project) => (project.files ?? []).some((f) => /(^|\/)index\.html?$/i.test(f.path));

/** Корневая папка сайта (где лежит index.html ближе всего к корню). */
function siteRoot(files) {
  const idx = files.map((f) => f.path.replace(/^\/+/, '')).filter((p) => /(^|\/)index\.html?$/i.test(p));
  idx.sort((a, b) => a.split('/').length - b.split('/').length);
  return idx[0] ? idx[0].replace(/index\.html?$/i, '') : '';
}

export async function publishPreview(env, cfg, userId, project) {
  if (!cfg.publicUrl || !isStaticSite(project)) return null;
  const root = siteRoot(project.files);
  const files = project.files
    .map((f) => ({ path: f.path.replace(/^\/+/, ''), content: f.content }))
    .filter((f) => f.path.startsWith(root))
    .map((f) => ({ path: f.path.slice(root.length), content: f.content }));
  const id = await Sites.save(env, userId, project.project_name, files);
  return `${cfg.publicUrl}/s/${id}/`;
}

/** GET /s/<id>/<path> */
export async function serveSite(env, cfg, pathname) {
  const m = pathname.match(/^\/s\/([a-z0-9]{6,16})(\/.*)?$/);
  if (!m) return null;
  if (!m[2]) return Response.redirect(new URL(`/s/${m[1]}/`, cfg.publicUrl || 'https://x').toString(), 301);
  const site = await Sites.get(env, m[1]);
  if (!site || (!site.permanent && Date.now() - site.created_at > cfg.siteDays * 86400000)) {
    return new Response('Превью сайта не найдено или срок его хранения истёк.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  let path;
  try {
    path = decodeURIComponent(m[2].slice(1));
  } catch {
    return new Response('bad path', { status: 400 });
  }
  if (!path || path.endsWith('/')) path += 'index.html';
  const files = JSON.parse(site.files);
  const f = files.find((x) => x.path === path) ?? files.find((x) => x.path === path + '/index.html') ?? files.find((x) => x.path === path + '.html');
  if (!f) return new Response('404', { status: 404 });
  const ext = f.path.split('.').pop().toLowerCase();
  return new Response(f.content, {
    headers: {
      'content-type': MIME[ext] ?? 'text/plain; charset=utf-8',
      'x-robots-tag': 'noindex',
      'cache-control': 'public, max-age=300',
      'x-content-type-options': 'nosniff',
      // Превью — витрина: формы никуда не отправляются, сторонние запросы запрещены (защита от фишинга)
      'content-security-policy': "form-action 'none'; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      'referrer-policy': 'no-referrer',
    },
  });
}

/**
 * Скриншоты сайта: ПК (1280×800) и телефон (390×844). → [{ name, bytes }] или [] при ошибке.
 * На бесплатном тарифе Cloudflare — до 10 минут браузера в сутки, поэтому ошибки не критичны.
 */
export async function screenshots(env, url) {
  if (!env.BROWSER || !url) return [];
  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    const page = await browser.newPage();
    const shots = [];
    for (const [name, vp] of [
      ['desktop', { width: 1280, height: 800, deviceScaleFactor: 1 }],
      ['mobile', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
    ]) {
      await page.setViewport(vp);
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 20000 }).catch(() => null);
      await new Promise((r) => setTimeout(r, 800)); // анимации появления
      const bytes = await page.screenshot({ type: 'jpeg', quality: 80 });
      shots.push({ name, bytes: new Uint8Array(bytes) });
    }
    return shots;
  } catch (e) {
    console.error('screenshot error', e);
    return [];
  } finally {
    await browser?.close().catch(() => {});
  }
}

/** Инструкция по размещению (сообщение в чате), на языке пользователя. */
export const hostingGuideHtml = (lang, previewUrl, days, support = '', forever = false) => tr(lang)('host_html', previewUrl, days, support, forever);

/** Та же инструкция markdown-файлом в ZIP. */
export const hostingGuideMd = (lang, previewUrl, days, support = '') =>
  hostingGuideHtml(lang, previewUrl, days, support)
    .replace(/<b>(.*?)<\/b>/g, '**$1**')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/^🌐 \*\*(.*?)\*\*/, '# $1') + '\n';

/** Отрендерить HTML-картинку в JPEG. → Uint8Array или null, если браузер недоступен. */
export async function renderArt(env, art) {
  if (!env.BROWSER) return null;
  const width = Math.min(Math.max(art.width | 0 || 1080, 320), 2048);
  const height = Math.min(Math.max(art.height | 0 || 1080, 320), 2048);
  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1.5 });
    await page.setContent(art.html, { waitUntil: 'networkidle0', timeout: 15000 }).catch(() => null);
    await page.evaluate(() => document.fonts?.ready).catch(() => null);
    await new Promise((r) => setTimeout(r, 300));
    const bytes = await page.screenshot({ type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width, height } });
    return new Uint8Array(bytes);
  } catch (e) {
    console.error('render error', e);
    return null;
  } finally {
    await browser?.close().catch(() => {});
  }
}
