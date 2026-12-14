'use strict';
// Веб-админка для запуска на Node.js: маленький HTTP-сервер без зависимостей поверх panel-api.js.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { createPanelApi, MAX_BODY } = require('./panel-api.js');

function startAdmin(panel, password, port) {
  const api = createPanelApi(panel, password, fs.readFileSync(path.join(__dirname, 'admin.html'), 'utf8'));

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY * 4) req.destroy(); // с запасом на многобайтовые символы; точный лимит проверит panel-api
        else chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });

  const server = http.createServer(async (req, res) => {
    try {
      const r = await api.handle({
        method: req.method,
        path: new URL(req.url, 'http://localhost').pathname,
        headers: req.headers,
        body: req.method === 'POST' ? await readBody(req) : '',
        secure: req.headers['x-forwarded-proto'] === 'https',
      });
      res.writeHead(r.status, r.headers);
      res.end(r.body);
    } catch (e) {
      console.error('Админка:', e);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  server.listen(port, () => console.log(`Админка слушает порт ${server.address().port}`));
  return server;
}

module.exports = { startAdmin };
