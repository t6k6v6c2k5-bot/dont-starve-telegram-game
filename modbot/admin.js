'use strict';
// Веб-админка бота: маленький HTTP-сервер без зависимостей.
// Вход по паролю (ADMIN_PASSWORD), сессия в HttpOnly-cookie.

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SESSION_DAYS = 7;
const MAX_FAILS = 5;          // столько неверных паролей...
const FAIL_WINDOW = 5 * 60e3; // ...за это время — и вход временно закрыт

function startAdmin(panel, password, port) {
  const html = fs.readFileSync(path.join(__dirname, 'admin.html'));
  const sessions = new Map(); // токен -> время истечения
  let fails = [];
  const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();
  const passwordDigest = digest(password);

  const send = (res, status, body, type, extra) => {
    res.writeHead(status, {
      'content-type': type,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      ...extra,
    });
    res.end(body);
  };
  const json = (res, status, data, extra) => send(res, status, JSON.stringify(data), 'application/json; charset=utf-8', extra);

  const readJson = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > 200e3) reject(Object.assign(new Error('Слишком большой запрос'), { status: 413 })), req.destroy();
        else chunks.push(c);
      });
      req.on('end', () => {
        try {
          const data = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
          if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
          resolve(data);
        } catch {
          reject(Object.assign(new Error('Неверный JSON'), { status: 400 }));
        }
      });
      req.on('error', reject);
    });

  const tokenOf = (req) => (/(?:^|;\s*)modbot_sid=([a-f0-9]{64})/.exec(req.headers.cookie || '') || [])[1];
  const authed = (req) => {
    const token = tokenOf(req);
    const until = token && sessions.get(token);
    if (!until) return false;
    if (until < Date.now()) return sessions.delete(token), false;
    return true;
  };
  const cookie = (req, value, maxAge) =>
    `modbot_sid=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}` + (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');

  const server = http.createServer(async (req, res) => {
    try {
      const route = `${req.method} ${new URL(req.url, 'http://localhost').pathname}`;
      if (route === 'GET /') return send(res, 200, html, 'text/html; charset=utf-8');
      if (route === 'GET /healthz') return json(res, 200, { ok: true });
      if (!route.includes(' /api/')) return json(res, 404, { error: 'Не найдено' });

      let body = {};
      if (req.method === 'POST') {
        // JSON-тип нельзя отправить обычной формой с чужого сайта — это защита от CSRF вместе с SameSite
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Нужен application/json' });
        body = await readJson(req);
      }

      if (route === 'POST /api/login') {
        const now = Date.now();
        fails = fails.filter((t) => now - t < FAIL_WINDOW);
        if (fails.length >= MAX_FAILS) return json(res, 429, { error: 'Слишком много попыток. Подождите 5 минут.' });
        if (!crypto.timingSafeEqual(digest(body.password), passwordDigest)) {
          fails.push(now);
          return json(res, 401, { error: 'Неверный пароль' });
        }
        for (const [t, until] of sessions) if (until < now) sessions.delete(t);
        const token = crypto.randomBytes(32).toString('hex');
        sessions.set(token, now + SESSION_DAYS * 86400e3);
        return json(res, 200, { ok: true }, { 'set-cookie': cookie(req, token, SESSION_DAYS * 86400) });
      }

      if (!authed(req)) return json(res, 401, { error: 'Нужен вход' });

      if (route === 'GET /api/state') return json(res, 200, panel.snapshot());
      if (route === 'POST /api/logout') {
        sessions.delete(tokenOf(req));
        return json(res, 200, { ok: true }, { 'set-cookie': cookie(req, '', 0) });
      }
      if (route === 'POST /api/settings') {
        const error = panel.setSettings(body);
        return error ? json(res, 400, { error }) : json(res, 200, panel.snapshot());
      }
      if (route === 'POST /api/settings/reset') {
        panel.resetSettings();
        return json(res, 200, panel.snapshot());
      }
      if (route === 'POST /api/chat') {
        const r = panel.setChat(body);
        return r.ok ? json(res, 200, panel.snapshot()) : json(res, 400, { error: r.error });
      }
      if (route === 'POST /api/action') {
        const r = await panel.action(body);
        return r.ok ? json(res, 200, { done: r.done, ...panel.snapshot() }) : json(res, 400, { error: r.error });
      }
      return json(res, 404, { error: 'Не найдено' });
    } catch (e) {
      if (!e.status) console.error('Админка:', e);
      if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : 'Внутренняя ошибка' });
    }
  });
  server.listen(port, () => console.log(`Админка слушает порт ${server.address().port}`));
  return server;
}

module.exports = { startAdmin };
