// Игры за столиком с ходами по очереди и тайной: карты и морской бой. Сервер работает с ними одинаково
import { cardActs, cardBot, cardDo, cardKey, cardName, cardOver, cardPlaces, type CardRules, type Cards, cardView, type CardView, cardWait, cleanCards, newCards, type Act, type Rand } from './cards';
import { cleanSea, newSea, type Sea, seaActs, type SeaAct, seaBot, seaDo, seaName, seaPlaces, type SeaRules, seaView, type SeaView, seaWait } from './sea';
export type TRules = CardRules | SeaRules; export type TState = Cards | Sea; export type TAct = Act | SeaAct; export type TView = CardView | SeaView;
export const isSea = (r: { kind: string }): r is SeaRules => r.kind === 'sea';
export const tNew = (r: TRules, rnd: Rand): TState => (isSea(r) ? newSea(r, rnd) : newCards(r, rnd));
export const tActs = (s: TState, i: number): TAct[] => (s.kind === 'sea' ? seaActs(s, i) : cardActs(s, i));
export const tDo = (s: TState, i: number, a: TAct): boolean => (s.kind === 'sea' ? seaDo(s, i, a as SeaAct) : cardDo(s, i, a as Act));
export const tWait = (s: TState) => (s.kind === 'sea' ? seaWait(s) : cardWait(s));
export const tOver = (s: TState) => (s.kind === 'sea' ? s.phase === 'over' : cardOver(s));
export const tPlaces = (s: TState) => (s.kind === 'sea' ? seaPlaces(s) : cardPlaces(s));
export const tView = (s: TState, me: number): TView => (s.kind === 'sea' ? seaView(s, me) : cardView(s, me));
export const tBot = (s: TState, i: number, skill: number): TAct | null => (s.kind === 'sea' ? seaBot(s, i, skill) : cardBot(s, i, skill));
export const cleanT = (x: any): TRules | null => cleanSea(x) ?? cleanCards(x);
export const tKey = (r: TRules) => (isSea(r) ? `s-${r.mode}` : cardKey(r)); export const tName = (r: TRules) => (isSea(r) ? seaName(r) : cardName(r));
