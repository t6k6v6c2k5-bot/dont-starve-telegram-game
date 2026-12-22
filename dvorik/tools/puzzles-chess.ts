// Отбор шахматных задач из открытой базы Lichess (CC0). node ... <csv>
import { readFileSync, writeFileSync } from 'fs'; import { Game, PRESETS } from '../src/engine/game';
const rows = readFileSync(process.argv[2], 'utf8').split('\n').slice(1); const bins: Record<number, any[]> = {}; const TH: [string, string][] = [['mateIn1', 'Мат в 1 ход'], ['mateIn2', 'Мат в 2 хода'], ['mateIn3', 'Мат в 3 хода'], ['smotheredMate', 'Спёртый мат'], ['backRankMate', 'Мат на последнем ряду'], ['fork', 'Вилка'], ['pin', 'Связка'], ['skewer', 'Рентген'], ['discoveredAttack', 'Вскрытое нападение'], ['sacrifice', 'Жертва'], ['deflection', 'Отвлечение'], ['attraction', 'Завлечение'], ['trappedPiece', 'Поймайте фигуру'], ['promotion', 'Проведите пешку'], ['hangingPiece', 'Фигура без защиты'], ['endgame', 'Эндшпиль']]; const cnt: Record<string, number> = {};
for (const r of rows) {
  const [, fen, mv, rt, , pop, n, th] = r.split(','); const R = +rt, m = mv.split(' '); if (+pop < 94 || +n < 1500 || m.length > 8) continue; const b = Math.floor(R / 100); if (b < 5 || b > 23) continue; const l = (bins[b] ??= []); if (l.length >= 32) continue;
  const t = th.split(' '), name = TH.find(([k]) => t.includes(k)); if (!name) continue; const key = b + name[0]; if ((cnt[key] ?? 0) >= 5) continue;
  const g = new Game(PRESETS[0].rules, fen); if (!m.every((x) => g.move(x))) continue; cnt[key] = (cnt[key] ?? 0) + 1; l.push([fen, mv, R, name[1]]);
}
const o = Object.values(bins).flat().sort((a, b) => a[2] - b[2]); writeFileSync('src/engine/puzzles-chess.json', JSON.stringify(o)); console.log(o.length, Object.entries(bins).map(([k, v]) => k + ':' + v.length).join(' '));
