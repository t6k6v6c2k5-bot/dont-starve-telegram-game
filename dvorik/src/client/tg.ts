// Telegram Mini App: SDK подключается только внутри Telegram
const inTg = /tgWebApp/.test(location.hash) || !!sessionStorage.getItem('tg') || !!(window as any).TelegramWebviewProxy;
export let W: any = null;
export async function initTg() {
  if (!inTg) return; sessionStorage.setItem('tg', '1');
  await new Promise<void>((ok) => { const s = document.createElement('script'); s.src = 'https://telegram.org/js/telegram-web-app.js'; s.onload = () => ok(); s.onerror = () => ok(); setTimeout(ok, 4000); document.head.appendChild(s); });
  W = (window as any).Telegram?.WebApp; if (!W?.initData) { W = null; return; } document.documentElement.classList.add('tg');
  try { W.ready(); W.expand(); W.setHeaderColor('#0b2a31'); W.setBackgroundColor('#0b2a31'); W.setBottomBarColor?.('#0b2a31'); W.disableVerticalSwipes?.(); } catch {}
  W.BackButton?.onClick(() => backCb?.());
}
let backCb: (() => void) | null = null;
export const setBack = (f: (() => void) | null) => { backCb = f; if (W?.BackButton) f ? W.BackButton.show() : W.BackButton.hide(); };
export const tgUser = () => W?.initDataUnsafe?.user; export const startParam = () => W?.initDataUnsafe?.start_param as string | undefined;
export const guard = (on: boolean) => { try { on ? W?.enableClosingConfirmation() : W?.disableClosingConfirmation(); } catch {} };
export function share(url: string, text: string) { if (W) W.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`); else if (navigator.share) navigator.share({ url, text }).catch(() => 0); else return copy(url); return Promise.resolve(false); }
export async function copy(s: string) { try { await navigator.clipboard.writeText(s); return true; } catch { return false; } }
export function buzz(k: 'tap' | 'move' | 'hit' | 'win' | 'lose' | 'bad') {
  if (!opts.haptic) return; const h = W?.HapticFeedback; try { if (h) k === 'tap' ? h.selectionChanged() : k === 'move' ? h.impactOccurred('light') : k === 'hit' ? h.impactOccurred('medium') : h.notificationOccurred(k === 'win' ? 'success' : k === 'lose' ? 'warning' : 'error'); else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(k === 'hit' ? 18 : k === 'win' ? [20, 40, 30] : 8); } catch {}
}
// ── настройки и локальные данные ──
export const load = <T>(k: string, d: T): T => { try { const v = localStorage.getItem('dv.' + k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const store = (k: string, v: any) => { try { v === null ? localStorage.removeItem('dv.' + k) : localStorage.setItem('dv.' + k, JSON.stringify(v)); } catch {} };
export const opts = { sound: true, haptic: true, theme: 'lak' as 'lak' | 'club' | 'more', coords: true, dots: true, speed: 1, ...load<any>('opts', {}) }; export const setOpt = (k: string, v: any) => { (opts as any)[k] = v; store('opts', opts); bump(); };
// ── крошечное хранилище ──
const subs = new Set<() => void>(); export const bump = () => subs.forEach((f) => f()); export const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
