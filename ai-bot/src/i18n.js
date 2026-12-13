// Тексты интерфейса на трёх языках. Язык — по языку Telegram пользователя (users.lang: uk / ru / en).
// Админские тексты (админка, команды админа) остаются на русском.

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const LANGS = ['uk', 'ru', 'en'];
export const LOCALE = { uk: 'uk-UA', ru: 'ru-RU', en: 'en-GB' };

/** Множественное число: uk/ru — 3 формы, en — 2. */
export function plural(lang, n, forms) {
  const f = forms[lang] ?? forms.ru;
  if (lang === 'en') return n === 1 ? f[0] : f[1];
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return f[2];
  if (b === 1) return f[0];
  if (b >= 2 && b <= 4) return f[1];
  return f[2];
}
const P = {
  files: { ru: ['файл', 'файла', 'файлов'], uk: ['файл', 'файли', 'файлів'], en: ['file', 'files'] },
  days: { ru: ['день', 'дня', 'дней'], uk: ['день', 'дні', 'днів'], en: ['day', 'days'] },
  friends: { ru: ['друг', 'друга', 'друзей'], uk: ['друг', 'друзі', 'друзів'], en: ['friend', 'friends'] },
  images: { ru: ['картинка', 'картинки', 'картинок'], uk: ['картинка', 'картинки', 'картинок'], en: ['image', 'images'] },
  sites: { ru: ['сайт', 'сайта', 'сайтов'], uk: ['сайт', 'сайти', 'сайтів'], en: ['website', 'websites'] },
};
export const pl = (lang, n, key) => `${n} ${plural(lang, n, P[key])}`;

