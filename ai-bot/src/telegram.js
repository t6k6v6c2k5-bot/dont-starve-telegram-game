// Минимальный клиент Telegram Bot API на fetch.
export function makeTg(token, root = 'https://api.telegram.org') {
  const base = `${root}/bot${token}`;
  async function call(method, params = {}) {
    const res = await fetch(`${base}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(`Telegram ${method}: ${data.description}`);
    return data.result;
  }
  async function sendFile(method, field, chatId, bytes, filename, extra = {}) {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    for (const [k, v] of Object.entries(extra)) form.append(k, typeof v === 'string' ? v : JSON.stringify(v));
    form.append(field, new Blob([bytes]), filename);
    const res = await fetch(`${base}/${method}`, { method: 'POST', body: form });
    const data = await res.json();
    if (!data.ok) throw new Error(`Telegram ${method}: ${data.description}`);
    return data.result;
  }
  return {
    call,
    send: (chatId, text, extra = {}) => call('sendMessage', { chat_id: chatId, text, ...extra }),
    html: (chatId, text, extra = {}) =>
      call('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra }),
    edit: (chatId, messageId, text, extra = {}) =>
      call('editMessageText', { chat_id: chatId, message_id: messageId, text, ...extra }).catch(() => null),
    del: (chatId, messageId) => call('deleteMessage', { chat_id: chatId, message_id: messageId }).catch(() => null),
    action: (chatId, action) => call('sendChatAction', { chat_id: chatId, action }).catch(() => null),
    answer: (id, text) => call('answerCallbackQuery', { callback_query_id: id, text }).catch(() => null),
    photo: (chatId, bytes, filename, extra) => sendFile('sendPhoto', 'photo', chatId, bytes, filename, extra),
    document: (chatId, bytes, filename, extra) => sendFile('sendDocument', 'document', chatId, bytes, filename, extra),
    /** Альбом фото: photos = [{ bytes, name }] */
    async album(chatId, photos, caption = '', extra = {}) {
      const form = new FormData();
      form.append('chat_id', String(chatId));
      form.append(
        'media',
        JSON.stringify(photos.map((p, i) => ({ type: 'photo', media: `attach://p${i}`, ...(i === 0 && caption ? { caption, parse_mode: 'HTML' } : {}) }))),
      );
      for (const [k, v] of Object.entries(extra)) form.append(k, typeof v === 'string' ? v : JSON.stringify(v));
      photos.forEach((p, i) => form.append(`p${i}`, new Blob([p.bytes], { type: 'image/jpeg' }), `${p.name}.jpg`));
      const res = await fetch(`${base}/sendMediaGroup`, { method: 'POST', body: form });
      const data = await res.json();
      if (!data.ok) throw new Error(`Telegram sendMediaGroup: ${data.description}`);
      return data.result;
    },
    async download(fileId) {
      const f = await call('getFile', { file_id: fileId });
      const res = await fetch(`${root}/file/bot${token}/${f.file_path}`);
      return new Uint8Array(await res.arrayBuffer());
    },
  };
}

export const BTN = {
  chat: '💬 Чат',
  image: '🎨 Картинка',
  project: '💻 Сайт / Код',
  doc: '📄 Документ',
  cabinet: '👤 Кабинет',
  help: '❓ Помощь',
};

export const mainMenu = {
  keyboard: [
    [{ text: BTN.chat }, { text: BTN.image }],
    [{ text: BTN.project }, { text: BTN.doc }],
    [{ text: BTN.cabinet }],
  ],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'Напишите, что нужно сделать…',
};

export const inline = (rows) => ({ inline_keyboard: rows.map((r) => r.map(([text, data]) => ({ text, callback_data: data }))) });
