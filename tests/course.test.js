import test from 'node:test';
import assert from 'node:assert/strict';
import { allPuzzles, course } from '../course.js';
import { choices, explain, isRight, setup, transform } from '../puzzles.js';

test('八堂課，每堂四題', () => {
  assert.equal(course.length, 8);
  for (const lesson of course) assert.deepEqual(lesson.puzzles.map((p) => p.id), ['A', 'B', 'C', 'D'].map((k) => lesson.id + k));
});

for (const puzzle of allPuzzles) {
  test(`${puzzle.id} 的答案由棋規算，數量符合`, () => {
    const { answers, size } = setup(puzzle);
    const spots = answers.map((i) => (choices.has(puzzle.kind) ? i : [Math.floor(i / size), i % size].join(',')));
    assert.equal(answers.length, puzzle.expect, spots.join(' '));
    if (puzzle.options) assert.ok(puzzle.options.includes(answers[0]));
  });

  if (!choices.has(puzzle.kind) && puzzle.kind !== 'open') {
    test(`${puzzle.id} 每一個錯的位置都說得出原因`, () => {
      const { cells } = setup(puzzle);
      cells.forEach((_, i) => {
        if (isRight(puzzle, i)) return;
        const { text, reply } = explain(puzzle, i);
        assert.ok(text && !/undefined|null|再看一次題目/.test(text), text);
        assert.notEqual(reply, null, `${puzzle.id} 下在 ${i} 說會跑掉，卻找不到跑的位置`);
      });
    });
    test(`${puzzle.id} 轉方向和黑白對調以後，答案數量不變`, () => {
      for (const turn of [3, 5, 10, 15]) assert.equal(setup(transform(puzzle, turn)).answers.length, puzzle.expect);
    });
  }
}
