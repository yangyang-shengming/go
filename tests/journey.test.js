import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, count, groups } from '../rules.js';
import { finale, stretches } from '../journey.js';
import { course } from '../course.js';

test('第零章的那盤棋每一手都合規則，結果和羊羊老師說的一樣', () => {
  const game = Game.from({ size: finale.size, mode: 'area' }, finale.moves), { sum, land } = count(game.cells, finale.size);
  assert.deepEqual([sum[1], sum[2]], [finale.black, finale.white]);
  assert.ok(sum[1] > sum[2], '黑棋贏');
  assert.equal(land[0], 0, '沒有還沒分清楚的空點');
  assert.ok(groups(game.cells, finale.size).every((g) => g.libs.length > 1), '沒有快被吃掉的棋子');
});
test('說得出為什麼的那一手，是黑棋吃掉一隊', () => {
  const game = Game.from({ size: finale.size, mode: 'area' }, finale.moves.slice(0, finale.key - 1));
  assert.equal(game.turn, 1);
  assert.equal(game.play(finale.moves[finale.key - 1]).captured.length, finale.taken);
});
test('三段路剛好走完八堂課', () => {
  assert.deepEqual(stretches.flatMap((s) => s.lessons), course.map((l) => l.id));
});
