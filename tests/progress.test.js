import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../course.js';
import { addGame, clean, lessonDone, merge, nextPuzzle, report, solveDrill, solvePuzzle } from '../progress.js';
import { fromSgf, toSgf } from '../sgf.js';
import { PASS } from '../rules.js';

const fresh = () => clean({ version: 1 });
const game = (id, notes = {}) => ({ id, at: '2026-12-25T10:00', size: 7, mode: 'capture', target: 1, moves: [24, 25], notes });

test('做完的題目會記下來，也知道下一題是哪一題', () => {
  const data = fresh();
  solvePuzzle(data, '1A', { misses: 2 }, '2026-12-25');
  assert.equal(lessonDone(data, course[0]), 1);
  assert.equal(nextPuzzle(data, course).puzzle.id, '1B');
  assert.deepEqual(data.days['2026-12-25'], { puzzles: 1 });
});

test('壞掉或別人的檔案不會被當成紀錄', () => {
  assert.equal(clean(null), null);
  assert.equal(clean({ version: 9 }), null);
  assert.equal(clean({ version: 1, games: [{ id: 'a', size: 7, mode: 'capture', moves: [999] }, game('b')] }).games.length, 1);
});

test('合併兩份紀錄不會重複算對局', () => {
  const a = fresh(), b = fresh();
  addGame(a, game('1')); addGame(b, game('1')); addGame(b, game('2'));
  assert.deepEqual(merge(a, b).games.map((g) => g.id).sort(), ['1', '2']);
});

test('給老師看的文字有七天內的數字和寫下的一手', () => {
  const data = fresh();
  solvePuzzle(data, '1A', { misses: 3 }, '2026-12-24');
  solveDrill(data, 'capture', '2026-12-10');
  addGame(data, game('1', { 2: '沒看到危險' }), '2026-12-25');
  const text = report(data, course, new Date(2026, 11, 25));
  assert.match(text, /練習 2 天，課程題 1 題，無限題 0 題，對局 1 盤/);
  assert.match(text, /想再練的題：1A/);
  assert.match(text, /第 2 手，「沒看到危險」/);
});

test('棋譜匯出再讀回來是一樣的', () => {
  const moves = [40, 41, PASS, 0], back = fromSgf(toSgf({ size: 9, komi: 7, moves, notes: { 2: '貼著下 [對嗎]' } }));
  assert.deepEqual([back.size, back.komi, back.moves, back.notes[2]], [9, 7, moves, '貼著下 [對嗎]']);
  assert.throws(() => fromSgf('hello'), /不是 SGF/);
});
