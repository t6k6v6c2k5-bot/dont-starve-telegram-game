import type { Rules } from './engine/game'; import type { TAct as Act, TRules, TView } from './engine/table';
export type Cat = 'chess' | 'checkers' | 'cards' | 'sea';
export const CATS: Cat[] = ['chess', 'checkers', 'cards', 'sea'];
export type AnyRules = Rules | TRules;
export const catOf = (r: AnyRules): Cat => (r.kind === 'chess' ? 'chess' : r.kind === 'checkers' ? 'checkers' : r.kind === 'sea' ? 'sea' : 'cards');
/** столик с тайной: карты или морской бой, у них общий порядок ходов на сервере */
export const isCards = (r: AnyRules): r is TRules => r.kind === 'durak' || r.kind === 'one' || r.kind === 'sea';
/** [минуты, добавка в секундах]; null = без часов */
export type TC = [number, number] | null;
export const TCS: TC[] = [[1, 0], [3, 2], [5, 3], [10, 5], [15, 10], null];
export const tcName = (t: TC) => (t ? `${t[0]}+${t[1]}` : 'Без часов');
export interface Stat { r: number; n: number; w: number; l: number; d: number; peak: number; place: number }
export interface Me { v?: string; id: string; name: string; photo: string; flag: string; tg: boolean; stats: Record<Cat, Stat>; season: { month: string; pts: number; place: number; today: number }; players: number; active: { id: string; rules: AnyRules; opp: string; mine: boolean; at?: number }[]; invite?: { id: string; name: string; rules: AnyRules } | null; pal?: { id: string; name: string; rules: AnyRules } | null }
export interface Seat { uid: string | null; name: string; photo: string; flag: string; r: number; bot?: number; on?: boolean; auto?: boolean }
export interface BoardMsg { t: 'board'; id: string; rules: Rules; start: number; tc: TC; rated: boolean; count?: boolean; seats: Seat[]; you: number; moves: string[]; clock: [number, number]; now: number; ticking: boolean; status: 'wait' | 'play' | 'over'; result: { winner: 1 | -1 | 0; reason: string } | null; draw: number; back: number; again: boolean[]; next: string | null; delta: number[] | null; gone: number[]; /** через сколько полуходов снова можно предложить ничью */ drawIn: number[] }
export interface CardMsg { t: 'cards'; id: string; rules: TRules; rated: boolean; count?: boolean; seats: Seat[]; you: number; host: boolean; idle?: { i: number; ms: number } | null; ack?: number; status: 'wait' | 'play' | 'over'; view: TView | null; left: number; ready: boolean[]; places: number[][] | null; again: boolean[]; next: string | null; delta: number[] | null }
export interface SeekInfo { id: string; name: string; photo: string; flag: string; r: number; rules: AnyRules; tc: TC; me?: boolean }
export type { Act };
export const LEAGUES: [number, string][] = [[0, 'Новичок двора'], [1150, 'Любитель'], [1300, 'Знаток'], [1450, 'Разрядник'], [1600, 'Кандидат'], [1800, 'Мастер'], [2000, 'Гроссмейстер']];
export const league = (r: number) => { let k = 0; LEAGUES.forEach(([m], i) => { if (r >= m) k = i; }); return k; };
export const FLAGS = 'RU UA BY KZ UZ GE AM AZ MD KG TJ TM LV LT EE PL DE FR ES IT PT GB US CA IL TR CZ RS BG RO FI SE NO NL AE TH CN JP KR IN BR AR MX'.split(' ');
export const flagOf = (c: string) => (/^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((x) => 127397 + x.charCodeAt(0))) : '');
export const REACTS = ['👍', '😄', '🔥', '🤔', '😱', '🤝'];
export const PHRASES = ['Привет!', 'Удачи!', 'Хороший ход', 'Ой…', 'Думай быстрее', 'Спасибо за игру'];
