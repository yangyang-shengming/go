import test from 'node:test';
import assert from 'node:assert/strict';
import { wins } from './match.js';

test('吃子棋：大石頭贏小石頭', () => {
  const rate = wins({ size: 7, target: 3 }, 2, 1, 40);
  console.log('勝率', rate);
  assert.ok(rate >= 0.7, String(rate));
});
