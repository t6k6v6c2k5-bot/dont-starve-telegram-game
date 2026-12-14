// Запуск бота на Cloudflare Workers: Telegram сам присылает сообщения на вебхук,
// состояние лежит в хранилище Durable Object. Версия для обычного сервера — bot.js.
//
// Весь бот живёт в одном объекте ModBot: так счётчики флуда и нарушений видят все сообщения по порядку.

import { DurableObject } from 'cloudflare:workers';
import { createHash } from 'node:crypto';
import core from './core.js';
import panelApi from './panel-api.js';
import html from './admin.html';

const SECTIONS = ['settings', 'chats', 'stats', 'sessions', 'log'];

export class ModBot extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.saved = new Map();          // что уже лежит в хранилище: ключ -> JSON-строка
    this.pending = [];               // уведомления бота, которые надо удалить позже: { chatId, messageId, at }
    this.queue = Promise.resolve();  // сообщения обрабатываются строго по одному
    this.webhook = '';
    ctx.blockConcurrencyWhile(() => this.load());
  }

  async load() {
    core.configure(this.env);
    const rows = await this.ctx.storage.list();
    const state = { users: {} };
    for (const [key, value] of rows) {
      this.saved.set(key, value);
      if (key.startsWith('u:')) state.users[key.slice(2)] = JSON.parse(value);
      else if (SECTIONS.includes(key)) state[key] = JSON.parse(value);
    }
    core.importState(state);
    this.pending = JSON.parse(rows.get('pending') || '[]');
    this.webhook = rows.get('webhook') || '';
    if (rows.has('me')) core.setMe(JSON.parse(rows.get('me')));

    core.hooks.save = () => this.ctx.waitUntil(this.persist());
    // процесс между запросами может быть выгружен, поэтому отложенное удаление — через будильник, а не setTimeout
    core.hooks.scheduleDelete = (chatId, messageId, ms) => this.pending.push({ chatId, messageId, at: Date.now() + ms });

    this.secret = createHash('sha256').update('webhook:' + core.cfg.token).digest('hex').slice(0, 48);
    this.panel = panelApi.createPanelApi(core.panel, core.cfg.adminPassword, html);
  }

  /** Пишет в хранилище только то, что изменилось: каждый участник — отдельная запись. */
  async persist() {
    const state = core.exportState();
    const next = new Map();
    for (const key of SECTIONS) next.set(key, JSON.stringify(state[key]));
    for (const [key, user] of Object.entries(state.users)) next.set('u:' + key, JSON.stringify(user));
    next.set('pending', JSON.stringify(this.pending));
    core.markClean();

    const changed = [...next].filter(([key, value]) => this.saved.get(key) !== value);
    for (let i = 0; i < changed.length; i += 100) {
      const chunk = changed.slice(i, i + 100);
      await this.ctx.storage.put(Object.fromEntries(chunk));
      for (const [key, value] of chunk) this.saved.set(key, value);
    }

    if (this.pending.length) {
      const first = Math.min(...this.pending.map((p) => p.at));
      const current = await this.ctx.storage.getAlarm();
      if (current === null || current > first) await this.ctx.storage.setAlarm(first);
    }
  }

  /** Будильник: удаляет уведомления бота, чьё время вышло. */
  async alarm() {
    const now = Date.now();
    const due = this.pending.filter((p) => p.at <= now);
    this.pending = this.pending.filter((p) => p.at > now);
    for (const p of due) await core.tryApi('deleteMessage', { chat_id: p.chatId, message_id: p.messageId });
    await this.persist();
  }

  async ensureMe() {
    if (core.getMe().id) return;
    const me = await core.api('getMe');
    core.setMe(me);
    await this.ctx.storage.put('me', JSON.stringify(me));
  }

  /** Сообщает Telegram адрес вебхука. Делается один раз — при первом открытии админки по этому адресу. */
  async ensureWebhook(origin) {
    if (this.webhook === origin || !core.cfg.token) return;
    try {
      await core.api('setWebhook', { url: origin + '/tg', secret_token: this.secret, allowed_updates: ['message', 'edited_message'] });
      this.webhook = origin;
      await this.ctx.storage.put('webhook', origin);
      console.log('Вебхук установлен:', origin + '/tg');
    } catch (e) {
      console.error('Не удалось установить вебхук:', e.message);
    }
  }

  async handleUpdate(update) {
    try {
      await this.ensureMe();
      if (update.message) await core.handleMessage(update.message, false);
      else if (update.edited_message) await core.handleMessage(update.edited_message, true);
    } catch (e) {
      console.error('Ошибка обработки сообщения:', e);
    }
    await this.persist();
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/tg') {
      // секрет знает только Telegram — чужие запросы на вебхук отбрасываем
      if (request.headers.get('x-telegram-bot-api-secret-token') !== this.secret) return new Response('forbidden', { status: 403 });
      const update = await request.json().catch(() => null);
      if (update) {
        this.queue = this.queue.then(() => this.handleUpdate(update));
        await this.queue;
      }
      return new Response('ok'); // всегда 200, иначе Telegram будет присылать то же сообщение снова
    }

    if (request.method === 'GET' && url.pathname === '/') await this.ensureWebhook(url.origin);
    await this.ensureMe().catch((e) => console.error('getMe:', e.message));
    const r = await this.panel.handle({
      method: request.method,
      path: url.pathname,
      headers: Object.fromEntries(request.headers),
      body: request.method === 'POST' ? await request.text() : '',
      secure: url.protocol === 'https:',
    });
    if (core.isDirty()) await this.persist();
    return new Response(r.body, { status: r.status, headers: r.headers });
  }
}

export default {
  fetch(request, env) {
    // один объект на весь бот; подсказка размещает его в Европе, ближе к серверам Telegram
    const bot = env.BOT.get(env.BOT.idFromName('main'), { locationHint: 'weur' });
    return bot.fetch(request);
  },
};
