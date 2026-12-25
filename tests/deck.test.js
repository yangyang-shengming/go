import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../course.js';
import { guide } from '../teacher/guide.js';
import { promises, stories } from '../teacher/stories.js';
import { fit, grouping, limits, makeDeck, sentences } from '../teacher/deck.js';

const total = (deck, ...keys) => deck.filter((s) => !keys.length || keys.includes(s.key)).reduce((sum, s) => sum + s.minutes, 0);

test('不管上多久、幾個孩子，每一段加起來剛好是上課時間', () => {
  for (const { id } of course) for (let minutes = limits.minutes[0]; minutes <= limits.minutes[1]; minutes++) for (const kids of [1, 2, 3, 7, 12, 25, 30]) {
    const deck = makeDeck({ id, minutes, kids }), where = `第 ${id} 堂 ${minutes} 分鐘 ${kids} 人`;
    assert.equal(total(deck), minutes, where);
    assert.ok(deck.every((s) => Number.isInteger(s.minutes) && s.minutes >= 2 && s.title && s.how && !/undefined/.test(s.title + s.how)), where);
    assert.ok(total(deck, 'play') >= minutes / 3, `${where}：下棋至少三分之一`);
    assert.equal(deck.at(-1).key, 'close', where);
    assert.ok(deck.filter((s) => s.key === 'play').every((s) => s.name && s.note), where);
  }
});
test('第一堂一定先認識大家、說好約定，再說故事', () => {
  for (const minutes of [40, 60, 90, 120]) assert.deepEqual(makeDeck({ id: 1, minutes, kids: 12 }).slice(0, 2).map((s) => s.key), ['greet', 'story']);
  for (const { id } of course.slice(1)) assert.deepEqual(makeDeck({ id, minutes: 60, kids: 12 }).slice(0, 2).map((s) => s.key), ['recap', 'story']);
  assert.ok(promises.length >= 3);
});
test('90 分鐘的故事比 60 分鐘多，中間也有休息', () => {
  for (const { id } of course) {
    const [short, long] = [60, 90].map((minutes) => makeDeck({ id, minutes, kids: 12 }));
    assert.ok(total(long, 'story', 'old') > total(short, 'story', 'old'));
    assert.ok(long.some((s) => s.key === 'rest') && !short.some((s) => s.key === 'rest'));
  }
});
test('分組：單數有小裁判，人數不同，回答的方法也不同', () => {
  assert.deepEqual([1, 2, 5, 12, 13].map((n) => grouping(n).pairs), [1, 1, 2, 6, 6]);
  assert.match(grouping(5).pair, /小裁判/);
  assert.equal(new Set([4, 12, 24].map((n) => grouping(n).answer)).size, 3);
});
test('亂填的數字會變回合理的範圍', () => {
  assert.deepEqual([fit('90', limits.minutes, 60), fit('', limits.minutes, 60), fit('999', limits.minutes, 60), fit('x', limits.kids, 12), fit(undefined, limits.kids, 12), fit(0, limits.kids, 12)], [90, 60, 120, 12, 12, 1]);
});
test('每堂都有開場故事，最後一句是問題', () => {
  for (const { id } of course) {
    const { title, beats } = stories[id];
    assert.ok(title && beats.length >= 4, id);
    assert.match(beats.at(-1)[0], /？$/);
    for (const [text, { zoom, stones }] of beats) {
      assert.ok(text.length <= 26, text);
      assert.equal(new Set(stones.map(([x, y]) => `${x},${y}`)).size, stones.length, `${text} 有兩顆棋疊在一起`);
      assert.ok(stones.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= zoom / 2 + .1), `${text} 有棋子在畫面外`);
    }
  }
});
test('拆成一句一句以後，一個字都沒少', () => {
  for (const { id } of course) for (const text of [guide[id].story.text, ...guide[id].open]) assert.equal(sentences(text).join(''), text);
});
