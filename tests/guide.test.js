import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../course.js';
import { guide } from '../teacher/guide.js';
import { groupAt, parse, place } from '../rules.js';

for (const lesson of course) {
  const item = guide[lesson.id];
  test(`第 ${lesson.id} 堂備課稿齊全，時間加起來是 60 和 90 分鐘`, () => {
    for (const key of ['line', 'prepare', 'demos', 'open', 'ask', 'slip', 'stuck', 'plan', 'close', 'story']) assert.ok(item[key]?.length || item[key]?.title, key);
    assert.deepEqual([0, 1].map((k) => item.plan.reduce((sum, row) => sum + row.time[k], 0)), [60, 90]);
    assert.ok(item.story.source && item.story.kind);
  });
  test(`第 ${lesson.id} 堂的示範，每一手都合規則`, () => {
    for (const demo of item.demos) {
      const { size, cells: start } = parse(demo.board);
      for (const [r, c] of demo.libs ?? []) assert.ok(groupAt(start, size, r * size + c).stones.length, demo.title + ' 沒有這顆棋');
      let cells = start;
      for (const move of demo.moves ?? []) {
        if (!move) continue;
        const next = place(cells, size, move[1] * size + move[2], move[0]);
        assert.ok(next.ok, `${demo.title} 的 ${move} 不能下`);
        cells = next.cells;
      }
      demo.left = [start, cells].map((b) => b.filter(Boolean).length);
    }
  });
}

test('示範的結果和講稿說的一樣', () => {
  const end = (id, k) => { const { size, cells } = parse(guide[id].demos[k].board); return guide[id].demos[k].moves.filter(Boolean).reduce((b, [color, r, c]) => { const n = place(b.cells, size, r * size + c, color); return { cells: n.cells, taken: [...b.taken, n.captured.length] }; }, { cells, taken: [] }).taken; };
  assert.deepEqual(end(1, 2), [1]);
  assert.equal(end(3, 2).at(-1), 2, '往牆邊跑，兩顆一起被吃');
  assert.deepEqual(end(4, 1), [1]);
  assert.deepEqual(end(4, 2), [1, 0, 0, 1]);
  assert.equal(end(5, 0).at(-1), 1, '雙叫吃吃到一顆');
  assert.equal(end(5, 1).at(-1), 6, '征子一次吃光');
  assert.equal(end(5, 2).at(-1), 3, '門吃吃到三顆');
  assert.equal(end(6, 0)[0], 3, '一個眼會被吃掉');
  assert.equal(end(6, 2)[0], 2, '假眼吃到兩顆');
  assert.equal(end(7, 2)[0], 1);
  assert.equal(end(8, 1).at(-1), 2, '黑棋被吃掉');
});
