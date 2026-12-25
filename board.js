// 棋盤。學生站和老師站共用。每個交叉點是一顆按鈕，鍵盤方向鍵也能走。
import { neighbors } from './rules.js';

const names = ['', '黑棋', '白棋'];
const columns = 'ABCDEFGHJKLMNOPQRST';
const stars = { 7: [[3, 3]], 9: [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]], 13: [[3, 3], [3, 9], [6, 6], [9, 3], [9, 9]], 19: [3, 9, 15].flatMap((r) => [3, 9, 15].map((c) => [r, c])) };
export const spotName = (i, size) => `${columns[i % size]}${size - Math.floor(i / size)}`;

export function createBoard(host, { size, onPoint = null, coords = false, small = false }) {
  const wrap = document.createElement('div');
  wrap.className = `goban-wrap${coords ? ' coords' : ''}${small ? ' small' : ''}`;
  wrap.style.setProperty('--size', size);
  if (coords) {
    wrap.innerHTML = `<div class="cols" aria-hidden="true">${[...columns.slice(0, size)].map((c) => `<span>${c}</span>`).join('')}</div>
      <div class="rows" aria-hidden="true">${Array.from({ length: size }, (_, r) => `<span>${size - r}</span>`).join('')}</div>`;
  }
  const board = document.createElement('div');
  board.className = 'goban';
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', `${size} 路棋盤`);
  const isStar = new Set((stars[size] ?? []).map(([r, c]) => r * size + c));
  const points = Array.from({ length: size * size }, (_, i) => {
    const r = Math.floor(i / size), c = i % size, point = document.createElement(onPoint ? 'button' : 'span');
    if (onPoint) { point.type = 'button'; point.tabIndex = i ? -1 : 0; }
    point.className = ['point', r === 0 && 'top', r === size - 1 && 'bottom', c === 0 && 'left', c === size - 1 && 'right', isStar.has(i) && 'star'].filter(Boolean).join(' ');
    point.dataset.i = i;
    point.innerHTML = '<b class="stone"></b><i class="mark"></i>';
    board.append(point);
    return point;
  });
  wrap.append(board);
  host.replaceChildren(wrap);

  if (onPoint) {
    board.addEventListener('click', (event) => {
      const point = event.target.closest('.point');
      if (point) { focusOn(Number(point.dataset.i), false); onPoint(Number(point.dataset.i)); }
    });
    board.addEventListener('keydown', (event) => {
      const i = Number(event.target.dataset?.i), r = Math.floor(i / size), c = i % size;
      const next = { ArrowUp: r > 0 && i - size, ArrowDown: r < size - 1 && i + size, ArrowLeft: c > 0 && i - 1, ArrowRight: c < size - 1 && i + 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      if (next !== false) focusOn(next, true);
    });
  }
  function focusOn(i, move) {
    points.forEach((point, k) => { point.tabIndex = k === i ? 0 : -1; });
    if (move) points[i].focus();
  }

  let shown = new Array(size * size).fill(0);
  // breath：要畫出「氣」的一隊棋子 { stones, libs }，可以給好幾隊。marks：{ 位置: 樣式名 }。
  function render({ cells, last = null, breath = [], marks = {}, ghost = null, numbers = {}, owner = null, turn = 0, still = false }) {
    wrap.dataset.turn = turn;
    wrap.classList.toggle('still', still);
    const nb = neighbors(size), lines = new Map();
    for (const { stones, libs } of breath) for (const lib of libs) for (const n of nb[lib]) if (stones.includes(n)) lines.set(lib, [...(lines.get(lib) ?? []), n]);
    points.forEach((point, i) => {
      const color = cells[i], mark = marks[i];
      point.classList.toggle('gone', Boolean(shown[i] && !color) && !still);
      point.classList.toggle('fresh', Boolean(color && !shown[i]) && !still);
      if (color) point.dataset.stone = color; else if (shown[i] && !still) point.dataset.stone = shown[i]; else delete point.dataset.stone;
      point.dataset.empty = color ? '' : '1';
      point.classList.toggle('last', last === i);
      point.classList.toggle('ghost', ghost?.i === i);
      if (ghost?.i === i) point.dataset.ghost = ghost.color; else delete point.dataset.ghost;
      if (mark) point.dataset.mark = mark; else delete point.dataset.mark;
      if (owner?.[i] && !color) point.dataset.owner = owner[i]; else delete point.dataset.owner;
      point.firstChild.textContent = numbers[i] ?? '';
      const breathing = lines.get(i);
      point.classList.toggle('breath', Boolean(breathing));
      point.lastChild.innerHTML = breathing ? breathing.map((n) => `<u data-d="${{ [-size]: 'up', [size]: 'down', [-1]: 'left', 1: 'right' }[n - i]}"></u>`).join('') : '';
      if (onPoint) point.setAttribute('aria-label', `${spotName(i, size)} ${color ? names[color] : '空的'}${mark === 'target' ? '，有記號' : ''}${breathing ? '，一口氣' : ''}${last === i ? '，剛下的' : ''}`);
    });
    shown = cells.slice();
  }
  return { render, element: wrap, size };
}
