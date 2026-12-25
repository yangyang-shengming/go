import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK, WHITE, PASS, Game, parse } from '../rules.js';
import { choose, lostStones, stateOf } from '../robot.js';
import { match } from './match.js';
import { dice, drills, make } from '../makers.js';
import { setup } from '../puzzles.js';

test('大石頭和老石頭看得到馬上能贏的一手', () => {
  const { cells } = parse(['.o...', '.....', '..x..', '..ox.', '..x..'].map((r, i) => (i === 3 ? '.xo..' : r)));
  for (const level of [2, 3]) assert.equal(choose(stateOf(new Game({ size: 5, cells })), { level, random: dice(1), rounds: 50 }), 18);
});

for (const [name, options] of [['先吃一顆', { size: 7 }], ['先吃三顆', { size: 7, target: 3 }], ['數棋子', { size: 7, mode: 'stones' }], ['棋子加空點', { size: 9, mode: 'area', komi: 7 }]]) {
  test(`${name}：每一級都下得完，不會下在不能下的地方`, () => {
    for (let seed = 1; seed <= 3; seed++) { match(options, 1, 2, seed); match(options, 3, 1, seed, 40); }
  });
}

test('數棋子以前，找得到留在對方地盤裡的棋', () => {
  const { cells, size } = parse(['.x.xo..', 'x.xxo..', '.xoxo..', 'x..xo..', '.x.xo..', 'x.xxo..', '.xxxo..']);
  assert.deepEqual(lostStones({ size, cells, turn: BLACK }, dice(3)), [16]);
});

test('對方不下、自己又領先，就跟著停', () => {
  const { cells } = parse(['...xo..', '...xo..', '...xo..', '...xo..', '...xo..', '...xo..', '...xo..']);
  const game = new Game({ size: 7, mode: 'area', cells, turn: WHITE });
  game.play(PASS);
  assert.equal(choose(stateOf(game), { level: 2, random: dice(2) }), PASS);
});

test('無限題：每一種都出得來，而且答案唯一', () => {
  for (const kind of Object.keys(drills)) {
    let made = 0, slowest = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const from = performance.now(), puzzle = make(kind, seed);
      slowest = Math.max(slowest, performance.now() - from);
      if (!puzzle) continue;
      made++;
      assert.equal(setup(puzzle).answers.length, puzzle.expect);
      assert.deepEqual(make(kind, seed).board, puzzle.board);
    }
    console.log(kind, `${made}/12`, `最慢 ${Math.round(slowest)}ms`);
    assert.ok(made >= 10, `${kind} 只出了 ${made} 題`);
  }
});
