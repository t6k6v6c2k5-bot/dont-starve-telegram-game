import { opts } from './tg';
// Звук синтезируется: дерево о дерево, карты, колокольчик. Файлы не грузим
let ac: AudioContext | null = null, nb: AudioBuffer | null = null;
export const unlock = () => { if (!ac) try { ac = new AudioContext(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch {} if (ac?.state === 'suspended') ac.resume(); };
function knock(at: number, f: number, v: number, len = .07) { const t = ac!.currentTime + at, o = ac!.createOscillator(), g = ac!.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + .02); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(ac!.destination); o.start(t); o.stop(t + len); hiss(at, f * 9, v * .5, .018, 1.2); }
function hiss(at: number, f: number, v: number, len: number, q = .8) { const t = ac!.currentTime + at, s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), g = ac!.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(b).connect(g).connect(ac!.destination); s.start(t, Math.random() * .5, len + .02); }
function bell(at: number, f: number, v: number, len = .7) { for (const [m, a] of [[1, 1], [2.76, .35], [5.4, .12]]) { const t = ac!.currentTime + at, o = ac!.createOscillator(), g = ac!.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(v * a, t); g.gain.exponentialRampToValueAtTime(.0004, t + len / m); o.connect(g).connect(ac!.destination); o.start(t); o.stop(t + len); } }
export type Snd = 'move' | 'cap' | 'check' | 'king' | 'win' | 'lose' | 'draw' | 'start' | 'tick' | 'card' | 'deal' | 'sweep' | 'bad' | 'good' | 'tap' | 'shot' | 'splash' | 'boom' | 'sink';
export function play(n: Snd, at = 0) {
  if (!opts.sound || !ac || !nb) return; try { switch (n) {
    case 'move': knock(at, 190, .5); break; case 'cap': knock(at, 240, .55, .06); knock(at + .055, 150, .5, .1); break; case 'check': knock(at, 200, .4); bell(at + .03, 740, .12, .5); break;
    case 'king': bell(at, 660, .14); bell(at + .09, 880, .14); bell(at + .18, 1320, .1); break; case 'win': [523, 659, 784, 1047].forEach((f, i) => bell(at + i * .11, f, .16, 1)); break; case 'lose': [392, 330, 262].forEach((f, i) => bell(at + i * .16, f, .13, .9)); break; case 'draw': bell(at, 440, .12); bell(at + .15, 440, .1); break;
    case 'start': knock(at, 160, .4); knock(at + .1, 210, .4); break; case 'tick': hiss(at, 3200, .12, .02, 3); break; case 'tap': hiss(at, 1800, .06, .015, 2); break;
    case 'shot': knock(at, 70, .5, .16); hiss(at, 500, .3, .16, .5); break; case 'splash': hiss(at, 900, .32, .34, .5); hiss(at + .07, 2400, .14, .3, .6); break; case 'boom': knock(at, 52, .8, .3); hiss(at, 320, .6, .42, .4); hiss(at + .03, 1900, .16, .2, .6); break;
    case 'sink': knock(at, 46, .8, .4); hiss(at, 260, .6, .7, .4); knock(at + .2, 60, .5, .3); hiss(at + .45, 700, .25, .9, .5); bell(at + .15, 392, .1, 1.1); break;
    case 'card': hiss(at, 2600, .28, .05); knock(at + .035, 260, .12, .03); break; case 'deal': hiss(at, 3400, .16, .06); break; case 'sweep': hiss(at, 1500, .2, .22, .5); break; case 'bad': knock(at, 110, .4, .14); break; case 'good': bell(at, 988, .12, .4); break;
  } } catch {}
}
