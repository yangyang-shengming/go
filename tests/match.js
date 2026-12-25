import assert from 'node:assert/strict';
import { BLACK, WHITE, Game } from '../rules.js';
import { choose, stateOf } from '../robot.js';
import { dice } from '../makers.js';

// 兩個電腦下一盤，一定要下得完。
export function match(options, black, white, seed, rounds = 150) {
  const game = new Game(options), random = dice(seed);
  while (!game.over && game.moves.length < 400) {
    const move = choose(stateOf(game), { level: game.turn === BLACK ? black : white, random, rounds, time: 60000 });
    assert.equal(game.play(move).ok, true, '電腦下了不能下的地方');
  }
  assert.ok(game.over, '這盤棋沒有結束');
  return game;
}

export const wins = (options, strong, weak, total, rounds) => {
  let n = 0;
  for (let seed = 1; seed <= total; seed++) {
    const first = seed % 2, game = match(options, first ? strong : weak, first ? weak : strong, seed * 7, rounds);
    n += game.over.winner === (first ? BLACK : WHITE);
  }
  return n / total;
};
