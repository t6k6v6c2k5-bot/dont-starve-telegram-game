'use strict';
// API веб-админки без привязки к платформе: принимает описание запроса, возвращает описание ответа.
// Его оборачивают admin.js (сервер Node.js) и worker.mjs (Cloudflare Workers).
// Вход по паролю (ADMIN_PASSWORD), сессия в HttpOnly-cookie.

const crypto = require('node:crypto');

const SESSION_DAYS = 7;
const MAX_FAILS = 5;          // столько неверных паролей...
const FAIL_WINDOW = 5 * 60e3; // ...за это время — и вход временно закрыт
const MAX_BODY = 200e3;

const SECURITY_HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

function createPanelApi(panel, password, html) {
  let fails = [];
  const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();
  const passwordDigest = digest(password);
  const enabled = String(password).length >= 8;

  const send = (status, body, type, extra) => ({ status, body, headers: { 'content-type': type, ...SECURITY_HEADERS, ...extra } });
  const json = (status, data, extra) => send(status, JSON.stringify(data), 'application/json; charset=utf-8', extra);

  const tokenOf = (headers) => (/(?:^|;\s*)modbot_sid=([a-f0-9]{64})/.exec(headers.cookie || '') || [])[1];
  // в состоянии лежит не сам токен, а его хеш: утечка файла состояния не даёт войти в админку
  const keyOf = (token) => digest(token).toString('hex');
  const authed = (headers) => {
    const token = tokenOf(headers);
    if (!token) return false;
    const sessions = panel.sessions();
    const until = sessions[keyOf(token)];
    if (!until) return false;
    if (until < Date.now()) {
      delete sessions[keyOf(token)];
      panel.touch();
      return false;
    }
    return true;
  };

  /**
   * @param {{method: string, path: string, headers: Record<string, string>, body?: string, secure?: boolean}} req  заголовки — в нижнем регистре
   * @returns {Promise<{status: number, headers: Record<string, string>, body: string}>}
   */
  async function handle(req) {
    const cookie = (value, maxAge) => `modbot_sid=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}` + (req.secure ? '; Secure' : '');
    try {
      const route = `${req.method} ${req.path}`;
      if (route === 'GET /healthz') return json(200, { ok: true });
      if (!enabled) return send(503, 'Админка выключена: задайте ADMIN_PASSWORD не короче 8 символов.', 'text/plain; charset=utf-8');
      if (route === 'GET /') return send(200, html, 'text/html; charset=utf-8');
      if (!req.path.startsWith('/api/')) return json(404, { error: 'Не найдено' });

      let body = {};
      if (req.method === 'POST') {
        // JSON-тип нельзя отправить обычной формой с чужого сайта — это защита от CSRF вместе с SameSite
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return json(415, { error: 'Нужен application/json' });
        if ((req.body || '').length > MAX_BODY) return json(413, { error: 'Слишком большой запрос' });
        try {
          body = JSON.parse(req.body || '{}');
          if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
        } catch {
          return json(400, { error: 'Неверный JSON' });
        }
      }

      if (route === 'POST /api/login') {
        const now = Date.now();
        fails = fails.filter((t) => now - t < FAIL_WINDOW);
        if (fails.length >= MAX_FAILS) return json(429, { error: 'Слишком много попыток. Подождите 5 минут.' });
        if (!crypto.timingSafeEqual(digest(body.password), passwordDigest)) {
          fails.push(now);
          return json(401, { error: 'Неверный пароль' });
        }
        const sessions = panel.sessions();
        for (const [key, until] of Object.entries(sessions)) if (until < now) delete sessions[key];
        const token = crypto.randomBytes(32).toString('hex');
        sessions[keyOf(token)] = now + SESSION_DAYS * 86400e3;
        panel.touch();
        return json(200, { ok: true }, { 'set-cookie': cookie(token, SESSION_DAYS * 86400) });
      }

      if (!authed(req.headers)) return json(401, { error: 'Нужен вход' });

      if (route === 'GET /api/state') return json(200, panel.snapshot());
      if (route === 'POST /api/logout') {
        delete panel.sessions()[keyOf(tokenOf(req.headers))];
        panel.touch();
        return json(200, { ok: true }, { 'set-cookie': cookie('', 0) });
      }
      if (route === 'POST /api/settings') {
        const error = panel.setSettings(body);
        return error ? json(400, { error }) : json(200, panel.snapshot());
      }
      if (route === 'POST /api/settings/reset') {
        panel.resetSettings();
        return json(200, panel.snapshot());
      }
      if (route === 'POST /api/chat') {
        const r = panel.setChat(body);
        return r.ok ? json(200, panel.snapshot()) : json(400, { error: r.error });
      }
      if (route === 'POST /api/action') {
        const r = await panel.action(body);
        return r.ok ? json(200, { done: r.done, ...panel.snapshot() }) : json(400, { error: r.error });
      }
      return json(404, { error: 'Не найдено' });
    } catch (e) {
      console.error('Админка:', e);
      return json(500, { error: 'Внутренняя ошибка' });
    }
  }

  return { handle };
}

module.exports = { createPanelApi, MAX_BODY };
