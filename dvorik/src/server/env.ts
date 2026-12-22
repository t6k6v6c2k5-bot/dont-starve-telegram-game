import type { Hub } from './hub'; import type { Room } from './room';
export interface Env { HUB: DurableObjectNamespace<Hub>; ROOM: DurableObjectNamespace<Room>; BOT_TOKEN?: string; PUBLIC_ORIGIN?: string; RL?: { limit(o: { key: string }): Promise<{ success: boolean }> } }
export const hub = (e: Env) => e.HUB.get(e.HUB.idFromName('main'));
export const room = (e: Env, id: string) => e.ROOM.get(e.ROOM.idFromName(id));
export const newId = (n = 10) => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % 32]).join(''); };
export const isRoomId = (s: any) => typeof s === 'string' && /^[a-z0-9]{10}$/.test(s);
const te = new TextEncoder();
export async function hmac(key: string | ArrayBuffer, msg: string) { const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? te.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return crypto.subtle.sign('HMAC', k, te.encode(msg)); }
export const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export function safeEq(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
