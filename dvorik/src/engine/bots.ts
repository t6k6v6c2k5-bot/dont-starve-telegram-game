import { type Game } from './game';
import { think, MATE } from './search';
export interface Bot { id: number; name: string; title: string; piece: string; hue: string; depth: number; ms: number; noise: number; slip: number; pts: number; say: { hi: string[]; cap: string[]; ouch: string[]; win: string[]; lose: string[]; think: string[] } }
// Жители двора: от первоклассника до гроссмейстера
export const BOTS: Bot[] = [
  { id: 1, name: 'Тимка', title: 'Первоклассник', piece: 'wp', hue: '#E9B44C', depth: 1, ms: 200, noise: 260, slip: .5, pts: 2, say: { hi: ['Чур я первый! А, это ты ходишь?', 'Мне дед показал, как ходить'], cap: ['Съел! Съел!', 'Ам!'], ouch: ['Эй, так нечестно!', 'Верни, я не видел'], win: ['Ма-а-ам, я выиграл!'], lose: ['Ещё раз! Ещё раз!'], think: ['А как эта ходит?'] } },
  { id: 2, name: 'Тётя Рая', title: 'С третьего этажа', piece: 'wm', hue: '#D98C7A', depth: 2, ms: 300, noise: 150, slip: .28, pts: 4, say: { hi: ['Одну партию, у меня суп на плите', 'Садись, только быстро'], cap: ['Это я забираю', 'Не зевай, милок'], ouch: ['Ой, а я и не заметила', 'Вот ведь глазастый'], win: ['Ну всё, пошла суп мешать'], lose: ['Это всё из-за супа'], think: ['Так, что тут у нас'] } },
  { id: 3, name: 'Дядя Гриша', title: 'Хозяин скамейки', piece: 'br', hue: '#7FA08A', depth: 2, ms: 400, noise: 70, slip: .14, pts: 6, say: { hi: ['Я за этим столом с восемьдесят второго', 'Ну, показывай, чему научился'], cap: ['Вот так во дворе и играют', 'Беру не глядя'], ouch: ['Хитро', 'Это я тебе подарил'], win: ['Приходи завтра, подучу'], lose: ['Солнце в глаза светило'], think: ['Погоди, закурю мысль'] } },
  { id: 4, name: 'Лёва', title: 'Студент', piece: 'wn', hue: '#6FA8C7', depth: 3, ms: 600, noise: 45, slip: .06, pts: 9, say: { hi: ['Я тут видео одно посмотрел…', 'Между парами успеем'], cap: ['Как в том видео', 'Минус одна'], ouch: ['Этого в видео не было', 'Интересно…'], win: ['Зачёт!'], lose: ['Пересдача будет?'], think: ['Считаю варианты'] } },
  { id: 5, name: 'Нина Львовна', title: 'Тренер кружка', piece: 'wb', hue: '#B493C9', depth: 4, ms: 900, noise: 22, slip: .02, pts: 13, say: { hi: ['Спину прямо, руки со стола', 'Думаем, потом ходим'], cap: ['Запоминай этот приём', 'Невнимательность'], ouch: ['Верно увидел', 'Хорошо, хорошо'], win: ['Разберём ошибки?'], lose: ['Горжусь тобой'], think: ['Не торопимся'] } },
  { id: 6, name: 'Марк', title: 'Кандидат в мастера', piece: 'bn', hue: '#C77B55', depth: 6, ms: 1100, noise: 9, slip: 0, pts: 18, say: { hi: ['Без форы, договорились?', 'Блиц или жизнь'], cap: ['По плану', 'Ожидаемо'], ouch: ['Не по плану', 'Сильно'], win: ['Техника'], lose: ['Реванш. Сейчас'], think: ['Так-так'] } },
  { id: 7, name: 'Вера', title: 'Мастер спорта', piece: 'wq', hue: '#E0A33E', depth: 10, ms: 1500, noise: 0, slip: 0, pts: 24, say: { hi: ['Играем всерьёз', 'Удачи'], cap: ['Спасибо', 'Это было лишним'], ouch: ['Красиво', 'Признаю'], win: ['Хорошая партия'], lose: ['Браво'], think: ['Хм'] } },
  { id: 8, name: 'Савелий Маркович', title: 'Гроссмейстер на пенсии', piece: 'bk', hue: '#8FB7A6', depth: 40, ms: 3000, noise: 0, slip: 0, pts: 30, say: { hi: ['В семьдесят шестом я так обыграл чемпиона', 'Прошу'], cap: ['Молодость, молодость', 'Благодарю покорно'], ouch: ['О! Давно такого не видел', 'Недурно'], win: ['Опыт, дорогой мой'], lose: ['Снимаю шляпу'], think: ['Любопытная позиция'] } },
];
export const botById = (id: number) => BOTS.find((b) => b.id === id) ?? BOTS[2];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** против голого короля даже слабый бот доводит партию до мата */
const bare = (g: Game) => { if (!g.isChess || (g.rules as any).goal !== 'mate') return false; let foe = 0, big = 0; for (const p of g.board) { if (p * g.turn < 0) foe++; else if (Math.abs(p) >= 4 && Math.abs(p) < 6) big++; } return foe === 1 && big > 0; };
export function botMove(game: Game, b: Bot): string | null {
  const l = game.legal(); if (!l.length) return null; if (l.length === 1) return l[0].id;
  // в дебюте добавляем разнообразия даже сильным
  const early = game.moves.length < 6 ? 14 : 0, fin = bare(game), noise = fin ? 0 : Math.max(b.noise, early);
  const f = think(game, { depth: fin ? Math.max(7, b.depth) : b.depth + (game.isChess ? 0 : b.id > 2 ? 2 : 0), ms: fin ? Math.max(500, b.ms) : b.ms }, noise > 0); if (!f) return null;
  if (!noise) return f.id;
  // самые младшие могут не заметить победу в один ход
  if (b.id < 3 && f.score > MATE - 10 && Math.random() < .5) { const ok = f.lines.filter((x) => x.score < MATE - 10); if (ok.length) return ok[Math.random() * Math.min(4, ok.length) | 0].id; }
  if (Math.random() < b.slip) { const ok = f.lines.filter((x) => x.score > f.score - 420 && x.score > -MATE + 300); if (ok.length) return ok[Math.random() * ok.length | 0].id; }
  let best = f.id, bs = -1e9; for (const x of f.lines) { const s = Math.max(-3000, Math.min(3000, x.score)) + gauss() * noise; if (s > bs) { bs = s; best = x.id; } }
  return best;
}