const K = {
  // ───── Главное меню (кнопки клавиатуры) ─────
  btn_chat: { ru: '💬 Чат', uk: '💬 Чат', en: '💬 Chat' },
  btn_image: { ru: '🎨 Картинка', uk: '🎨 Картинка', en: '🎨 Image' },
  btn_project: { ru: '💻 Сайт / Код', uk: '💻 Сайт / Код', en: '💻 Website / Code' },
  btn_doc: { ru: '📄 Документ', uk: '📄 Документ', en: '📄 Document' },
  btn_cabinet: { ru: '👤 Кабинет', uk: '👤 Кабінет', en: '👤 Account' },
  btn_works: { ru: '📂 Мои работы', uk: '📂 Мої роботи', en: '📂 My works' },
  btn_help: { ru: '❓ Помощь', uk: '❓ Допомога', en: '❓ Help' },
  input_placeholder: { ru: 'Напишите, что нужно сделать…', uk: 'Напишіть, що потрібно зробити…', en: 'Tell me what you need…' },

  // ───── Приветствие ─────
  welcome: {
    ru: (name, bot) => `👋 Привет${name ? `, <b>${esc(name)}</b>` : ''}! Я — <b>${esc(bot)}</b>, твой ИИ-помощник.

<blockquote>💬 <b>Отвечу</b> на любой вопрос — с поиском в интернете
🎨 <b>Нарисую</b> фото, арт, логотип или открытку
💻 <b>Сделаю сайт</b> — со скриншотами и ссылкой-превью
📄 <b>Соберу</b> презентацию, Excel, Word или PDF
🎤 <b>Пойму</b> голосовое, фото, PDF и файлы с кодом</blockquote>

💡 Сначала обсудим идею — потом сделаю. Работу проверяет ИИ-критик.

<b>Просто напиши или надиктуй, что нужно</b> 👇`,
    uk: (name, bot) => `👋 Привіт${name ? `, <b>${esc(name)}</b>` : ''}! Я — <b>${esc(bot)}</b>, твій ШІ-помічник.

<blockquote>💬 <b>Відповім</b> на будь-яке питання — з пошуком в інтернеті
🎨 <b>Намалюю</b> фото, арт, логотип чи листівку
💻 <b>Зроблю сайт</b> — зі скриншотами та посиланням-превʼю
📄 <b>Зберу</b> презентацію, Excel, Word або PDF
🎤 <b>Зрозумію</b> голосове, фото, PDF і файли з кодом</blockquote>

💡 Спершу обговоримо ідею — потім зроблю. Роботу перевіряє ШІ-критик.

<b>Просто напиши або надиктуй, що потрібно</b> 👇`,
    en: (name, bot) => `👋 Hi${name ? `, <b>${esc(name)}</b>` : ''}! I'm <b>${esc(bot)}</b>, your AI assistant.

<blockquote>💬 <b>Answer</b> any question — with web search
🎨 <b>Draw</b> photos, art, logos or greeting cards
💻 <b>Build a website</b> — with screenshots and a live preview link
📄 <b>Make</b> presentations, Excel, Word or PDF
🎤 <b>Understand</b> voice messages, photos, PDFs and code files</blockquote>

💡 We shape the idea first, then I build it. An AI critic checks the work.

<b>Just type or say what you need</b> 👇`,
  },
  kb_draw: { ru: '🎨 Нарисовать', uk: '🎨 Намалювати', en: '🎨 Draw' },
  kb_site: { ru: '💻 Сделать сайт', uk: '💻 Зробити сайт', en: '💻 Build a site' },
  kb_doc: { ru: '📄 Документ', uk: '📄 Документ', en: '📄 Document' },
  kb_examples: { ru: '💡 Примеры', uk: '💡 Приклади', en: '💡 Examples' },
  kb_cabinet: { ru: '👤 Кабинет', uk: '👤 Кабінет', en: '👤 Account' },
  kb_vip: { ru: '⭐ VIP', uk: '⭐ VIP', en: '⭐ VIP' },
  kb_invite: { ru: '🎁 Пригласить друга', uk: '🎁 Запросити друга', en: '🎁 Invite a friend' },
  menu_hint: { ru: '⌨️ Меню всегда под рукой — внизу экрана.', uk: '⌨️ Меню завжди під рукою — внизу екрана.', en: '⌨️ The menu is always at the bottom of the screen.' },

  // ───── Помощь ─────
  help: {
    ru: (support) => `<b>❓ Как пользоваться</b>

<b>💬 Чат</b>
<blockquote>Спрашивайте что угодно — текстом или голосом. Ищу свежую информацию в интернете, читаю ссылки, разбираю фото, PDF и код.</blockquote>
<b>🎨 Картинка · 💻 Сайт · 📄 Документ</b>
<blockquote>Сначала обсуждаем идею: я уточню важное и предложу варианты, а вы жмёте «Делаем», когда всё устраивает. Своё фото с подписью, что изменить, — сразу в работу.</blockquote>
<b>📂 Мои работы</b>
<blockquote>Все ваши картинки, сайты и документы — можно открыть снова и доработать.</blockquote>
<b>⌨️ Команды</b>
/works — мои работы
/cabinet — кабинет и лимиты
/invite — пригласить друга и получить бонусы
/shop — VIP и пакеты
/new — начать диалог заново
${support ? `\n🙋 Помощь с сайтом, ботом или оплатой — @${support}\n` : ''}
<i>Лимиты обновляются в полночь по Киеву. Диалоги хранятся для работы бота.</i>`,
    uk: (support) => `<b>❓ Як користуватися</b>

<b>💬 Чат</b>
<blockquote>Питайте що завгодно — текстом чи голосом. Шукаю свіжу інформацію в інтернеті, читаю посилання, розбираю фото, PDF і код.</blockquote>
<b>🎨 Картинка · 💻 Сайт · 📄 Документ</b>
<blockquote>Спершу обговорюємо ідею: я уточню важливе й запропоную варіанти, а ви тиснете «Робимо», коли все влаштовує. Своє фото з підписом, що змінити, — одразу в роботу.</blockquote>
<b>📂 Мої роботи</b>
<blockquote>Усі ваші картинки, сайти й документи — можна відкрити знову та доопрацювати.</blockquote>
<b>⌨️ Команди</b>
/works — мої роботи
/cabinet — кабінет і ліміти
/invite — запросити друга й отримати бонуси
/shop — VIP і пакети
/new — почати діалог заново
${support ? `\n🙋 Допомога із сайтом, ботом чи оплатою — @${support}\n` : ''}
<i>Ліміти оновлюються опівночі за Києвом. Діалоги зберігаються для роботи бота.</i>`,
    en: (support) => `<b>❓ How to use</b>

<b>💬 Chat</b>
<blockquote>Ask anything — by text or voice. I search the web, read links, and understand photos, PDFs and code.</blockquote>
<b>🎨 Image · 💻 Website · 📄 Document</b>
<blockquote>First we shape the idea: I'll ask what matters and suggest options, and you press "Let's make it" when you're happy. Your own photo with a caption of what to change goes straight to work.</blockquote>
<b>📂 My works</b>
<blockquote>All your images, sites and documents — open them again and keep improving.</blockquote>
<b>⌨️ Commands</b>
/works — my works
/cabinet — account and limits
/invite — invite a friend and get bonuses
/shop — VIP and packs
/new — start a new conversation
${support ? `\n🙋 Help with a site, the bot or payments — @${support}\n` : ''}
<i>Limits reset at midnight Kyiv time. Conversations are stored so the bot can work.</i>`,
  },

  // ───── Режимы ─────
  mode_chat: {
    ru: '💬 <b>Режим чата</b>\n<blockquote>Спрашивайте что угодно — текстом, голосом или с фото.</blockquote>',
    uk: '💬 <b>Режим чату</b>\n<blockquote>Питайте що завгодно — текстом, голосом або з фото.</blockquote>',
    en: '💬 <b>Chat mode</b>\n<blockquote>Ask anything — by text, voice or with a photo.</blockquote>',
  },
  mode_image: {
    ru: '🎨 <b>Режим картинок</b>\n<blockquote>Опишите идею — я подскажу стиль и детали, соберу карточку идеи, и по кнопке «🎨 Рисуем» начну.\n📷 Своё фото с подписью, что изменить, — сразу в работу.</blockquote>',
    uk: '🎨 <b>Режим картинок</b>\n<blockquote>Опишіть ідею — я підкажу стиль і деталі, зберу картку ідеї, і за кнопкою «🎨 Малюємо» почну.\n📷 Своє фото з підписом, що змінити, — одразу в роботу.</blockquote>',
    en: '🎨 <b>Image mode</b>\n<blockquote>Describe your idea — I\'ll suggest a style and details, build an idea card, and start when you press "🎨 Draw it".\n📷 Your own photo with a caption of what to change goes straight to work.</blockquote>',
  },
  mode_project: {
    ru: '💻 <b>Режим сайтов и кода</b>\n<blockquote>Расскажите, какой сайт нужен, — обсудим идею: разделы, стиль, контакты. Когда всё устроит, жмите «🚀 Делаем сайт» — соберу сайт, пришлю скриншоты, ZIP и ссылку-превью.</blockquote>',
    uk: '💻 <b>Режим сайтів і коду</b>\n<blockquote>Розкажіть, який сайт потрібен, — обговоримо ідею: розділи, стиль, контакти. Коли все влаштує, тисніть «🚀 Робимо сайт» — зберу сайт, надішлю скриншоти, ZIP і посилання-превʼю.</blockquote>',
    en: '💻 <b>Websites & code</b>\n<blockquote>Tell me what site you need — we\'ll shape the idea: sections, style, contacts. When you\'re happy, press "🚀 Build the site" — I\'ll send screenshots, a ZIP and a live preview link.</blockquote>',
  },
  mode_doc: {
    ru: '📄 <b>Режим документов</b>\n<blockquote>Расскажите, какой документ нужен, — обсудим структуру и содержание, а по кнопке «📄 Делаем документ» пришлю готовый файл.</blockquote>',
    uk: '📄 <b>Режим документів</b>\n<blockquote>Розкажіть, який документ потрібен, — обговоримо структуру та зміст, а за кнопкою «📄 Робимо документ» надішлю готовий файл.</blockquote>',
    en: '📄 <b>Documents</b>\n<blockquote>Tell me what document you need — we\'ll agree on structure and content, and on "📄 Make the document" I\'ll send the finished file.</blockquote>',
  },
  label_chat: { ru: '💬 Чат', uk: '💬 Чат', en: '💬 Chat' },
  label_image: { ru: '🎨 Картинки', uk: '🎨 Картинки', en: '🎨 Images' },
  label_project: { ru: '💻 Сайты и код', uk: '💻 Сайти й код', en: '💻 Websites & code' },
  label_doc: { ru: '📄 Документы', uk: '📄 Документи', en: '📄 Documents' },
  left_today: { ru: (n) => `Осталось сегодня: <b>${n}</b>`, uk: (n) => `Залишилось сьогодні: <b>${n}</b>`, en: (n) => `Left today: <b>${n}</b>` },
  project_open: {
    ru: (n) => `📦 Открыт проект <b>${esc(n)}</b> — следующие сообщения будут его дорабатывать.`,
    uk: (n) => `📦 Відкрито проєкт <b>${esc(n)}</b> — наступні повідомлення його доопрацьовуватимуть.`,
    en: (n) => `📦 Project <b>${esc(n)}</b> is open — your next messages will improve it.`,
  },
  btn_new_project: { ru: '🆕 Новый проект', uk: '🆕 Новий проєкт', en: '🆕 New project' },
  ex_doc_pptx: { ru: '📊 Пример: презентация', uk: '📊 Приклад: презентація', en: '📊 Example: presentation' },
  ex_doc_xlsx: { ru: '📈 Пример: Excel', uk: '📈 Приклад: Excel', en: '📈 Example: Excel' },

  // ───── Кабинет ─────
  cab_name: { ru: 'Кабинет', uk: 'Кабінет', en: 'Account' },
  cab_plan: { ru: 'Тариф', uk: 'Тариф', en: 'Plan' },
  cab_mode: { ru: 'Режим', uk: 'Режим', en: 'Mode' },
  cab_project: { ru: 'Проект', uk: 'Проєкт', en: 'Project' },
  cab_left: { ru: (t) => `<b>Осталось сегодня</b> · сброс через ${t}`, uk: (t) => `<b>Залишилось сьогодні</b> · скидання через ${t}`, en: (t) => `<b>Left today</b> · resets in ${t}` },
  hm: { ru: (h, m) => `${h} ч ${m} мин`, uk: (h, m) => `${h} год ${m} хв`, en: (h, m) => `${h}h ${m}m` },
  of: { ru: 'из', uk: 'з', en: 'of' },
  n_msgs: { ru: 'Сообщения', uk: 'Повідомлення', en: 'Messages' },
  n_images: { ru: 'Картинки', uk: 'Картинки', en: 'Images' },
  n_sites: { ru: 'Сайты', uk: 'Сайти', en: 'Websites' },
  n_docs: { ru: 'Документы', uk: 'Документи', en: 'Documents' },
  cab_packs: { ru: 'Пакеты', uk: 'Пакети', en: 'Packs' },
  cab_total: { ru: 'За всё время', uk: 'За весь час', en: 'All time' },
  cab_friends: { ru: (n) => `🎁 Приглашено: ${pl('ru', n, 'friends')}`, uk: (n) => `🎁 Запрошено: ${pl('uk', n, 'friends')}`, en: (n) => `🎁 Invited: ${pl('en', n, 'friends')}` },
  btn_shop_full: { ru: '⭐ Магазин: VIP и пакеты', uk: '⭐ Магазин: VIP і пакети', en: '⭐ Shop: VIP and packs' },
  btn_clear: { ru: '🧹 Очистить диалог', uk: '🧹 Очистити діалог', en: '🧹 Clear conversation' },
  btn_forget_project: { ru: '🗑 Закрыть текущий проект', uk: '🗑 Закрити поточний проєкт', en: '🗑 Close current project' },
  btn_refresh: { ru: '🔄 Обновить', uk: '🔄 Оновити', en: '🔄 Refresh' },
  plan_admin: { ru: '👑 Админ (безлимит)', uk: '👑 Адмін (безліміт)', en: '👑 Admin (unlimited)' },
  plan_vip: { ru: (d) => `💎 VIP (до ${d})`, uk: (d) => `💎 VIP (до ${d})`, en: (d) => `💎 VIP (until ${d})` },
  plan_free: { ru: '🆓 Free', uk: '🆓 Free', en: '🆓 Free' },
  forever: { ru: 'навсегда', uk: 'назавжди', en: 'forever' },

  // ───── Общие ответы ─────
  not_ready: { ru: '🔧 Бот ещё настраивается — загляните чуть позже!', uk: '🔧 Бот ще налаштовується — загляньте трохи пізніше!', en: '🔧 The bot is still being set up — please check back soon!' },
  server_fail: { ru: '⚠️ Сбой сервера, попытка не списана. Попробуйте ещё раз через минуту.', uk: '⚠️ Збій сервера, спробу не списано. Спробуйте ще раз за хвилину.', en: '⚠️ Server error, nothing was charged. Please try again in a minute.' },
  busy: { ru: '⏳ Подождите, я ещё обрабатываю ваш прошлый запрос.', uk: '⏳ Зачекайте, я ще обробляю ваш попередній запит.', en: '⏳ Please wait, I\'m still working on your previous request.' },
  banned: { ru: '⛔ Доступ к боту для вас закрыт.', uk: '⛔ Доступ до бота для вас закрито.', en: '⛔ Your access to the bot is blocked.' },
  banned_short: { ru: '⛔ Доступ закрыт', uk: '⛔ Доступ закрито', en: '⛔ Access blocked' },
  updated: { ru: 'Обновлено', uk: 'Оновлено', en: 'Updated' },
  done: { ru: 'Готово', uk: 'Готово', en: 'Done' },
  cleared: { ru: '🧹 Диалог очищен', uk: '🧹 Діалог очищено', en: '🧹 Conversation cleared' },
  cleared_long: { ru: '🧹 Диалог очищен — начинаем с чистого листа.', uk: '🧹 Діалог очищено — починаємо з чистого аркуша.', en: '🧹 Conversation cleared — starting fresh.' },
  your_id: { ru: (id) => `Ваш ID: <code>${id}</code>`, uk: (id) => `Ваш ID: <code>${id}</code>`, en: (id) => `Your ID: <code>${id}</code>` },
  unknown_cmd: { ru: 'Неизвестная команда. /help', uk: 'Невідома команда. /help', en: 'Unknown command. /help' },
  too_long: {
    ru: (n, max) => `✂️ Слишком длинное сообщение (${n} симв.). Максимум — ${max}.`,
    uk: (n, max) => `✂️ Задовге повідомлення (${n} симв.). Максимум — ${max}.`,
    en: (n, max) => `✂️ Message too long (${n} chars). Maximum is ${max}.`,
  },
  interrupted: {
    ru: '⚠️ Задача прервалась из-за обновления сервера. Попытка возвращена — отправьте запрос ещё раз.',
    uk: '⚠️ Задачу перервало оновлення сервера. Спробу повернуто — надішліть запит ще раз.',
    en: '⚠️ The task was interrupted by a server update. Nothing was charged — please send your request again.',
  },
  start_go: { ru: '🚀 Начинаю', uk: '🚀 Починаю', en: '🚀 Starting' },
  restart_ans: { ru: '🔄 Начинаем заново', uk: '🔄 Починаємо заново', en: '🔄 Starting over' },
  edit_mode_ans: { ru: '✏️ Режим доработки', uk: '✏️ Режим доопрацювання', en: '✏️ Edit mode' },
  edit_prompt: {
    ru: '✏️ Напишите, что поправить в проекте — я доработаю и пришлю новую версию.',
    uk: '✏️ Напишіть, що виправити в проєкті, — я доопрацюю й надішлю нову версію.',
    en: '✏️ Tell me what to change in the project — I\'ll update it and send a new version.',
  },
  new_project_prompt: { ru: '🆕 Опишите новый проект — что нужно сделать?', uk: '🆕 Опишіть новий проєкт — що потрібно зробити?', en: '🆕 Describe your new project — what should I build?' },
  redo_ans: { ru: '🔁 Рисую ещё вариант', uk: '🔁 Малюю ще варіант', en: '🔁 Drawing another version' },
  redo_none: { ru: 'Опишите, что нарисовать 🙂', uk: 'Опишіть, що намалювати 🙂', en: 'Describe what to draw 🙂' },

  // ───── Вложения ─────
  cap_file: { ru: 'Изучи этот файл и кратко расскажи, что в нём главное.', uk: 'Вивчи цей файл і коротко розкажи, що в ньому головне.', en: 'Study this file and briefly tell me the key points.' },
  cap_photo: { ru: 'Что на этом изображении?', uk: 'Що на цьому зображенні?', en: 'What is in this image?' },
  cap_restyle: {
    ru: 'Сделай из этого фото красивую художественную картинку, сохранив узнаваемость',
    uk: 'Зроби з цього фото гарну художню картинку, зберігши впізнаваність',
    en: 'Turn this photo into a beautiful artistic picture while keeping it recognizable',
  },
  file_unsupported: {
    ru: '📎 Я читаю PDF, текстовые файлы и файлы с кодом (.txt, .md, .csv, .json, .js, .py, .html…). Этот формат пока не поддерживаю.',
    uk: '📎 Я читаю PDF, текстові файли та файли з кодом (.txt, .md, .csv, .json, .js, .py, .html…). Цей формат поки не підтримую.',
    en: '📎 I can read PDFs, text and code files (.txt, .md, .csv, .json, .js, .py, .html…). This format isn\'t supported yet.',
  },
  file_big: {
    ru: (pdf) => `📎 Файл слишком большой. Максимум — ${pdf ? '15 МБ для PDF' : '1 МБ для текста'}.`,
    uk: (pdf) => `📎 Файл завеликий. Максимум — ${pdf ? '15 МБ для PDF' : '1 МБ для тексту'}.`,
    en: (pdf) => `📎 The file is too large. Maximum is ${pdf ? '15 MB for PDF' : '1 MB for text'}.`,
  },
  voice_long: {
    ru: '🎤 Голосовое слишком длинное — максимум 3 минуты. Разбейте на части или напишите текстом.',
    uk: '🎤 Голосове задовге — максимум 3 хвилини. Розбийте на частини або напишіть текстом.',
    en: '🎤 Voice message too long — 3 minutes max. Split it or type your request.',
  },
  voice_big: { ru: '🎤 Файл слишком большой (максимум 20 МБ).', uk: '🎤 Файл завеликий (максимум 20 МБ).', en: '🎤 The file is too large (20 MB max).' },
  voice_fail: {
    ru: '🎤 Не удалось разобрать голосовое. Попробуйте ещё раз или напишите текстом.',
    uk: '🎤 Не вдалося розібрати голосове. Спробуйте ще раз або напишіть текстом.',
    en: '🎤 Couldn\'t make out the voice message. Try again or type your request.',
  },
  sticker: {
    ru: (e) => `${e} Классный стикер! Напишите или надиктуйте, что нужно сделать.`,
    uk: (e) => `${e} Класний стікер! Напишіть або надиктуйте, що потрібно зробити.`,
    en: (e) => `${e} Nice sticker! Type or say what you need.`,
  },
  video: {
    ru: '🎬 Видео я пока не понимаю. Пришлите фото, файл, голосовое или напишите текстом.',
    uk: '🎬 Відео я поки не розумію. Надішліть фото, файл, голосове або напишіть текстом.',
    en: '🎬 I can\'t watch videos yet. Send a photo, file, voice message or text.',
  },
  not_text: {
    ru: 'Я понимаю текст, голосовые, фото, PDF и файлы с кодом 🙂 Напишите, что нужно.',
    uk: 'Я розумію текст, голосові, фото, PDF і файли з кодом 🙂 Напишіть, що потрібно.',
    en: 'I understand text, voice messages, photos, PDFs and code files 🙂 Tell me what you need.',
  },

  // ───── Поддержка ─────
  paysupport: {
    ru: `🛟 <b>Поддержка по оплате</b>\n\nПокупки — это цифровые услуги бота: VIP-доступ, пакеты запросов и размещение сайтов. Они начисляются сразу после оплаты.\nЕсли что-то не начислилось или списалось по ошибке — напишите администратору бота, указав дату покупки. Мы проверим и вернём звёзды, если услуга не была оказана.`,
    uk: `🛟 <b>Підтримка з оплати</b>\n\nПокупки — це цифрові послуги бота: VIP-доступ, пакети запитів і розміщення сайтів. Вони нараховуються одразу після оплати.\nЯкщо щось не нарахувалося або списалося помилково — напишіть адміністратору бота, вказавши дату покупки. Ми перевіримо й повернемо зірки, якщо послугу не було надано.`,
    en: `🛟 <b>Payment support</b>\n\nPurchases are the bot's digital services: VIP access, request packs and website hosting. They are credited right after payment.\nIf something wasn't credited or was charged by mistake, message the bot admin with the purchase date. We'll check and refund the stars if the service wasn't provided.`,
  },
  ps_how: {
    ru: (s) => `Напишите одним сообщением: <code>/paysupport ваш вопрос</code>${s ? `\nИли напрямую администратору: @${s}` : ''}`,
    uk: (s) => `Напишіть одним повідомленням: <code>/paysupport ваше питання</code>${s ? `\nАбо напряму адміністратору: @${s}` : ''}`,
    en: (s) => `Send one message: <code>/paysupport your question</code>${s ? `\nOr contact the admin directly: @${s}` : ''}`,
  },
  ps_sent: { ru: '✅ Сообщение отправлено администратору. Ответ придёт сюда.', uk: '✅ Повідомлення надіслано адміністратору. Відповідь прийде сюди.', en: '✅ Your message was sent to the admin. The reply will arrive here.' },
  support_reply: { ru: '💬 <b>Ответ поддержки:</b>', uk: '💬 <b>Відповідь підтримки:</b>', en: '💬 <b>Support reply:</b>' },

  // ───── Примеры ─────
  ex_list: { ru: '💡 <b>Примеры работ</b>\nНажмите — покажу готовый результат:', uk: '💡 <b>Приклади робіт</b>\nНатисніть — покажу готовий результат:', en: '💡 <b>Example works</b>\nTap one to see a finished result:' },
  ex_req: { ru: '💡 <b>Пример запроса:</b>', uk: '💡 <b>Приклад запиту:</b>', en: '💡 <b>Example request:</b>' },
  ex_after: {
    ru: '👆 Так выглядит результат. <b>Теперь напишите свой запрос</b> — сделаю под вас.',
    uk: '👆 Ось такий результат. <b>Тепер напишіть свій запит</b> — зроблю під вас.',
    en: '👆 That\'s the result. <b>Now send your own request</b> — I\'ll make one for you.',
  },
  ex_other: { ru: '💡 Другие примеры', uk: '💡 Інші приклади', en: '💡 More examples' },

  // ───── Ошибки задач ─────
  err_refusal: { ru: '🙅 Я не могу помочь с этим запросом. Попробуйте что-нибудь другое.', uk: '🙅 Я не можу допомогти з цим запитом. Спробуйте щось інше.', en: '🙅 I can\'t help with this request. Please try something else.' },
  err_rate: { ru: '🚦 Сейчас слишком много запросов. Попробуйте через минуту.', uk: '🚦 Зараз забагато запитів. Спробуйте за хвилину.', en: '🚦 Too many requests right now. Try again in a minute.' },
  err_auth: { ru: '🔑 Ошибка ключа ИИ. Сообщите администратору.', uk: '🔑 Помилка ключа ШІ. Повідомте адміністратора.', en: '🔑 AI key error. Please tell the admin.' },
  err_overload: { ru: '🔥 Сервис перегружен, попробуйте чуть позже.', uk: '🔥 Сервіс перевантажений, спробуйте трохи пізніше.', en: '🔥 The service is overloaded, please try a bit later.' },
  err_conn: { ru: '📡 Не удалось связаться с ИИ. Попробуйте ещё раз.', uk: '📡 Не вдалося звʼязатися з ШІ. Спробуйте ще раз.', en: '📡 Couldn\'t reach the AI. Please try again.' },
  err_broken: { ru: '⚠️ ИИ вернул повреждённый ответ. Попробуйте ещё раз — попытка не списана.', uk: '⚠️ ШІ повернув пошкоджену відповідь. Спробуйте ще раз — спробу не списано.', en: '⚠️ The AI returned a broken reply. Try again — nothing was charged.' },
  err_gen: { ru: '🎨 Генератор картинок сейчас перегружен. Попробуйте через несколько минут — попытка не списана.', uk: '🎨 Генератор картинок зараз перевантажений. Спробуйте за кілька хвилин — спробу не списано.', en: '🎨 The image generator is busy right now. Try again in a few minutes — nothing was charged.' },
  err_generic: { ru: '⚠️ Не получилось выполнить запрос. Попробуйте ещё раз или переформулируйте — попытка не списана.', uk: '⚠️ Не вдалося виконати запит. Спробуйте ще раз або переформулюйте — спробу не списано.', en: '⚠️ Couldn\'t complete the request. Try again or rephrase — nothing was charged.' },

  // ───── Картинки ─────
  img_photo: { ru: '🎨 Беру ваше фото в работу…', uk: '🎨 Беру ваше фото в роботу…', en: '🎨 Working on your photo…' },
  img_plan: { ru: '🎨 Арт-директор продумывает картинку…', uk: '🎨 Арт-директор продумує картинку…', en: '🎨 The art director is planning the image…' },
  img_edit: { ru: '✏️ Вношу правки в прошлую картинку…', uk: '✏️ Вношу правки в попередню картинку…', en: '✏️ Editing your previous image…' },
  img_variants: { ru: '🎨 Рисую несколько вариантов…', uk: '🎨 Малюю кілька варіантів…', en: '🎨 Drawing a few versions…' },
  img_variants2: { ru: '🎨 Рисую улучшенные варианты…', uk: '🎨 Малюю покращені варіанти…', en: '🎨 Drawing improved versions…' },
  img_compare: { ru: '🧐 Арт-директор сравнивает варианты…', uk: '🧐 Арт-директор порівнює варіанти…', en: '🧐 The art director is comparing versions…' },
  img_not_ideal: { ru: (s, p) => `🔧 Не идеально (${s}/10): ${p}`, uk: (s, p) => `🔧 Не ідеально (${s}/10): ${p}`, en: (s, p) => `🔧 Not perfect yet (${s}/10): ${p}` },
  img_vector: { ru: '✍️ Рисую векторную графику… (1–2 минуты)', uk: '✍️ Малюю векторну графіку… (1–2 хвилини)', en: '✍️ Drawing vector graphics… (1–2 minutes)' },
  img_check: { ru: '🧐 Арт-директор проверяет результат…', uk: '🧐 Арт-директор перевіряє результат…', en: '🧐 The art director is checking the result…' },
  img_fixing: { ru: (p) => `🔧 Дорабатываю: ${p}`, uk: (p) => `🔧 Доопрацьовую: ${p}`, en: (p) => `🔧 Improving: ${p}` },
  img_improved: { ru: '✨ Доработано арт-директором', uk: '✨ Доопрацьовано арт-директором', en: '✨ Refined by the art director' },
  img_done: { ru: 'Готово!', uk: 'Готово!', en: 'Done!' },
  img_footer: { ru: '✏️ Напишите правку — или нажмите «Ещё вариант»', uk: '✏️ Напишіть правку — або натисніть «Ще варіант»', en: '✏️ Send a tweak — or press "Another version"' },
  btn_redo: { ru: '🔁 Ещё вариант', uk: '🔁 Ще варіант', en: '🔁 Another version' },

  // ───── Идея ─────
  idea_title_project: { ru: 'Идея сайта', uk: 'Ідея сайту', en: 'Website idea' },
  idea_title_doc: { ru: 'Идея документа', uk: 'Ідея документа', en: 'Document idea' },
  idea_title_image: { ru: 'Идея картинки', uk: 'Ідея картинки', en: 'Image idea' },
  idea_go_project: { ru: '🚀 Делаем сайт', uk: '🚀 Робимо сайт', en: '🚀 Build the site' },
  idea_go_doc: { ru: '📄 Делаем документ', uk: '📄 Робимо документ', en: '📄 Make the document' },
  idea_go_image: { ru: '🎨 Рисуем', uk: '🎨 Малюємо', en: '🎨 Draw it' },
  idea_ask_project: { ru: '💻 Расскажите, какой сайт нужен — например: «сайт для СТО в Киеве».', uk: '💻 Розкажіть, який сайт потрібен — наприклад: «сайт для СТО в Києві».', en: '💻 Tell me what site you need — e.g. "a website for a car service in Kyiv".' },
  idea_ask_doc: { ru: '📄 Расскажите, какой документ нужен — например: «презентация для инвесторов».', uk: '📄 Розкажіть, який документ потрібен — наприклад: «презентація для інвесторів».', en: '📄 Tell me what document you need — e.g. "an investor pitch deck".' },
  idea_ask_image: { ru: '🎨 Опишите, что нарисовать.', uk: '🎨 Опишіть, що намалювати.', en: '🎨 Describe what to draw.' },
  idea_footer: {
    ru: (go) => `<i>Пишите, что добавить или изменить, — или жмите «${go}».</i>`,
    uk: (go) => `<i>Пишіть, що додати чи змінити, — або тисніть «${go}».</i>`,
    en: (go) => `<i>Tell me what to add or change — or press "${go}".</i>`,
  },
  idea_restart: { ru: '🔄 Начать заново', uk: '🔄 Почати заново', en: '🔄 Start over' },

  // ───── Проекты ─────
  proj_improving: { ru: (n) => `🛠 Дорабатываю проект «${n}»…`, uk: (n) => `🛠 Доопрацьовую проєкт «${n}»…`, en: (n) => `🛠 Improving project "${n}"…` },
  proj_designing: { ru: '🛠 Проектирую и пишу код…', uk: '🛠 Проєктую та пишу код…', en: '🛠 Designing and writing code…' },
  proj_time: { ru: 'Это 2–6 минут: код пишет разработчик, потом проверяет критик.', uk: 'Це 2–6 хвилин: код пише розробник, потім перевіряє критик.', en: 'This takes 2–6 minutes: a developer writes the code, then a critic reviews it.' },
  proj_shots: { ru: '📸 Открываю сайт в браузере и делаю скриншоты…', uk: '📸 Відкриваю сайт у браузері й роблю скриншоти…', en: '📸 Opening the site in a browser and taking screenshots…' },
  proj_critic_shots: { ru: '🧐 Критик проверяет код и смотрит на скриншоты…', uk: '🧐 Критик перевіряє код і дивиться на скриншоти…', en: '🧐 The critic is reviewing the code and screenshots…' },
  proj_critic: { ru: '🧐 Критик проверяет код и дизайн…', uk: '🧐 Критик перевіряє код і дизайн…', en: '🧐 The critic is reviewing code and design…' },
  proj_fixing: { ru: (n) => `🔧 Исправляю замечания критика (${n})…`, uk: (n) => `🔧 Виправляю зауваження критика (${n})…`, en: (n) => `🔧 Fixing the critic's notes (${n})…` },
  proj_album: {
    ru: (u) => `📸 <b>Так выглядит сайт</b> — на компьютере и на телефоне${u ? `\n🔗 Живое превью: ${u}` : ''}`,
    uk: (u) => `📸 <b>Ось як виглядає сайт</b> — на компʼютері й на телефоні${u ? `\n🔗 Живе превʼю: ${u}` : ''}`,
    en: (u) => `📸 <b>Here's the site</b> — on desktop and on a phone${u ? `\n🔗 Live preview: ${u}` : ''}`,
  },
  proj_zip: {
    ru: (n, site) => `${pl('ru', n, 'files')}${site ? ' · распакуйте и откройте <code>index.html</code>' : ''}`,
    uk: (n, site) => `${pl('uk', n, 'files')}${site ? ' · розпакуйте й відкрийте <code>index.html</code>' : ''}`,
    en: (n, site) => `${pl('en', n, 'files')}${site ? ' · unzip and open <code>index.html</code>' : ''}`,
  },
  proj_ready: { ru: '✅ **Готово!**', uk: '✅ **Готово!**', en: '✅ **Done!**' },
  proj_preview: { ru: '🔗 **Превью:**', uk: '🔗 **Превʼю:**', en: '🔗 **Preview:**' },
  proj_works_days: { ru: (d) => `_Работает ${pl('ru', d, 'days')}_`, uk: (d) => `_Працює ${pl('uk', d, 'days')}_`, en: (d) => `_Live for ${pl('en', d, 'days')}_` },
  proj_files: { ru: '## 📁 Файлы', uk: '## 📁 Файли', en: '## 📁 Files' },
  proj_more: { ru: (n) => `…ещё ${n}`, uk: (n) => `…ще ${n}`, en: (n) => `…${n} more` },
  proj_run: { ru: '## ▶️ Как запустить', uk: '## ▶️ Як запустити', en: '## ▶️ How to run' },
  proj_critic_h: { ru: '## 🧐 Проверка критика', uk: '## 🧐 Перевірка критика', en: '## 🧐 Critic review' },
  proj_critic_fixed: {
    ru: (s) => `Черновик получил **${s}/10** — замечания исправлены перед отправкой:`,
    uk: (s) => `Чернетка отримала **${s}/10** — зауваження виправлено перед надсиланням:`,
    en: (s) => `The draft scored **${s}/10** — the notes were fixed before sending:`,
  },
  proj_critic_ok: { ru: (s, t) => `Оценка **${s}/10** — ${t}`, uk: (s, t) => `Оцінка **${s}/10** — ${t}`, en: (s, t) => `Score **${s}/10** — ${t}` },
  proj_and_more: { ru: (n) => `…и ещё ${n}`, uk: (n) => `…і ще ${n}`, en: (n) => `…and ${n} more` },
  proj_next_write: { ru: '✏️ Напишите, что поправить, — я доработаю этот проект.', uk: '✏️ Напишіть, що виправити, — я доопрацюю цей проєкт.', en: '✏️ Tell me what to change — I\'ll improve this project.' },
  proj_next_btn: { ru: '✏️ Чтобы внести правки, нажмите «Доработать проект».', uk: '✏️ Щоб внести правки, натисніть «Доопрацювати проєкт».', en: '✏️ To make changes, press "Improve project".' },
  proj_too_big: { ru: '⚠️ Проект слишком большой для доработки по сообщениям — опишите правки как новый проект.', uk: '⚠️ Проєкт завеликий для доопрацювання повідомленнями — опишіть правки як новий проєкт.', en: '⚠️ The project is too big to edit via messages — describe the changes as a new project.' },
  proj_help: { ru: (s) => `🙋 Помощь с размещением — @${s}`, uk: (s) => `🙋 Допомога з розміщенням — @${s}`, en: (s) => `🙋 Help with hosting — @${s}` },
  btn_open_site: { ru: '🌐 Открыть сайт', uk: '🌐 Відкрити сайт', en: '🌐 Open site' },
  btn_how_host: { ru: '🚀 Как разместить в интернете', uk: '🚀 Як розмістити в інтернеті', en: '🚀 How to put it online' },
  btn_edit_project: { ru: '✏️ Доработать проект', uk: '✏️ Доопрацювати проєкт', en: '✏️ Improve project' },
  btn_host_forever: { ru: (s) => `♾ Сайт навсегда — ${s}⭐`, uk: (s) => `♾ Сайт назавжди — ${s}⭐`, en: (s) => `♾ Keep site forever — ${s}⭐` },

  // ───── Документы ─────
  doc_creating: { ru: (w) => `📄 Создаю ${w}… Обычно это 1–3 минуты.`, uk: (w) => `📄 Створюю ${w}… Зазвичай це 1–3 хвилини.`, en: (w) => `📄 Creating ${w}… Usually 1–3 minutes.` },
  doc_creating_t: { ru: (w) => `📄 Создаю ${w}…`, uk: (w) => `📄 Створюю ${w}…`, en: (w) => `📄 Creating ${w}…` },
  doc_any: { ru: 'документ', uk: 'документ', en: 'the document' },
  doc_pptx: { ru: 'презентацию PowerPoint', uk: 'презентацію PowerPoint', en: 'a PowerPoint presentation' },
  doc_xlsx: { ru: 'таблицу Excel', uk: 'таблицю Excel', en: 'an Excel spreadsheet' },
  doc_docx: { ru: 'документ Word', uk: 'документ Word', en: 'a Word document' },
  doc_pdf: { ru: 'PDF-документ', uk: 'PDF-документ', en: 'a PDF document' },

  // ───── Лимиты ─────
  kind_chat: { ru: 'сообщений', uk: 'повідомлень', en: 'messages' },
  kind_image: { ru: 'картинок', uk: 'картинок', en: 'images' },
  kind_project: { ru: 'сайтов', uk: 'сайтів', en: 'websites' },
  kind_doc: { ru: 'документов', uk: 'документів', en: 'documents' },
  cooldown: { ru: (s) => `🕐 Не так быстро! Подождите ${s} сек.`, uk: (s) => `🕐 Не так швидко! Зачекайте ${s} сек.`, en: (s) => `🕐 Not so fast! Wait ${s} sec.` },
  budget_over: {
    ru: '🔋 Бесплатный лимит бота на сегодня закончился — возвращайтесь завтра.\nИли возьмите ⭐ VIP / пакет — для них ограничения нет.',
    uk: '🔋 Безкоштовний ліміт бота на сьогодні закінчився — повертайтеся завтра.\nАбо візьміть ⭐ VIP / пакет — для них обмежень немає.',
    en: '🔋 The bot\'s free limit for today is used up — come back tomorrow.\nOr get ⭐ VIP / a pack — no limit for those.',
  },
  limit_tokens: { ru: '📉 Дневной лимит токенов исчерпан.', uk: '📉 Денний ліміт токенів вичерпано.', en: '📉 Daily token limit reached.' },
  limit_kind: {
    ru: (k, n) => `📉 Лимит ${k} на сегодня исчерпан (${n}).`,
    uk: (k, n) => `📉 Ліміт ${k} на сьогодні вичерпано (${n}).`,
    en: (k, n) => `📉 Today's limit of ${k} is used up (${n}).`,
  },
  limit_wait: {
    ru: ' Обновится в полночь.\n\n⭐ Не хотите ждать? Возьмите VIP или пакет — это пара кликов.\n🎁 Или пригласите друга — /invite',
    uk: ' Оновиться опівночі.\n\n⭐ Не хочете чекати? Візьміть VIP або пакет — це кілька кліків.\n🎁 Або запросіть друга — /invite',
    en: ' It resets at midnight.\n\n⭐ Don\'t want to wait? Get VIP or a pack — just a couple of taps.\n🎁 Or invite a friend — /invite',
  },
  limit_go: {
    ru: ' Обновится в полночь.\n\n⭐ Возьмите пакет или VIP — и сразу продолжим.',
    uk: ' Оновиться опівночі.\n\n⭐ Візьміть пакет або VIP — і одразу продовжимо.',
    en: ' It resets at midnight.\n\n⭐ Get a pack or VIP and we\'ll continue right away.',
  },

  // ───── Магазин ─────
  shop: {
    ru: (bot, v, f, vip, credits) => `⭐ <b>Магазин ${bot}</b>
${vip}
<b>💎 VIP — в день:</b>
<blockquote>💬 Сообщения — <b>${v.chat}</b>  <i>(бесплатно ${f.chat})</i>
🎨 Картинки — <b>${v.image}</b>  <i>(бесплатно ${f.image})</i>
💻 Сайты — <b>${v.project}</b>  <i>(бесплатно ${f.project})</i>
📄 Документы — <b>${v.doc}</b>  <i>(бесплатно ${f.doc})</i></blockquote>

<b>📦 Пакеты</b> — не сгорают, включаются, когда закончился дневной лимит.
${credits ? `🎒 У вас: ${credits}\n` : ''}
🎁 Бесплатно: пригласите друга — /invite
💳 Оплата звёздами Telegram — прямо в чате, без карт.`,
    uk: (bot, v, f, vip, credits) => `⭐ <b>Магазин ${bot}</b>
${vip}
<b>💎 VIP — на день:</b>
<blockquote>💬 Повідомлення — <b>${v.chat}</b>  <i>(безкоштовно ${f.chat})</i>
🎨 Картинки — <b>${v.image}</b>  <i>(безкоштовно ${f.image})</i>
💻 Сайти — <b>${v.project}</b>  <i>(безкоштовно ${f.project})</i>
📄 Документи — <b>${v.doc}</b>  <i>(безкоштовно ${f.doc})</i></blockquote>

<b>📦 Пакети</b> — не згорають, вмикаються, коли закінчився денний ліміт.
${credits ? `🎒 У вас: ${credits}\n` : ''}
🎁 Безкоштовно: запросіть друга — /invite
💳 Оплата зірками Telegram — прямо в чаті, без карток.`,
    en: (bot, v, f, vip, credits) => `⭐ <b>${bot} Shop</b>
${vip}
<b>💎 VIP — per day:</b>
<blockquote>💬 Messages — <b>${v.chat}</b>  <i>(free ${f.chat})</i>
🎨 Images — <b>${v.image}</b>  <i>(free ${f.image})</i>
💻 Websites — <b>${v.project}</b>  <i>(free ${f.project})</i>
📄 Documents — <b>${v.doc}</b>  <i>(free ${f.doc})</i></blockquote>

<b>📦 Packs</b> — never expire, used once your daily limit runs out.
${credits ? `🎒 You have: ${credits}\n` : ''}
🎁 Free: invite a friend — /invite
💳 Pay with Telegram Stars — right in the chat, no card needed.`,
  },
  vip_active: { ru: (d) => `\n✅ Ваш VIP действует до <b>${d}</b>\n`, uk: (d) => `\n✅ Ваш VIP діє до <b>${d}</b>\n`, en: (d) => `\n✅ Your VIP is active until <b>${d}</b>\n` },
  p_vip30: { ru: '💎 VIP на 30 дней', uk: '💎 VIP на 30 днів', en: '💎 VIP for 30 days' },
  p_vip7: { ru: '💎 VIP на 7 дней', uk: '💎 VIP на 7 днів', en: '💎 VIP for 7 days' },
  p_img20: { ru: '🎨 +20 картинок', uk: '🎨 +20 картинок', en: '🎨 +20 images' },
  p_chat100: { ru: '💬 +100 сообщений', uk: '💬 +100 повідомлень', en: '💬 +100 messages' },
  p_proj3: { ru: '💻 +3 сайта', uk: '💻 +3 сайти', en: '💻 +3 websites' },
  p_doc5: { ru: '📄 +5 документов', uk: '📄 +5 документів', en: '📄 +5 documents' },
  p_host: { ru: '♾ Сайт навсегда', uk: '♾ Сайт назавжди', en: '♾ Website forever' },
  btn_all_options: { ru: '⭐ Все варианты', uk: '⭐ Усі варіанти', en: '⭐ All options' },
  desc_vip: {
    ru: (v, d) => `Каждый день: ${v.chat} сообщений, ${v.image} картинок, ${v.project} сайтов, ${v.doc} документов. Срок ${d} дн.`,
    uk: (v, d) => `Щодня: ${v.chat} повідомлень, ${v.image} картинок, ${v.project} сайтів, ${v.doc} документів. Термін ${d} дн.`,
    en: (v, d) => `Every day: ${v.chat} messages, ${v.image} images, ${v.project} websites, ${v.doc} documents. For ${d} days.`,
  },
  desc_pack: { ru: 'Пакет не сгорает: тратится, когда закончится бесплатный дневной лимит.', uk: 'Пакет не згорає: витрачається, коли закінчиться безкоштовний денний ліміт.', en: 'The pack never expires: it\'s used after your free daily limit runs out.' },
  desc_host: {
    ru: (n) => `Превью сайта «${n}» перестанет истекать и будет работать постоянно по той же ссылке.`,
    uk: (n) => `Превʼю сайту «${n}» більше не спливатиме й працюватиме постійно за тим самим посиланням.`,
    en: (n) => `The preview of "${n}" will never expire and stays online at the same link.`,
  },
  pay_vip: {
    ru: (d) => `🎉 <b>Спасибо!</b> VIP активирован до <b>${d}</b>.\nЛимиты уже увеличены — пользуйтесь!`,
    uk: (d) => `🎉 <b>Дякуємо!</b> VIP активовано до <b>${d}</b>.\nЛіміти вже збільшено — користуйтеся!`,
    en: (d) => `🎉 <b>Thank you!</b> VIP is active until <b>${d}</b>.\nYour limits are already increased — enjoy!`,
  },
  pay_pack: {
    ru: (t) => `🎉 <b>Спасибо!</b> Начислено: ${t}.\nПакет включится, когда закончится дневной лимит.`,
    uk: (t) => `🎉 <b>Дякуємо!</b> Нараховано: ${t}.\nПакет увімкнеться, коли закінчиться денний ліміт.`,
    en: (t) => `🎉 <b>Thank you!</b> Credited: ${t}.\nThe pack kicks in once your daily limit runs out.`,
  },
  pay_host: {
    ru: (u) => `🎉 <b>Спасибо!</b> Сайт теперь работает <b>навсегда</b>:\n${u}`,
    uk: (u) => `🎉 <b>Дякуємо!</b> Сайт тепер працює <b>назавжди</b>:\n${u}`,
    en: (u) => `🎉 <b>Thank you!</b> Your site is now online <b>forever</b>:\n${u}`,
  },
  pay_other: { ru: '🎉 Оплата получена. Если что-то не начислилось — напишите /paysupport', uk: '🎉 Оплату отримано. Якщо щось не нарахувалося — напишіть /paysupport', en: '🎉 Payment received. If anything is missing, write /paysupport' },
  pay_bad: { ru: 'Товар не найден или цена изменилась. Откройте магазин заново: /shop', uk: 'Товар не знайдено або ціна змінилася. Відкрийте магазин заново: /shop', en: 'Item not found or the price changed. Open the shop again: /shop' },
  host_not_found: { ru: '😕 Сайт не найден. Откройте его из «📂 Мои работы».', uk: '😕 Сайт не знайдено. Відкрийте його з «📂 Мої роботи».', en: '😕 Site not found. Open it from "📂 My works".' },
  host_already: { ru: '♾ Этот сайт уже размещён навсегда.', uk: '♾ Цей сайт уже розміщено назавжди.', en: '♾ This site is already hosted forever.' },

  // ───── Размещение (сообщение) ─────
  host_html: {
    ru: (u, d, s, forever) => `🌐 <b>Как разместить сайт, чтобы его увидели</b>
${u ? `\n🔗 <b>Превью уже работает:</b> ${u}\n${forever ? 'Размещено навсегда ♾' : `Работает ${pl('ru', d, 'days')}. Кнопка «♾ Сайт навсегда» — и ссылка не истечёт.`}\n` : ''}
<b>1. Netlify Drop</b> — проще всего, бесплатно, 1 минута:
распакуйте архив → откройте app.netlify.com/drop → перетащите папку с сайтом → получите ссылку.

<b>2. Cloudflare Pages</b> — бесплатно и быстро:
dash.cloudflare.com → Workers &amp; Pages → Create → Pages → Upload assets.

<b>3. GitHub Pages</b> — бесплатно:
загрузите файлы в репозиторий → Settings → Pages → Save.

<b>🏷 Свой домен</b> (sto-kyiv.com.ua и т.п.): .ua / .com.ua — imena.ua, hostiq.ua, ukraine.com.ua; .com — Namecheap / Cloudflare. ~150–800 грн в год. Подключается в настройках хостинга (Custom domain), HTTPS — бесплатно.

<b>🔎 Чтобы находили клиенты:</b> добавьте сайт в Google Search Console, а для местного бизнеса — профиль в Google Maps (Google Business Profile) со ссылкой на сайт. Ссылку — в Instagram, Facebook и Telegram.${s ? `\n\n🙋 <b>Нужна помощь с установкой, доменом или настройкой?</b> Пишите @${s} — поможем.` : ''}`,
    uk: (u, d, s, forever) => `🌐 <b>Як розмістити сайт, щоб його побачили</b>
${u ? `\n🔗 <b>Превʼю вже працює:</b> ${u}\n${forever ? 'Розміщено назавжди ♾' : `Працює ${pl('uk', d, 'days')}. Кнопка «♾ Сайт назавжди» — і посилання не спливе.`}\n` : ''}
<b>1. Netlify Drop</b> — найпростіше, безкоштовно, 1 хвилина:
розпакуйте архів → відкрийте app.netlify.com/drop → перетягніть папку із сайтом → отримайте посилання.

<b>2. Cloudflare Pages</b> — безкоштовно й швидко:
dash.cloudflare.com → Workers &amp; Pages → Create → Pages → Upload assets.

<b>3. GitHub Pages</b> — безкоштовно:
завантажте файли в репозиторій → Settings → Pages → Save.

<b>🏷 Свій домен</b> (sto-kyiv.com.ua тощо): .ua / .com.ua — imena.ua, hostiq.ua, ukraine.com.ua; .com — Namecheap / Cloudflare. ~150–800 грн на рік. Підключається в налаштуваннях хостингу (Custom domain), HTTPS — безкоштовно.

<b>🔎 Щоб знаходили клієнти:</b> додайте сайт у Google Search Console, а для місцевого бізнесу — профіль у Google Maps (Google Business Profile) з посиланням на сайт. Посилання — в Instagram, Facebook і Telegram.${s ? `\n\n🙋 <b>Потрібна допомога з встановленням, доменом чи налаштуванням?</b> Пишіть @${s} — допоможемо.` : ''}`,
    en: (u, d, s, forever) => `🌐 <b>How to put your site online</b>
${u ? `\n🔗 <b>Your preview is live:</b> ${u}\n${forever ? 'Hosted forever ♾' : `Live for ${pl('en', d, 'days')}. Press "♾ Keep site forever" so the link never expires.`}\n` : ''}
<b>1. Netlify Drop</b> — easiest, free, 1 minute:
unzip the archive → open app.netlify.com/drop → drag the site folder in → get a link.

<b>2. Cloudflare Pages</b> — free and fast:
dash.cloudflare.com → Workers &amp; Pages → Create → Pages → Upload assets.

<b>3. GitHub Pages</b> — free:
upload the files to a repository → Settings → Pages → Save.

<b>🏷 Your own domain</b>: buy one at Namecheap / Cloudflare (or imena.ua for .ua), then add it under Custom domain in your hosting settings. HTTPS is free.

<b>🔎 To get found:</b> add the site to Google Search Console, and for a local business create a Google Business Profile (Google Maps) linking to the site. Share the link on Instagram, Facebook and Telegram.${s ? `\n\n🙋 <b>Need help with setup or a domain?</b> Message @${s} — we'll help.` : ''}`,
  },
  host_md_name: { ru: 'КАК_РАЗМЕСТИТЬ.md', uk: 'ЯК_РОЗМІСТИТИ.md', en: 'HOW_TO_PUBLISH.md' },

  // ───── 📂 Мои работы ─────
  works_title: { ru: (n) => `📂 <b>Мои работы</b> · ${n}`, uk: (n) => `📂 <b>Мої роботи</b> · ${n}`, en: (n) => `📂 <b>My works</b> · ${n}` },
  works_hint: { ru: 'Нажмите на работу, чтобы открыть её снова:', uk: 'Натисніть на роботу, щоб відкрити її знову:', en: 'Tap a work to open it again:' },
  works_empty: {
    ru: '📂 Здесь будут ваши картинки, сайты и документы. Пока пусто — давайте что-нибудь сделаем! 🙂',
    uk: '📂 Тут будуть ваші картинки, сайти й документи. Поки порожньо — давайте щось зробимо! 🙂',
    en: '📂 Your images, sites and documents will appear here. Nothing yet — let\'s make something! 🙂',
  },
  works_gone: { ru: '😕 Работа не найдена.', uk: '😕 Роботу не знайдено.', en: '😕 Work not found.' },
  works_prev: { ru: '⬅️ Назад', uk: '⬅️ Назад', en: '⬅️ Back' },
  works_next: { ru: 'Дальше ➡️', uk: 'Далі ➡️', en: 'Next ➡️' },
  works_site: {
    ru: (n, u, forever, days) => `💻 <b>${esc(n)}</b>${u ? `\n🔗 ${u}\n${forever ? '♾ Размещён навсегда' : `⏳ Превью работает ${pl('ru', days, 'days')} с момента создания`}` : '\n⌛ Срок превью истёк'}`,
    uk: (n, u, forever, days) => `💻 <b>${esc(n)}</b>${u ? `\n🔗 ${u}\n${forever ? '♾ Розміщено назавжди' : `⏳ Превʼю працює ${pl('uk', days, 'days')} від створення`}` : '\n⌛ Термін превʼю минув'}`,
    en: (n, u, forever, days) => `💻 <b>${esc(n)}</b>${u ? `\n🔗 ${u}\n${forever ? '♾ Hosted forever' : `⏳ Preview lives ${pl('en', days, 'days')} after creation`}` : '\n⌛ The preview has expired'}`,
  },
  btn_edit_image: { ru: '✏️ Изменить эту картинку', uk: '✏️ Змінити цю картинку', en: '✏️ Edit this image' },
  edit_image_prompt: {
    ru: '✏️ Напишите, что изменить на картинке (например: «сделай фон синим»).',
    uk: '✏️ Напишіть, що змінити на картинці (наприклад: «зроби фон синім»).',
    en: '✏️ Tell me what to change in the image (e.g. "make the background blue").',
  },
  works_opened_project: {
    ru: (n) => `✏️ Проект <b>${esc(n)}</b> открыт. Напишите, что поправить, — я доработаю и пришлю новую версию.`,
    uk: (n) => `✏️ Проєкт <b>${esc(n)}</b> відкрито. Напишіть, що виправити, — я доопрацюю й надішлю нову версію.`,
    en: (n) => `✏️ Project <b>${esc(n)}</b> is open. Tell me what to change — I'll update it and send a new version.`,
  },
  works_no_memory: {
    ru: '⚠️ Этот проект слишком большой для доработки по сообщениям — опишите правки как новый проект.',
    uk: '⚠️ Цей проєкт завеликий для доопрацювання повідомленнями — опишіть правки як новий проєкт.',
    en: '⚠️ This project is too big to edit via messages — describe the changes as a new project.',
  },

  // ───── 🎁 Рефералы ─────
  invite: {
    ru: (link, n, b) => `🎁 <b>Приглашайте друзей — получайте бонусы</b>

За каждого друга, который начнёт пользоваться ботом:
<blockquote>Вам: 🎨 +${pl('ru', b.image, 'images')} и 💻 +${pl('ru', b.project, 'sites')}
Другу: 🎨 +${pl('ru', b.friendImage, 'images')} в подарок</blockquote>
Бонусы не сгорают и включаются, когда закончится дневной лимит.

🔗 Ваша ссылка:
<code>${link}</code>

👥 Уже пришло: <b>${pl('ru', n, 'friends')}</b>`,
    uk: (link, n, b) => `🎁 <b>Запрошуйте друзів — отримуйте бонуси</b>

За кожного друга, який почне користуватися ботом:
<blockquote>Вам: 🎨 +${pl('uk', b.image, 'images')} і 💻 +${pl('uk', b.project, 'sites')}
Другу: 🎨 +${pl('uk', b.friendImage, 'images')} у подарунок</blockquote>
Бонуси не згорають і вмикаються, коли закінчиться денний ліміт.

🔗 Ваше посилання:
<code>${link}</code>

👥 Вже прийшло: <b>${pl('uk', n, 'friends')}</b>`,
    en: (link, n, b) => `🎁 <b>Invite friends — get bonuses</b>

For every friend who starts using the bot:
<blockquote>You get: 🎨 +${pl('en', b.image, 'images')} and 💻 +${pl('en', b.project, 'sites')}
Your friend gets: 🎨 +${pl('en', b.friendImage, 'images')} as a gift</blockquote>
Bonuses never expire and kick in after your daily limit runs out.

🔗 Your link:
<code>${link}</code>

👥 Friends joined: <b>${n}</b>`,
  },
  btn_share: { ru: '📤 Поделиться ссылкой', uk: '📤 Поділитися посиланням', en: '📤 Share link' },
  share_text: {
    ru: (bot) => `Попробуй ${bot} — ИИ-помощник в Telegram: рисует картинки, делает сайты и презентации. По моей ссылке — бонусные картинки 🎁`,
    uk: (bot) => `Спробуй ${bot} — ШІ-помічник у Telegram: малює картинки, робить сайти й презентації. За моїм посиланням — бонусні картинки 🎁`,
    en: (bot) => `Try ${bot} — an AI assistant in Telegram that draws images and builds websites and presentations. Bonus images with my link 🎁`,
  },
  ref_reward: {
    ru: (b) => `🎉 По вашей ссылке пришёл друг! Начислено: 🎨 +${pl('ru', b.image, 'images')} и 💻 +${pl('ru', b.project, 'sites')}.`,
    uk: (b) => `🎉 За вашим посиланням прийшов друг! Нараховано: 🎨 +${pl('uk', b.image, 'images')} і 💻 +${pl('uk', b.project, 'sites')}.`,
    en: (b) => `🎉 A friend joined with your link! Credited: 🎨 +${pl('en', b.image, 'images')} and 💻 +${pl('en', b.project, 'sites')}.`,
  },
  ref_welcome: {
    ru: (b) => `🎁 Вы пришли по приглашению — дарю 🎨 +${pl('ru', b.friendImage, 'images')}!`,
    uk: (b) => `🎁 Ви прийшли за запрошенням — дарую 🎨 +${pl('uk', b.friendImage, 'images')}!`,
    en: (b) => `🎁 You joined via an invite — here are 🎨 +${pl('en', b.friendImage, 'images')} as a bonus!`,
  },

  // ───── Профиль бота ─────
  cmd_start: { ru: '🚀 Главное меню', uk: '🚀 Головне меню', en: '🚀 Main menu' },
  cmd_works: { ru: '📂 Мои работы', uk: '📂 Мої роботи', en: '📂 My works' },
  cmd_cabinet: { ru: '👤 Личный кабинет', uk: '👤 Особистий кабінет', en: '👤 My account' },
  cmd_invite: { ru: '🎁 Пригласить друга', uk: '🎁 Запросити друга', en: '🎁 Invite a friend' },
  cmd_shop: { ru: '⭐ VIP и пакеты', uk: '⭐ VIP і пакети', en: '⭐ VIP and packs' },
  cmd_new: { ru: '🧹 Новый диалог', uk: '🧹 Новий діалог', en: '🧹 New conversation' },
  cmd_help: { ru: '❓ Помощь', uk: '❓ Допомога', en: '❓ Help' },
  cmd_paysupport: { ru: '🛟 Поддержка по оплате', uk: '🛟 Підтримка з оплати', en: '🛟 Payment support' },
  bot_short: {
    ru: '⚡ ИИ нового поколения: ответы с интернетом, картинки, сайты, презентации и документы',
    uk: '⚡ ШІ нового покоління: відповіді з інтернетом, картинки, сайти, презентації та документи',
    en: '⚡ Next-gen AI: answers with web search, images, websites, presentations and documents',
  },
  bot_desc: {
    ru: (b) => `⚡ ${b} — персональный ИИ-помощник на передовых нейросетях последнего поколения.\n\n💬 Отвечает на любые вопросы и понимает фото и голос\n🎨 Рисует картинки по описанию\n🌐 Ищет свежую информацию в интернете\n💻 Делает сайты — со скриншотами и ссылкой-превью\n📄 Собирает презентации, Excel, Word и PDF\n🧐 Работы проверяет ИИ-критик перед отправкой\n⭐ Бесплатно каждый день, VIP — за звёзды\n\nНажми «Старт» и просто напиши, что нужно 👇`,
    uk: (b) => `⚡ ${b} — персональний ШІ-помічник на передових нейромережах останнього покоління.\n\n💬 Відповідає на будь-які питання й розуміє фото та голос\n🎨 Малює картинки за описом\n🌐 Шукає свіжу інформацію в інтернеті\n💻 Робить сайти — зі скриншотами й посиланням-превʼю\n📄 Збирає презентації, Excel, Word і PDF\n🧐 Роботи перевіряє ШІ-критик перед надсиланням\n⭐ Безкоштовно щодня, VIP — за зірки\n\nНатисни «Старт» і просто напиши, що потрібно 👇`,
    en: (b) => `⚡ ${b} — your personal AI assistant powered by the latest neural networks.\n\n💬 Answers any question and understands photos and voice\n🎨 Draws images from a description\n🌐 Searches the web for fresh information\n💻 Builds websites — with screenshots and a live preview link\n📄 Makes presentations, Excel, Word and PDF\n🧐 An AI critic checks the work before sending\n⭐ Free every day, VIP for Stars\n\nPress "Start" and just tell me what you need 👇`,
  },
};

/** Переводчик для языка: t('key', ...args). */
export function tr(lang) {
  const l = LANGS.includes(lang) ? lang : 'uk';
  return (key, ...args) => {
    const e = K[key];
    if (!e) return key;
    const v = e[l] ?? e.ru;
    return typeof v === 'function' ? v(...args) : v;
  };
}

/** Найти ключ кнопки главного меню по тексту на любом языке. */
const BTN_KEYS = ['btn_chat', 'btn_image', 'btn_project', 'btn_doc', 'btn_cabinet', 'btn_works', 'btn_help'];
export function menuKey(text) {
  for (const k of BTN_KEYS) for (const l of LANGS) if (K[k][l] === text) return k;
  // старые подписи кнопок (у кого ещё висит прежняя клавиатура)
  return text === '💻 Сайт / Код' ? 'btn_project' : null;
}

export function mainMenu(lang) {
  const t = tr(lang);
  return {
    keyboard: [
      [{ text: t('btn_chat') }, { text: t('btn_image') }],
      [{ text: t('btn_project') }, { text: t('btn_doc') }],
      [{ text: t('btn_works') }, { text: t('btn_cabinet') }],
    ],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: t('input_placeholder'),
  };
}
