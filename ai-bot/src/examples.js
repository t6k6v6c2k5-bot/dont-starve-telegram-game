// Готовые примеры: каждый выполняется один раз по-настоящему, результат запоминается
// (file_id картинок/файлов, тексты, ссылка-превью) и дальше показывается мгновенно и бесплатно.
import { Settings } from './db.js';

export const EXAMPLES = [
  ['🐱 Кот-самурай в стиле аниме', 'image', 'кот-самурай в стиле аниме на фоне цветущей сакуры, закат'],
  ['🎂 Открытка «З Днем народження!»', 'image', 'Яркая праздничная открытка с надписью «З Днем народження!»: воздушные шары, конфетти, торт со свечами'],
  ['☕ Сайт кофейни в Киеве', 'project', 'Лендинг для кофейни «Зерно» в Киеве: главный экран, меню с ценами в гривнах, отзывы, адрес на Подоле с Google Maps, телефон +380 44 123 45 67, Instagram и Viber. Тёплый уютный дизайн, сайт на украинском.'],
  ['🎮 Игра «Змейка»', 'project', 'Игра «Змейка» в браузере: красивый неоновый дизайн, счёт, рекорд в localStorage, управление стрелками и свайпами на телефоне.'],
  ['📊 Презентация для инвесторов', 'doc', 'Сделай презентацию PowerPoint для инвесторов о стартапе — сервисе доставки здоровой еды в Киеве: проблема, решение, рынок Украины, бизнес-модель, команда, финансы в гривнах, запрос инвестиций.'],
  ['📈 Бюджет на месяц в Excel', 'doc', 'Сделай таблицу Excel для личного бюджета на месяц в гривнах: доходы, категории расходов (жильё, продукты, транспорт, связь, развлечения), формулы итогов и остатка, диаграмма расходов по категориям.'],
  ['✍️ Пост для Instagram', 'chat', 'Напиши продающий пост для Instagram салона красоты в Киеве: акция −20% на маникюр до конца месяца. С эмодзи и хештегами, на украинском.'],
  ['🧠 Квантовый компьютер — просто', 'chat', 'Объясни простыми словами, как работает квантовый компьютер и чем он отличается от обычного'],
];

const key = (i) => `example_${i}`;
const RESULT_METHODS = { image: ['sendPhoto'], project: ['sendDocument'], doc: ['sendDocument'], chat: ['sendMessage'] };

/** Обёртка над tg, которая записывает итоговые сообщения (временные статусы, удалённые позже, отбрасываются). */
export function makeRecorder(tg) {
  const rec = [];
  const keep = (method, params, res) => {
    rec.push({ method, params, id: res?.message_id ?? null });
    return res;
  };
  const strip = (extra = {}) => {
    const { reply_markup, ...rest } = extra;
    const rows = (reply_markup?.inline_keyboard ?? []).map((r) => r.filter((b) => b.url)).filter((r) => r.length);
    return rows.length ? { ...rest, reply_markup: { inline_keyboard: rows } } : rest;
  };
  return {
    ...tg,
    rec,
    send: async (chatId, text, extra = {}) => keep('sendMessage', { text, ...strip(extra) }, await tg.send(chatId, text, extra)),
    html: async (chatId, text, extra = {}) =>
      keep('sendMessage', { text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...strip(extra) }, await tg.html(chatId, text, extra)),
    edit: async (chatId, messageId, text, extra = {}) => {
      const r = rec.find((x) => x.id === messageId && x.method === 'sendMessage');
      if (r) r.params = { ...r.params, text, ...strip(extra) };
      return tg.edit(chatId, messageId, text, extra);
    },
    del: async (chatId, messageId) => {
      const i = rec.findIndex((x) => x.id === messageId);
      if (i >= 0) rec.splice(i, 1);
      return tg.del(chatId, messageId);
    },
    photo: async (chatId, bytes, name, extra = {}) => {
      const res = await tg.photo(chatId, bytes, name, extra);
      return keep('sendPhoto', { photo: res?.photo?.at(-1)?.file_id, ...strip(extra) }, res);
    },
    document: async (chatId, bytes, name, extra = {}) => {
      const res = await tg.document(chatId, bytes, name, extra);
      return keep('sendDocument', { document: res?.document?.file_id, ...strip(extra) }, res);
    },
    album: async (chatId, photos, caption = '', extra = {}) => {
      const res = await tg.album(chatId, photos, caption, extra);
      const media = (res ?? []).map((m, i) => ({
        type: 'photo',
        media: m.photo?.at(-1)?.file_id,
        ...(i === 0 && caption ? { caption, parse_mode: 'HTML' } : {}),
      }));
      rec.push({ method: 'sendMediaGroup', params: { media }, id: null });
      return res;
    },
  };
}

/** Сохранить запись, если в ней есть настоящий результат. Возвращает true при успехе. */
export async function saveExample(env, i, kind, rec) {
  // Фразы про доработку относятся к автору, а не к зрителю примера — убираем
  const clean = (t) =>
    typeof t === 'string' ? t.replace(/\n*✏️[^\n]*/g, '').replace(/\n*<i>Работает \d+ дней<\/i>/g, '').replace(/\n*🙋[^\n]*/g, '') : t;
  const msgs = rec.map(({ method, params }) => ({ method, params: { ...params, text: clean(params.text), caption: clean(params.caption) } }));
  for (const m of msgs) for (const k of ['text', 'caption']) if (m.params[k] === undefined) delete m.params[k];
  const ok = msgs.some(
    (m) => RESULT_METHODS[kind]?.includes(m.method) && (m.method !== 'sendMessage' || !/^[⚠️🚦🔑🔥📡🙅]/u.test(m.params.text ?? '')),
  );
  if (!ok || msgs.some((m) => (m.params.photo === undefined && m.method === 'sendPhoto') || (m.method === 'sendDocument' && !m.params.document))) return false;
  // Превью сайтов из примеров не должны истекать
  const ids = new Set(JSON.stringify(msgs).match(/\/s\/([a-z0-9]{6,16})\//g)?.map((s) => s.slice(3, -1)) ?? []);
  for (const id of ids) await env.DB.prepare('UPDATE sites SET created_at = ? WHERE id = ?').bind(4102444800000, id).run();
  await Settings.set(env, key(i), JSON.stringify(msgs));
  return true;
}

export const getExample = async (env, i) => {
  const v = await Settings.get(env, key(i)).catch(() => null);
  return v ? JSON.parse(v) : null;
};
export const clearExamples = (env) => Promise.all(EXAMPLES.map((_, i) => Settings.del(env, key(i))));
export const readyCount = async (env) => (await Promise.all(EXAMPLES.map((_, i) => getExample(env, i)))).filter(Boolean).length;

/** Показать сохранённый пример пользователю. */
export async function replayExample(tg, chatId, msgs) {
  for (const m of msgs) {
    await tg.call(m.method, { chat_id: chatId, ...m.params }).catch((e) => console.error('replay', m.method, e));
  }
}
