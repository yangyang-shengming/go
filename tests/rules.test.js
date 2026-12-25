import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK, WHITE, PASS, Game, count, groupAt, parse, place } from '../rules.js';

const at = (size, r, c) => r * size + c;

test('中間四口氣，邊上三口，角落兩口', () => {
  const { cells, size } = parse(['x....', '.....', '..x..', '.....', '..x..']);
  assert.equal(groupAt(cells, size, 0).libs.length, 2);
  assert.equal(groupAt(cells, size, at(5, 2, 2)).libs.length, 4);
  assert.equal(groupAt(cells, size, at(5, 4, 2)).libs.length, 3);
});

test('沒有氣的一整隊一起拿掉', () => {
  const { cells, size } = parse(['oox..', 'xx...', '.....', '.....', '.....']);
  const full = parse(['oo...', 'xx...', '.....', '.....', '.....']);
  assert.equal(place(cells, size, 0, BLACK).reason, 'occupied');
  assert.deepEqual(place(full.cells, 5, 2, BLACK).captured.sort(), [0, 1]);
});

test('不能自殺，但是吃得掉就可以下', () => {
  const hole = parse(['.o...', 'o....', '.....', '.....', '.....']);
  assert.equal(place(hole.cells, 5, 0, BLACK).reason, 'suicide');
  const take = parse(['.ox..', 'ox...', 'x....', '.....', '.....']);
  assert.deepEqual(place(take.cells, 5, 0, BLACK).captured.sort(), [1, 5]);
});

test('打劫不能馬上搶回來，隔一手就可以', () => {
  const { cells } = parse(['.xo..', 'x.xo.', '.xo..', '.....', '.....']);
  const game = new Game({ size: 5, mode: 'area', cells, turn: WHITE });
  assert.equal(game.play(at(5, 1, 1)).captured.length, 1);
  assert.equal(game.test(at(5, 1, 2)).reason, 'repeat');
  game.play(at(5, 4, 4));
  game.play(at(5, 4, 0));
  assert.equal(game.play(at(5, 1, 2)).ok, true);
});

test('吃子棋吃到目標就結束，之後不能再下', () => {
  const { cells } = parse(['.o...', '.x...', '.....', '.....', '.....']);
  const game = new Game({ size: 5, target: 1, cells });
  game.play(0); game.play(24); game.play(2);
  assert.deepEqual(game.over, { winner: BLACK, by: 'capture' });
  assert.equal(game.play(12).reason, 'over');
  game.undo();
  assert.equal(game.over, null);
  assert.equal(game.turn, BLACK);
});

test('數子：棋子加上圍住的空點，雙方都碰得到的不算', () => {
  const { cells, size } = parse(['.xxo.', 'xxxoo', 'xx.oo', '.xxoo', 'xxxo.']);
  const total = count(cells, size);
  assert.deepEqual([total.sum[1], total.sum[2], total.land[0]], [14, 10, 1]);
});

test('兩邊都不下就結束，也可以反悔繼續下', () => {
  const game = new Game({ size: 5, mode: 'area', komi: 0 });
  game.play(12); game.play(PASS); game.play(PASS);
  assert.deepEqual([game.over.winner, game.over.black, game.over.white], [BLACK, 25, 0]);
  game.resume();
  assert.equal(game.play(7).ok, true);
  assert.equal(Game.from(game.options, game.moves).cells.join(''), game.cells.join(''));
});
