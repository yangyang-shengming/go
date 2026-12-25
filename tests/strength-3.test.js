import test from 'node:test';
import assert from 'node:assert/strict';
import { wins } from './match.js';

test('一整盤：老石頭贏大石頭', () => {
  const rate = wins({ size: 9, mode: 'area' }, 3, 2, 6, 250);
  console.log('勝率', rate);
  assert.ok(rate >= 0.6, String(rate));
});
