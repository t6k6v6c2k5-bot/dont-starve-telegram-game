'use strict';
process.env.NOTICE_SECONDS = '0';
process.env.DATA_DIR = require('os').tmpdir();
const test = require('node:test');
const assert = require('node:assert');
const bot = require('./bot.js');


const CHAT = { id: -100, type: 'supergroup', title: 'Тест' };
let calls;
let nextId = 1;

globalThis.__nativeFetch = global.fetch;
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
  assert.ok(bot.spamScore('Зaрaбoтoк oт 100$ в дeнь') >= 4);
  assert.equal(bot.spamScore('Привет, как дела? Go play'), 0);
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

test('по умолчанию бот в чате на команды не реагирует', async () => {
  const target = msg(5, 'что-то плохое');
  for (const c of ['/ban', '/help', '/start', '/mute 10']) assert.deepEqual(await send(msg(1, c, { reply_to_message: target })), []);
  assert.deepEqual(await send(msg(6, '/help')), []);
});

test('тихий режим: удаляет и наказывает, но в чат не пишет', async () => {
  bot.cfg.notices = false;
  const t = 'гляньте https://example.com/x';
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage']);
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'restrictChatMember']);
  assert.deepEqual(await send(msg(5, t, url(t))), ['deleteMessage', 'banChatMember']);
});

test('/ban от админа работает, от обычного участника — нет', async () => {
  bot.cfg.chatCommands = true;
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

const samples = require('./samples.js');

test('настоящая реклама из группы: новичку бан, старожилу — удаление', async () => {
  for (const [name, m] of samples.spam) {
    bot._reset();
    assert.deepEqual(await send({ ...msg(5), ...m }), ['deleteMessage', 'banChatMember', 'sendMessage'], name);
    bot._reset();
    for (let i = 0; i < 5; i++) await send(msg(5, 'сообщение номер ' + i));
    assert.deepEqual(await send({ ...msg(5), ...m }), ['deleteMessage', 'sendMessage'], name + ' (старожил)');
  }
});

test('обычные сообщения автомобильного чата не трогаем даже у новичков', async () => {
  for (const t of samples.normal) {
    bot._reset();
    assert.deepEqual(await send(msg(5, t)), [], t);
  }
});

// ---------- админка ----------
test('админка: вход, настройки, действия', async () => {
  const realFetch = global.fetch;
  const tg = realFetch;
  const { startAdmin } = require('./admin.js');
  const server = startAdmin(bot.panel, 'correct horse', 0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const net = globalThis.__nativeFetch;
  global.fetch = (url, opts) => (String(url).startsWith('https://api.telegram.org') ? tg(url, opts) : net(url, opts));
  let cookie = '';
  const req = async (path, body, headers = {}) => {
    const res = await net(base + path, body === undefined ? { headers: { cookie } } : { method: 'POST', headers: { 'content-type': 'application/json', cookie, ...headers }, body: JSON.stringify(body) });
    return { status: res.status, json: await res.json(), res };
  };
  try {
    // спамер, чтобы было что показывать
    const t = 'гляньте https://example.com/x';
    await send(msg(5, t, url(t)));

    assert.equal((await req('/api/state')).status, 401);
    assert.equal((await req('/api/login', { password: 'nope' })).status, 401);
    assert.equal((await req('/api/login', {})).status, 401);
    const login = await req('/api/login', { password: 'correct horse' });
    assert.equal(login.status, 200);
    cookie = login.res.headers.get('set-cookie').split(';')[0];
    assert.match(login.res.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);

    let st = (await req('/api/state')).json;
    assert.equal(st.chats[0].title, 'Тест');
    assert.equal(st.users[0].strikes, 1);
    assert.equal(st.log[0].action, 'warn');
    assert.ok(!JSON.stringify(st).includes('correct horse'));

    // не-JSON POST (защита от CSRF) и мусор в настройках
    assert.equal((await req('/api/settings', {}, { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await req('/api/settings', { floodMax: 0 })).status, 400);
    assert.equal((await req('/api/settings', { stopWords: 'x' })).status, 400);
    assert.equal((await req('/api/settings', { token: 'x', adminPassword: 'y' })).status, 200);
    assert.notEqual(bot.cfg.adminPassword, 'y');

    st = (await req('/api/settings', { checkLinks: false, floodMax: 3, allowedDomains: ['https://www.YouTube.com/x'], stopWords: ['Продам Гараж'] })).json;
    assert.deepEqual(st.settings.allowedDomains, ['youtube.com']);
    assert.equal(bot.cfg.floodMax, 3);
    assert.deepEqual(await send(msg(7, t, url(t))), []); // ссылки теперь можно
    assert.deepEqual(await send(msg(8, 'ПРОДАМ ГАРАЖ недорого')), ['deleteMessage', 'banChatMember', 'sendMessage']);

    // пауза чата и общий выключатель
    await req('/api/chat', { chatId: '-100', paused: true });
    assert.deepEqual(await send(msg(9, 'продам гараж недорого')), []);
    await req('/api/chat', { chatId: '-100', paused: false });
    await req('/api/settings', { enabled: false });
    assert.deepEqual(await send(msg(9, 'продам гараж недорого')), []);
    await req('/api/settings', { enabled: true });

    // действия
    calls = [];
    const un = await req('/api/action', { chatId: '-100', userId: '8', action: 'unban' });
    assert.equal(un.status, 200);
    assert.equal(calls[0].method, 'unbanChatMember');
    assert.equal(un.json.log[0].by, 'panel');
    assert.ok(!un.json.users.some((u) => u.userId === '8'));
    assert.equal((await req('/api/action', { chatId: '-999', userId: '8', action: 'ban' })).status, 400);
    assert.equal((await req('/api/action', { chatId: '-100', userId: '8; drop', action: 'ban' })).status, 400);
    assert.equal((await req('/api/action', { chatId: '-100', userId: '8', action: 'nuke' })).status, 400);

    st = (await req('/api/settings/reset', {})).json;
    assert.equal(st.settings.floodMax, 6);

    assert.equal((await req('/api/logout', {})).status, 200);
    assert.ok(!JSON.stringify(bot.exportState()).includes(cookie.split('=')[1])); // в состоянии только хеши токенов
    assert.equal((await req('/api/state')).status, 401);

    // перебор пароля блокируется
    for (let i = 0; i < 4; i++) await req('/api/login', { password: 'x' + i });
    assert.equal((await req('/api/login', { password: 'correct horse' })).status, 429);
  } finally {
    global.fetch = realFetch;
    server.close();
  }
});
