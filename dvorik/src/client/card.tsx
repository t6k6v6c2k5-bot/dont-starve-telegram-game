import { rank, suit, RANKS, isRed } from '../engine/cards';
export const SP = ['M50 6C58 28 92 42 92 66c0 14-10 23-22 23-7 0-12-3-16-8 1 8 4 13 9 17H37c5-4 8-9 9-17-4 5-9 8-16 8C18 89 8 80 8 66 8 42 42 28 50 6z', 'M50 92C32 74 8 58 8 34 8 20 18 10 30 10c9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 10 22 24 0 24-24 40-42 58z', 'M50 4c9 18 22 33 36 46-14 13-27 28-36 46-9-18-22-33-36-46C28 37 41 22 50 4z', 'M50 6c12 0 21 9 21 20 0 6-3 11-7 15 3-2 6-2 9-2 12 0 21 9 21 21s-9 21-21 21c-8 0-14-4-18-10 1 10 4 17 9 23H36c5-6 8-13 9-23-4 6-10 10-18 10C15 81 6 72 6 60s9-21 21-21c3 0 6 0 9 2-4-4-7-9-7-15C29 15 38 6 50 6z'];
export const Suit = ({ s, cls = '' }: { s: number; cls?: string }) => <svg class={'suit s' + s + ' ' + cls} viewBox="0 0 100 100" aria-hidden="true"><path d={SP[s]} /></svg>;
const G = '#e2a530', D = '#7a4a10';
/** Уборы: берет с пером у валета, диадема у дамы, корона у короля */
const HAT: Record<number, any> = {
  9: <><path d="M62 34C64 12 80 1 97 3c1 17-10 31-28 37z" fill="#fff3d6" stroke={D} stroke-width="2.5" /><path d="M66 37C72 24 80 14 92 8" fill="none" stroke={D} stroke-width="2" /><path d="M17 50C6 34 22 17 48 18c26 0 41 15 35 32z" fill="#1f6d76" stroke="#0e3d45" stroke-width="2.5" /><rect x="18" y="47" width="64" height="11" rx="5" fill={G} stroke={D} stroke-width="2.5" /></>,
  10: <><path d="M22 52C21 40 17 32 10 26c11 3 19 1 23-8 5 8 11 5 17-9 6 14 12 17 17 9 4 9 12 11 23 8-7 6-11 14-12 26z" fill={G} stroke={D} stroke-width="2.5" stroke-linejoin="round" /><rect x="20" y="48" width="60" height="9" rx="4.5" fill={G} stroke={D} stroke-width="2.5" />{[[10, 25], [33, 17], [50, 8], [67, 17], [90, 25]].map(([x, y]) => <circle cx={x} cy={y} r="5.5" fill="#fff3d6" stroke={D} stroke-width="2" />)}<path d="M50 28l6 8-6 8-6-8z" fill="#c8301c" stroke={D} stroke-width="1.5" /></>,
  11: <><path d="M19 50L10 13l23 16L50 4l17 25 23-16-9 37z" fill={G} stroke={D} stroke-width="2.5" stroke-linejoin="round" />{[[10, 12], [50, 5], [90, 12]].map(([x, y]) => <circle cx={x} cy={y} r="5" fill={G} stroke={D} stroke-width="2.5" />)}<rect x="17" y="46" width="66" height="13" rx="4" fill="#b32d1c" stroke={D} stroke-width="2.5" />{[31, 50, 69].map((x) => <circle cx={x} cy="52.5" r="3.4" fill="#ffd77a" />)}</>,
};
/** Лицо карты: у картинок масть в головном уборе */
export function Face({ c }: { c: number }) {
  const r = rank(c), s = suit(c), hat = HAT[r]; return <div class={'face ' + (isRed(c) ? 'red' : 'blk')}>
    <div class="ix"><b class={r === 8 ? 'ten' : ''}>{RANKS[r]}</b><Suit s={s} /></div>
    {hat ? <svg class="crt" viewBox="0 0 100 134" aria-hidden="true"><path d={SP[s]} transform="translate(5 42) scale(.9)" />{hat}</svg> : <div class={'mid' + (r === 12 ? ' ace' : '')}><Suit s={s} /></div>}
  </div>;
}
export const Back = () => <div class="back" />;
