// Единый интерфейс настольных игр поверх шахмат и шашек
import { Chess, type ChessRules, type Result, mFrom, mTo, mPromo, isCastle, isEp, isCap } from './chess';
import { Checkers, type CheckersRules, type CMove } from './checkers';
export type { ChessRules, CheckersRules, Result };
export type Rules = ChessRules | CheckersRules;
export type Color = 1 | -1;

export interface UMove { id: string; path: number[]; caps: number[]; promo: number; /** ладья при рокировке */ side?: [number, number]; king?: boolean; raw: any }

export const chessRules = (start: ChessRules['start'], goal: ChessRules['goal']): ChessRules => ({ kind: 'chess', start, goal });
const RUS: CheckersRules = { kind: 'checkers', size: 8, back: true, flying: true, must: true, max: false, promo: 'go', goal: 'win', first: 1 };
export interface Preset { id: string; name: string; short: string; about: string[]; rules: Rules }
export const PRESETS: Preset[] = [
  { id: 'classic', name: 'Классика', short: 'Поставьте мат королю', rules: chessRules('classic', 'mate'), about: ['Поставьте мат: король под ударом, и спастись нельзя.', 'Пат, троекратное повторение и 50 ходов без взятий и ходов пешек дают ничью.', 'Рокировка, взятие на проходе и превращение пешки работают по правилам ФИДЕ.'] },
  { id: 'fischer', name: 'Фишер', short: 'Случайная расстановка', rules: chessRules('fischer', 'mate'), about: ['Фигуры первого ряда стоят в одной из 960 случайных расстановок, одинаковой у обоих.', 'Король всегда между ладьями, слоны разного цвета.', 'После рокировки король и ладья встают на те же клетки, что и в классике.'] },
  { id: 'hill', name: 'Царь горы', short: 'Приведите короля в центр', rules: chessRules('classic', 'hill'), about: ['Победит тот, кто первым приведёт короля на d4, e4, d5 или e5.', 'Мат тоже выигрывает партию.', 'Ходить королём под удар по-прежнему нельзя.'] },
  { id: 'checks', name: 'Три шаха', short: 'Три шаха и победа', rules: chessRules('classic', 'checks'), about: ['Дайте сопернику три шаха за партию, и вы победили.', 'Мат тоже выигрывает партию.', 'Счётчик шахов виден рядом с именем игрока.'] },
  { id: 'antichess', name: 'Поддавки', short: 'Отдайте все фигуры', rules: chessRules('classic', 'lose'), about: ['Победит тот, кто первым отдаст все фигуры или останется без ходов.', 'Бить обязательно, если есть что.', 'Король здесь обычная фигура: шаха, мата и рокировки нет.'] },
  { id: 'russian', name: 'Русские', short: 'Как во дворе', rules: RUS, about: ['Бить обязательно, но из нескольких вариантов можно выбрать любой.', 'Простые ходят вперёд, а бьют и вперёд, и назад.', 'Дамка ходит на любое число клеток по диагонали.', 'Ничья: 15 ходов одними дамками без боя, три дамки против одной 5 ходов, позиция трижды.', 'Шашка, которая дошла до края во время боя, сразу бьёт дальше как дамка.'] },
  { id: 'inter', name: 'Международные', short: 'Доска 10 на 10', rules: { ...RUS, size: 10, max: true, promo: 'pass' }, about: ['Доска 10 на 10, по 20 шашек у каждого.', 'Простые бьют и вперёд, и назад, дамка ходит на любое число клеток.', 'Бить надо туда, где снимается больше всего шашек.', 'Шашка становится дамкой, только если закончила ход на последнем ряду.', 'Ничья: 25 ходов одними дамками без боя или позиция трижды.'] },
  { id: 'brazil', name: 'Бразильские', short: 'Бить большинство', rules: { ...RUS, max: true, promo: 'pass' }, about: ['Правила международных шашек на обычной доске 8 на 8.', 'Бить надо туда, где снимается больше всего шашек.', 'Шашка становится дамкой, только если закончила ход на последнем ряду.', 'Ничья: 20 ходов одними дамками без боя или позиция трижды.'] },
  { id: 'english', name: 'Английские', short: 'Короткая дамка', rules: { ...RUS, back: false, flying: false, promo: 'stop', first: -1 }, about: ['Простые ходят и бьют только вперёд.', 'Дамка ходит на одну клетку в любую сторону.', 'Шашка, ставшая дамкой во время боя, заканчивает ход.', 'Начинают чёрные. Бить обязательно, вариант можно выбрать.', 'Ничья: 40 ходов одними дамками без боя или позиция трижды.'] },
  { id: 'giveaway', name: 'Поддавки', short: 'Отдайте все шашки', rules: { ...RUS, goal: 'lose' }, about: ['Победит тот, кто первым отдаст все шашки или останется без ходов.', 'Бить обязательно, остальное как в русских шашках.'] },
];
export const presetsOf = (k: Rules['kind']) => PRESETS.filter((p) => p.rules.kind === k);
export const rulesKey = (r: Rules) => r.kind === 'chess' ? `c-${r.start}-${r.goal}` : `d-${r.size}-${+r.back}${+r.flying}${+r.must}${+r.max}-${r.promo}-${r.goal}-${r.first}`;
export const presetFor = (r: Rules) => PRESETS.find((p) => rulesKey(p.rules) === rulesKey(r));
const FULL: Record<string, string> = { classic: 'Шахматы, классика', fischer: 'Шахматы Фишера', hill: 'Шахматы, царь горы', checks: 'Шахматы, три шаха', antichess: 'Шахматные поддавки', russian: 'Русские шашки', inter: 'Международные шашки', brazil: 'Бразильские шашки', english: 'Английские шашки', giveaway: 'Шашечные поддавки' };
/** имя, понятное вне списка: «Русские шашки», а не «Русские» */
export const fullName = (r: Rules) => FULL[presetFor(r)?.id ?? ''] ?? (r.kind === 'chess' ? 'Шахматы, свои правила' : 'Шашки, свои правила');
export const rulesName = (r: Rules) => presetFor(r)?.name ?? 'Свои правила';

