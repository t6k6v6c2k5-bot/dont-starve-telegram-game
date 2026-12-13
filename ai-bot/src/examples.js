// Готовые примеры: каждый выполняется один раз по-настоящему, результат запоминается
// (file_id картинок/файлов, тексты, ссылка-превью) и дальше показывается мгновенно и бесплатно.
import { Settings } from './db.js';

// [kind, { ru, uk, en: [кнопка, запрос] }]
const EX = [
  ['image', {
    ru: ['🐱 Кот-самурай в стиле аниме', 'кот-самурай в стиле аниме на фоне цветущей сакуры, закат'],
    uk: ['🐱 Кіт-самурай в стилі аніме', 'кіт-самурай у стилі аніме на тлі квітучої сакури, захід сонця'],
    en: ['🐱 Anime samurai cat', 'an anime-style samurai cat in front of blooming sakura at sunset'],
  }],
  ['image', {
    ru: ['🎂 Открытка «З Днем народження!»', 'Яркая праздничная открытка с надписью «З Днем народження!»: воздушные шары, конфетти, торт со свечами'],
    uk: ['🎂 Листівка «З Днем народження!»', 'Яскрава святкова листівка з написом «З Днем народження!»: повітряні кульки, конфеті, торт зі свічками'],
    en: ['🎂 "Happy Birthday!" card', 'A bright festive greeting card with the text "Happy Birthday!": balloons, confetti, a cake with candles'],
  }],
  ['project', {
    ru: ['☕ Сайт кофейни в Киеве', 'Лендинг для кофейни «Зерно» в Киеве: главный экран, меню с ценами в гривнах, отзывы, адрес на Подоле с Google Maps, телефон +380 44 123 45 67, Instagram и Viber. Тёплый уютный дизайн, сайт на украинском.'],
    uk: ['☕ Сайт кавʼярні в Києві', 'Лендинг для кавʼярні «Зерно» в Києві: головний екран, меню з цінами в гривнях, відгуки, адреса на Подолі з Google Maps, телефон +380 44 123 45 67, Instagram і Viber. Теплий затишний дизайн, сайт українською.'],
    en: ['☕ Coffee shop website', 'A landing page for the "Zerno" coffee shop in Kyiv: hero section, menu with prices in UAH, reviews, address in Podil with Google Maps, phone +380 44 123 45 67, Instagram and Viber. Warm cozy design, site in English.'],
  }],
  ['project', {
    ru: ['🎮 Игра «Змейка»', 'Игра «Змейка» в браузере: красивый неоновый дизайн, счёт, рекорд в localStorage, управление стрелками и свайпами на телефоне.'],
    uk: ['🎮 Гра «Змійка»', 'Гра «Змійка» в браузері: гарний неоновий дизайн, рахунок, рекорд у localStorage, керування стрілками та свайпами на телефоні. Інтерфейс українською.'],
    en: ['🎮 Snake game', 'A browser Snake game: beautiful neon design, score, high score in localStorage, arrow keys and swipe controls on phones.'],
  }],
  ['doc', {
    ru: ['📊 Презентация для инвесторов', 'Сделай презентацию PowerPoint для инвесторов о стартапе — сервисе доставки здоровой еды в Киеве: проблема, решение, рынок Украины, бизнес-модель, команда, финансы в гривнах, запрос инвестиций.'],
    uk: ['📊 Презентація для інвесторів', 'Зроби презентацію PowerPoint для інвесторів про стартап — сервіс доставки здорової їжі в Києві: проблема, рішення, ринок України, бізнес-модель, команда, фінанси в гривнях, запит інвестицій. Українською.'],
    en: ['📊 Investor pitch deck', 'Make a PowerPoint investor pitch deck for a startup — a healthy food delivery service in Kyiv: problem, solution, Ukrainian market, business model, team, financials, investment ask. In English.'],
  }],
  ['doc', {
    ru: ['📈 Бюджет на месяц в Excel', 'Сделай таблицу Excel для личного бюджета на месяц в гривнах: доходы, категории расходов (жильё, продукты, транспорт, связь, развлечения), формулы итогов и остатка, диаграмма расходов по категориям.'],
    uk: ['📈 Бюджет на місяць в Excel', 'Зроби таблицю Excel для особистого бюджету на місяць у гривнях: доходи, категорії витрат (житло, продукти, транспорт, звʼязок, розваги), формули підсумків і залишку, діаграма витрат за категоріями. Українською.'],
    en: ['📈 Monthly budget in Excel', 'Make an Excel spreadsheet for a monthly personal budget: income, expense categories (housing, groceries, transport, phone, entertainment), total and balance formulas, a chart of expenses by category. In English.'],
  }],
  ['chat', {
    ru: ['✍️ Пост для Instagram', 'Напиши продающий пост для Instagram салона красоты в Киеве: акция −20% на маникюр до конца месяца. С эмодзи и хештегами, на украинском.'],
    uk: ['✍️ Пост для Instagram', 'Напиши продаючий пост для Instagram салону краси в Києві: акція −20% на манікюр до кінця місяця. З емодзі та хештегами.'],
    en: ['✍️ Instagram post', 'Write a selling Instagram post for a beauty salon: −20% on manicure until the end of the month. With emojis and hashtags.'],
  }],
  ['chat', {
    ru: ['🧠 Квантовый компьютер — просто', 'Объясни простыми словами, как работает квантовый компьютер и чем он отличается от обычного'],
    uk: ['🧠 Квантовий компʼютер — просто', 'Поясни простими словами, як працює квантовий компʼютер і чим він відрізняється від звичайного'],
    en: ['🧠 Quantum computers, simply', 'Explain in simple words how a quantum computer works and how it differs from a regular one'],
  }],
];
const L = (lang) => (lang === 'ru' || lang === 'en' ? lang : 'uk');
/** Примеры на языке пользователя: [название, вид, запрос]. */
export const examplesFor = (lang) => EX.map(([kind, t]) => [t[L(lang)][0], kind, t[L(lang)][1]]);
export const EXAMPLES = examplesFor('ru');
export const EXAMPLE_LANGS = ['uk', 'ru', 'en'];

