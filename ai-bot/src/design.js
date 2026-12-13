// Фирменное оформление: баннер приветствия (рисуется в браузере один раз, дальше — по file_id).
import { Settings } from './db.js';
import { renderArt } from './sites.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const BANNER_VERSION = 'v1';

const BANNER = {
  ru: {
    badge: 'Онлайн 24/7 · нейросети нового поколения',
    sub: 'Ваш персональный ИИ-помощник прямо в Telegram',
    cards: [['💬', 'Чат', 'Ответы с поиском в интернете'], ['🎨', 'Картинки', 'Фото, арт, логотипы'], ['💻', 'Сайты', 'Готовый сайт + превью'], ['📄', 'Документы', 'PPTX · Excel · Word · PDF']],
  },
  uk: {
    badge: 'Онлайн 24/7 · нейромережі нового покоління',
    sub: 'Ваш персональний ШІ-помічник просто в Telegram',
    cards: [['💬', 'Чат', 'Відповіді з пошуком в інтернеті'], ['🎨', 'Картинки', 'Фото, арт, логотипи'], ['💻', 'Сайти', 'Готовий сайт + превʼю'], ['📄', 'Документи', 'PPTX · Excel · Word · PDF']],
  },
  en: {
    badge: 'Online 24/7 · next-gen neural networks',
    sub: 'Your personal AI assistant right in Telegram',
    cards: [['💬', 'Chat', 'Answers with web search'], ['🎨', 'Images', 'Photos, art, logos'], ['💻', 'Websites', 'Ready site + live preview'], ['📄', 'Documents', 'PPTX · Excel · Word · PDF']],
  },
};

export function bannerHtml(botName, lang = 'ru') {
  const b = BANNER[lang] ?? BANNER.uk;
  const cards = b.cards;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@600;800&family=Manrope:wght@500;700&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1280px;height:640px;overflow:hidden;font-family:Manrope,sans-serif;color:#fff;
 background:radial-gradient(900px 500px at 85% 0%,#7c3aed55,transparent 60%),radial-gradient(700px 500px at 0% 100%,#0ea5e955,transparent 60%),#0b0b1a}
.grid{position:absolute;inset:0;background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px);background-size:40px 40px;
 mask-image:radial-gradient(ellipse at 60% 40%,#000 30%,transparent 75%)}
.wrap{position:relative;padding:64px 72px}
.badge{display:inline-flex;align-items:center;gap:10px;padding:8px 16px;border:1px solid #ffffff26;border-radius:999px;background:#ffffff0d;font-size:18px;color:#c4b5fd}
.dot{width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 12px #22c55e}
h1{font-family:Unbounded,sans-serif;font-weight:800;font-size:92px;letter-spacing:-2px;margin:26px 0 8px;
 background:linear-gradient(90deg,#fff 0%,#c4b5fd 45%,#67e8f9 100%);-webkit-background-clip:text;color:transparent}
.sub{font-size:28px;color:#cbd5e1;max-width:820px}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:52px}
.card{padding:22px 22px 24px;border-radius:22px;background:linear-gradient(180deg,#ffffff14,#ffffff06);border:1px solid #ffffff1f}
.ic{font-size:40px}
.t{font-family:Unbounded,sans-serif;font-weight:600;font-size:24px;margin:12px 0 6px}
.d{font-size:17px;color:#a5b4cc}
.orb{position:absolute;right:-60px;top:-40px;width:420px;height:420px;border-radius:50%;
 background:conic-gradient(from 200deg,#7c3aed,#06b6d4,#a855f7,#7c3aed);filter:blur(70px);opacity:.45}
</style></head><body><div class="orb"></div><div class="grid"></div>
<div class="wrap">
 <div class="badge"><span class="dot"></span>${b.badge}</div>
 <h1>${esc(botName)}</h1>
 <div class="sub">${b.sub}</div>
 <div class="cards">${cards.map(([i, t, d]) => `<div class="card"><div class="ic">${i}</div><div class="t">${t}</div><div class="d">${d}</div></div>`).join('')}</div>
</div></body></html>`;
}

/**
 * Отправить фото-баннер с подписью. Первый раз рендерит и кеширует file_id в настройках.
 * Возвращает false, если баннер недоступен (тогда шлём обычный текст).
 */
export async function sendBanner(env, cfg, tg, chatId, caption, extra = {}, lang = 'ru') {
  const l = BANNER[lang] ? lang : 'uk';
  const key = l === 'ru' ? `banner_${BANNER_VERSION}` : `banner_${BANNER_VERSION}_${l}`;
  const opts = { caption, parse_mode: 'HTML', ...extra };
  const cached = await Settings.get(env, key).catch(() => null);
  if (cached) {
    const ok = await tg.call('sendPhoto', { chat_id: chatId, photo: cached, ...opts }).then(() => true, () => false);
    if (ok) return true;
    await Settings.del(env, key).catch(() => {});
  }
  const img = await renderArt(env, { html: bannerHtml(cfg.botName, l), width: 1280, height: 640 });
  if (!img) return false;
  const sent = await tg.photo(chatId, img, 'nexus.jpg', opts).catch((e) => (console.error('banner send', e), null));
  if (!sent) return false;
  const id = sent.photo?.at(-1)?.file_id;
  if (id) await Settings.set(env, key, id).catch(() => {});
  return true;
}
