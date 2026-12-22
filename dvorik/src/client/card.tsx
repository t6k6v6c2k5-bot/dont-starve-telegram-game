import { rank, suit, RANKS, isRed } from '../engine/cards';
export const SP = ['M50 6C58 28 92 42 92 66c0 14-10 23-22 23-7 0-12-3-16-8 1 8 4 13 9 17H37c5-4 8-9 9-17-4 5-9 8-16 8C18 89 8 80 8 66 8 42 42 28 50 6z', 'M50 92C32 74 8 58 8 34 8 20 18 10 30 10c9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 10 22 24 0 24-24 40-42 58z', 'M50 4c9 18 22 33 36 46-14 13-27 28-36 46-9-18-22-33-36-46C28 37 41 22 50 4z', 'M50 6c12 0 21 9 21 20 0 6-3 11-7 15 3-2 6-2 9-2 12 0 21 9 21 21s-9 21-21 21c-8 0-14-4-18-10 1 10 4 17 9 23H36c5-6 8-13 9-23-4 6-10 10-18 10C15 81 6 72 6 60s9-21 21-21c3 0 6 0 9 2-4-4-7-9-7-15C29 15 38 6 50 6z'];
export const Suit = ({ s, cls = '' }: { s: number; cls?: string }) => <svg class={'suit s' + s + ' ' + cls} viewBox="0 0 100 100" aria-hidden="true"><path d={SP[s]} /></svg>;
const ART: Record<number, string> = { 9: 'n', 10: 'q', 11: 'k' };
/** Лицо карты: валет — конь, дама — ферзь, король — король из лакового набора */
export function Face({ c }: { c: number }) {
  const r = rank(c), s = suit(c), art = ART[r]; return <div class={'face ' + (isRed(c) ? 'red' : 'blk')}>
    <div class="ix"><b class={r === 8 ? 'ten' : ''}>{RANKS[r]}</b><Suit s={s} /></div>
    {art ? <div class="art"><Suit s={s} cls="ghost" /><img src={`/img/${isRed(c) ? 'r' : 'b'}${art}.webp`} alt="" draggable={false} /></div> : <div class={'mid' + (r === 12 ? ' ace' : '')}><Suit s={s} /></div>}
  </div>;
}
export const Back = () => <div class="back" />;
