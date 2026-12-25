// 學習地圖：先看終點，再看路。第零章和學生站的開場共用。
import { BLACK, Game, count } from './rules.js';
import { createBoard } from './board.js';
import { course } from './course.js';

// 站上的電腦對手自己下完的一盤七路棋。結果由 tests/journey.test.js 重下一遍核對。
export const finale = { size: 7, black: 25, white: 24, key: 27, taken: 3,
  moves: [31, 24, 25, 32, 17, 23, 30, 18, 26, 16, 33, 39, 46, 40, 38, 29, 36, 10, 22, 19, 41, 21, 28, 15, 14, 7, 47, 21, 29, 14, 27, 20] };

export const stretches = [
  { lessons: [1, 2, 3], say: '第一段，會吃，也會跑。' },
  { lessons: [4, 5, 6], say: '第二段，想得遠，也活得下來。' },
  { lessons: [7, 8], say: '第三段，下完一整盤，再走回去看。' },
];

// 從第 from 手開始，自己一手一手下到第 to 手。
export function playGame(host, { from = 0, to = finale.moves.length, pace = 380, owner = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'board-host';
  host.append(wrap);
  const board = createBoard(wrap, { size: finale.size }), game = Game.from({ size: finale.size, mode: 'area' }, finale.moves.slice(0, from));
  const draw = (still) => board.render({ cells: game.cells, last: owner ? null : game.moves.at(-1) ?? null, still, owner: owner ? count(game.cells, game.size).owner : null });
  let timer = 0;
  const step = () => {
    if (game.moves.length >= to) return;
    timer = setTimeout(() => { game.play(finale.moves[game.moves.length]); draw(false); step(); }, pace);
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) while (game.moves.length < to) game.play(finale.moves[game.moves.length]);
  draw(true);
  step();
  return () => clearTimeout(timer);
}

const stone = (n, inside, tag = 'span', attributes = '') => `<${tag} class="step-stone" data-color="${n ? (n % 2 ? BLACK : 2) : 'both'}" ${attributes}><b>${inside}</b></${tag}>`;
// 八顆（或加上第零章，九顆）棋子排成一條路。link 給了，就能按。
export function road(host, { from = 1, link, label = (lesson) => `第 ${lesson.id} 堂 ${lesson.title}`, done, split = false } = {}) {
  host.innerHTML = `<ol class="road ${split ? 'split' : ''}">${Array.from({ length: 9 - from }, (_, k) => k + from).map((n) => {
    const lesson = course[n - 1], name = n ? label(lesson) : '第零章 學習地圖導覽';
    return `<li style="--k:${n}">${link ? stone(n, n, 'a', `href="${link(n)}" data-lesson="${n}" aria-label="${name}" title="${name}" style="--done:${done?.(lesson) ?? 0}"`) : stone(n, n)}</li>`;
  }).join('')}</ol>`;
}
export function stretch(host, k) {
  host.innerHTML = `<ol class="goals">${stretches[k].lessons.map((n) => `<li>${stone(n, n)}<p><b>${course[n - 1].title}</b>${course[n - 1].can}</p></li>`).join('')}</ol>`;
}