/** Проверка правил, пришедших по сети: возвращает чистый объект или null */
export function cleanRules(x: any): Rules | null {
  if (!x || typeof x !== 'object') return null;
  if (x.kind === 'chess') return ['classic', 'fischer'].includes(x.start) && ['mate', 'hill', 'checks', 'lose'].includes(x.goal) ? { kind: 'chess', start: x.start, goal: x.goal } : null;
  if (x.kind === 'checkers') {
    if (![8, 10].includes(x.size) || !['go', 'stop', 'pass'].includes(x.promo) || !['win', 'lose'].includes(x.goal)) return null;
    return { kind: 'checkers', size: x.size, back: !!x.back, flying: !!x.flying, must: !!x.must, max: !!x.max && !!x.must, promo: x.promo, goal: x.goal, first: x.first === -1 ? -1 : 1 };
  }
  return null;
}

export class Game {
  g: Chess | Checkers; moves: string[] = []; sans: string[] = []; log: UMove[] = [];
  init: Int8Array;
  private cache: UMove[] | null = null;
  constructor(public rules: Rules, public start: number | string = 518) {
    this.g = rules.kind === 'chess' ? new Chess(rules, typeof start === 'number' ? start : 518, typeof start === 'string' ? start : undefined) : new Checkers(rules, typeof start === 'string' ? start : undefined);
    this.init = Int8Array.from(this.g.b);
  }
  static from(rules: Rules, start: number | string, moves: string[]) { const g = new Game(rules, start); for (const m of moves) if (!g.move(m)) break; return g; }
  get size() { return this.g.size; }
  get turn(): Color { return this.g.stm; }
  get board() { return this.g.b; }
  get isChess() { return this.rules.kind === 'chess'; }
  legal(): UMove[] { return (this.cache ??= (this.g.legal() as any[]).map((m) => this.wrap(m))); }
  wrap(m: any): UMove {
    if (this.g instanceof Chess) {
      const f = mFrom(m), t = mTo(m), id = this.g.id(m), w = this.g.stm > 0;
      if (isCastle(m)) { const b = w ? 56 : 0, ks = t > f; return { id, path: [f, b + (ks ? 6 : 2)], caps: [], promo: 0, side: [t, b + (ks ? 5 : 3)], raw: m }; }
      return { id, path: [f, t], caps: isEp(m) ? [t + (w ? 8 : -8)] : isCap(m) ? [t] : [], promo: mPromo(m), raw: m };
    }
    const c = m as CMove; return { id: this.g.id(c), path: c.path, caps: c.caps, promo: 0, king: c.king, raw: c };
  }
  move(id: string): UMove | null {
    const m = this.legal().find((x) => x.id === id); if (!m) return null;
    this.sans.push(this.g.san(m.raw)); this.g.play(m.raw); this.moves.push(id); this.log.push(m); this.cache = null; return m;
  }
  undo() { if (!this.moves.length) return; this.g.undo(); this.moves.pop(); this.sans.pop(); this.log.pop(); this.cache = null; }
  result(): Result { return this.g.result(); }
  inCheck() { return this.g instanceof Chess && this.g.inCheck(); }
  kingSq(c: Color) { return this.g instanceof Chess ? this.g.ksq[c > 0 ? 0 : 1] : -1; }
  /** через сколько ходов ничья, если никто не побьёт и не двинет простую; null, пока далеко */
  drawIn(): number | null { const n = this.g instanceof Chess ? 100 - this.g.half : this.g.drawLeft(); return n !== null && n <= 12 && n > 0 ? Math.ceil(n / 2) : null; }
  canWin(c: Color) { return this.g.canWin(c); }
}
export const REASONS: Record<string, string> = {
  mate: 'мат', hill: 'король в центре', checks: 'три шаха', gaveall: 'все фигуры отданы', stalemate: 'пат', material: 'фигур не хватает для мата', fifty: '50 ходов без взятий', repetition: 'повторение позиции',
  allcaptured: 'все шашки сняты', blocked: 'ходов не осталось', quiet: 'долго ходили только дамками', few: 'слишком мало шашек для победы', road: 'дамка держит большую дорогу',
  resign: 'соперник сдался', time: 'время вышло', agreed: 'по соглашению', left: 'соперник ушёл', aborted: 'партия не началась', timedraw: 'время вышло, но выиграть нечем',
};