// Русские примеры исторически лежат под example_<i>
const key = (i, lang = 'ru') => (lang === 'ru' ? `example_${i}` : `example_${i}_${lang}`);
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
export async function saveExample(env, i, kind, rec, lang = 'ru') {
  // Фразы про доработку относятся к автору, а не к зрителю примера — убираем
  const clean = (t) =>
    typeof t === 'string' ? t.replace(/\n*✏️[^\n]*/g, '').replace(/\n*<i>(Работает|Працює|Live for) \d+ [^<]*<\/i>/g, '').replace(/\n*🙋[^\n]*/g, '') : t;
  const msgs = rec.map(({ method, params }) => ({ method, params: { ...params, text: clean(params.text), caption: clean(params.caption) } }));
  for (const m of msgs) for (const k of ['text', 'caption']) if (m.params[k] === undefined) delete m.params[k];
  const ok = msgs.some(
    (m) => RESULT_METHODS[kind]?.includes(m.method) && (m.method !== 'sendMessage' || !/^[⚠️🚦🔑🔥📡🙅]/u.test(m.params.text ?? '')),
  );
  if (!ok || msgs.some((m) => (m.params.photo === undefined && m.method === 'sendPhoto') || (m.method === 'sendDocument' && !m.params.document))) return false;
  // Превью сайтов из примеров не должны истекать
  const ids = new Set(JSON.stringify(msgs).match(/\/s\/([a-z0-9]{6,16})\//g)?.map((s) => s.slice(3, -1)) ?? []);
  for (const id of ids) await env.DB.prepare('UPDATE sites SET permanent = 1 WHERE id = ?').bind(id).run();
  await Settings.set(env, key(i, L(lang)), JSON.stringify(msgs));
  return true;
}

const read = async (env, k) => {
  const v = await Settings.get(env, k).catch(() => null);
  return v ? JSON.parse(v) : null;
};
/** Готовый пример на языке lang; fallback — на другом языке (если разрешён). */
export async function getExample(env, i, lang = 'ru', fallback = false) {
  const own = await read(env, key(i, L(lang)));
  if (own || !fallback) return own;
  for (const l of EXAMPLE_LANGS) if (l !== L(lang)) {
    const v = await read(env, key(i, l));
    if (v) return v;
  }
  return null;
}
export const clearExamples = (env, lang = 'ru') => Promise.all(EX.map((_, i) => Settings.del(env, key(i, L(lang)))));
export const readyCount = async (env, lang = 'ru') => (await Promise.all(EX.map((_, i) => getExample(env, i, lang)))).filter(Boolean).length;

/** Показать сохранённый пример пользователю. */
export async function replayExample(tg, chatId, msgs) {
  for (const m of msgs) {
    await tg.call(m.method, { chat_id: chatId, ...m.params }).catch((e) => console.error('replay', m.method, e));
  }
}
