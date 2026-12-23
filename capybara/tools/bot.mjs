// Ответ бота на /start. Возвращаем его прямо в ответе на вебхук, поэтому токен бота серверу не нужен.
// Проверяем только секрет WEBHOOK_SECRET, который Telegram присылает в заголовке.
export async function bot(req, env) {
  if (!env.WEBHOOK_SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 });
  const m = (await req.json().catch(() => null))?.message, home = new URL('/', req.url).href;
  if (m?.chat?.type !== 'private' || !/^\/start(\s|$)/.test(m.text || '')) return new Response('ok');
  return Response.json({
    method: 'sendPhoto', chat_id: m.chat.id, photo: home + 'assets/start.jpg?1',
    caption: '🥷 Капибара-ниндзя готова к делу.\n\nКрадись мимо охраны, прячься и отвлекай монеткой. Заметили? Дерись или исчезни.\n\nВпереди 50 уровней, начни с тихого причала.',
    reply_markup: { inline_keyboard: [[{ text: '🗡 Играть', web_app: { url: home } }]] },
  });
}
