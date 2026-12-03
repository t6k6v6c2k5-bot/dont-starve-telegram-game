'use strict';
const test = require('node:test');
const assert = require('node:assert');
const bot = require('./bot.js');

bot.cfg.noticeSeconds = 0;
const CHAT = { id: -100, type: 'supergroup', title: 'Тест' };
let calls;
let nextId = 1;

global.fetch = async (url, opts) => {
  const method = url.split('/').pop();
  const params = JSON.parse(opts.body);
  calls.push({ method, ...params });
  const result = method === 'getChatAdministrators' ? [{ user: { id: 1 } }] : method === 'sendMessage' ? { message_id: 9000 + nextId++ } : true;
  return { json: async () => ({ ok: true, result }) };
};

const msg = (userId, text, extra = {}) => ({ message_id: nextId++, chat: CHAT, from: { id: userId, first_name: 'U' + userId }, text, ...extra });
const send = async (m, edit = false) => { calls = []; await bot.handleMessage(m, edit); return calls.map((c) => c.method).filter((m) => m !== 'getChatAdministrators'); };
const url = (text) => ({ entities: [{ type: 'url', offset: text.indexOf('http'), length: text.length - text.indexOf('http') }] });

test.beforeEach(() => bot._reset());

test('обычные сообщения не трогаем', async () => {
  for (const t of ['Привет всем!', 'Кто сегодня играет?', 'го в 8 вечера', 'Я вчера нашёл базу у болота']) assert.deepEqual(await send(msg(5, t)), []);
});

test('реклама со ссылкой от новичка — сразу бан', async () => {
  const t = 'Заработок от 100$ в день, пиши в лс https://t.me/scam';
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'banChatMember', 'sendMessage']);
});

test('подмена букв латиницей не спасает', () => {
  assert.ok(bot.spamHits('Зaрaбoтoк oт 100$ в дeнь') >= 2);
  assert.equal(bot.spamHits('Привет, как дела? Go play'), 0);
});

test('ссылка от новичка: предупреждение → мут → бан', async () => {
  const t = 'гляньте https://example.com/x';
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'sendMessage']);
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'restrictChatMember', 'sendMessage']);
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'banChatMember', 'sendMessage']);
});

test('старожилу ссылки можно', async () => {
  for (let i = 0; i < 5; i++) await send(msg(5, 'сообщение номер ' + i));
  const t = 'гляньте https://example.com/x';
  assert.deepEqual(await send(msg(5, t, url(t))), []);
});

test('админа не трогаем', async () => {
  const t = 'Заработок от 100$ в день, пиши в лс https://t.me/scam';
  assert.deepEqual(await send(msg(1, t, url(t))), []);
});

test('флуд и повторы', async () => {
  let r;
  for (let i = 0; i < 7; i++) r = await send(msg(5, 'a' + i));
  assert.deepEqual(r, ['deleteMessage', 'sendMessage']);
  bot._reset();
  for (let i = 0; i < 3; i++) r = await send(msg(6, 'одно и то же длинное сообщение'));
  assert.deepEqual(r, ['deleteMessage', 'sendMessage']);
});

test('альбом из 10 фото — не флуд', async () => {
  for (let i = 0; i < 10; i++) assert.deepEqual(await send(msg(5, undefined, { media_group_id: 'g1', photo: [] })), []);
});

test('ссылку дописали правкой сообщения', async () => {
  const t = 'смотрите https://t.me/scam';
  assert.deepEqual(await send(msg(5, t, url(t)), true), ['deleteMessage', 'sendMessage']);
});

test('/ban от админа работает, от обычного участника — нет', async () => {
  const target = msg(5, 'что-то плохое');
  assert.deepEqual(await send(msg(1, '/ban', { reply_to_message: target })), ['deleteMessage', 'deleteMessage', 'banChatMember', 'sendMessage']);
  assert.deepEqual(await send(msg(6, '/ban', { reply_to_message: target })), []);
  assert.deepEqual(await send(msg(1, '/ban', { reply_to_message: msg(1, 'я админ') })), ['deleteMessage', 'sendMessage']);
});

test('сообщение о входе удаляется, вошедший — новичок', async () => {
  for (let i = 0; i < 5; i++) await send(msg(5, 'сообщение номер ' + i));
  assert.deepEqual(await send({ message_id: 1, chat: CHAT, from: { id: 5 }, new_chat_members: [{ id: 5 }] }), ['deleteMessage']);
  const t = 'https://example.com';
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'sendMessage']);
});
