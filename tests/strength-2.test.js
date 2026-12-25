import test from 'node:test';
import assert from 'node:assert/strict';
import { wins } from './match.js';

test('吃子棋：老石頭贏大石頭', () => {
  const rate = wins({ size: 7, target: 3 }, 3, 2, 16, 400);
  console.log('勝率', rate);
  assert.ok(rate >= 0.6, String(rate));
});
