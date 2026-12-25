// 練不完的題目：讓兩個電腦下幾手，停在剛好有一個答案的地方。
import { BLACK, WHITE, Game, colorName, groups } from './rules.js';
import { choose, stateOf } from './robot.js';
import { setup } from './puzzles.js';

// 同一個種子每次都產生同一題。
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const drills = {
  capture: { name: '吃一口', lesson: 1, prompt: (me, you) => `${me}下在哪裡，可以吃掉${you}？`, hint: '一隊一隊數氣，找只剩一口氣的。', done: '最後一口氣堵住，就拿起來。' },
  danger: { name: '找危險', lesson: 3, prompt: (me) => `哪一隊${me}只剩一口氣？點那一隊的棋子。`, hint: '沿著每一隊的外圍走一圈。', done: '看到了就來得及救。' },
  escape: { name: '救一隊', lesson: 3, prompt: (me) => `有記號的${me}只剩一口氣。要下在哪裡救它？`, hint: '可以往空的地方接，也可以吃掉圍住它的棋。', done: '救到了。' },
  double: { name: '一箭雙鵰', lesson: 5, prompt: (me, you) => `${me}下在哪裡，可以同時威脅兩隊${you}？`, hint: '找一個兩隊都碰得到的點。', done: '對方只能救一隊。' },
};

export function make(kind, seed) {
  const random = dice(seed), drill = drills[kind];
  for (let round = 0; round < 60; round++) {
    const game = new Game({ size: 7, mode: 'capture', target: 99 });
    for (let k = 0; k < 26; k++) {
      const move = choose(stateOf(game), { level: 1 + (random() < 0.6), random });
      if (move < 0 || !game.play(move).ok) break;
      if (k < 9) continue;
      const puzzle = draft(kind, game, drill, seed);
      if (puzzle && setup(puzzle).answers.length === (kind === 'danger' ? puzzle.expect : 1)) return puzzle;
    }
  }
  return null;
}

function draft(kind, game, drill, seed) {
  const { size, cells, turn: color } = game, mine = groups(cells, size, color).filter((g) => g.libs.length === 1);
  if (kind === 'danger' && (mine.length !== 1 || groups(cells, size, color).length < 3)) return null;
  if (kind === 'escape' && mine.length !== 1) return null;
  const spot = (i) => [Math.floor(i / size), i % size];
  return {
    id: `${kind}-${seed}`, kind, color, expect: kind === 'danger' ? mine[0].stones.length : 1,
    prompt: drill.prompt(colorName(color), colorName(color === BLACK ? WHITE : BLACK)), hint: drill.hint, done: drill.done,
    board: Array.from({ length: size }, (_, r) => cells.slice(r * size, r * size + size).map((v) => '.xo'[v]).join('')),
    ...(kind === 'escape' && { mark: [spot(mine[0].stones[0])] }),
  };
}
