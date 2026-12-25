import test from 'node:test';
import assert from 'node:assert/strict';
import { phrases } from '../words.js';
import { course } from '../course.js';
import { guide } from '../teacher/guide.js';
import { stories } from '../teacher/stories.js';

const texts = course.flatMap(({ id, title, can, puzzles }) => [title, can, guide[id].line, ...guide[id].open, ...guide[id].close, guide[id].story.text, ...guide[id].demos.map((d) => d.say), ...puzzles.map((p) => p.prompt), ...stories[id].beats.map(([t]) => t)]);

test('斷句不增不減字', () => { for (const text of texts) assert.equal(phrases(text).join(''), text); });
test('「長得一樣」不拆開，虛字和標點不在開頭', () => {
  assert.ok(phrases('每一顆棋子都長得一樣。').some((p) => p.includes('長得一樣。')));
  for (const word of ['羊羊老師', '黑棋', '手牽手', '一口氣']) assert.ok(phrases(`今天${word}來了。`).some((p) => p.includes(word)), word);
  for (const text of texts) for (const part of phrases(text).slice(1)) assert.doesNotMatch(part, /^[的了嗎呢吧，。？！、；：」』）]/, `${text} → ${part}`);
});
test('一個字不會自己站一行', () => {
  for (const text of texts) for (const part of phrases(text)) assert.ok(part.replace(/[，。？！、；：]/g, '').length > 1 || /^[^，。]{1,2}[，。？！；：]$/.test(part), `${text} → ${part}`);
});
