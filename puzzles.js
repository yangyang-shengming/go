// 題型。答案一律由棋規算，題目檔只寫「應該有幾個」讓測試核對。
import { BLACK, WHITE, EMPTY, colorName, count, diagonals, groupAt, groups, neighbors, other, parse, place } from './rules.js';
import { canCapture, wayOut } from './solve.js';

export const at = (size, [r, c]) => r * size + c;
const LIFE = { limit: Infinity, depth: 12 };

// 一次要點出好幾個位置的題型。孩子自己決定找完了沒有。
export const many = new Set(['liberties', 'team', 'blocked', 'land']);
// 點下去會真的放一顆棋的題型。
export const moves = new Set(['capture', 'connect', 'cut', 'escape', 'double', 'trap', 'live', 'kill']);
export const choices = new Set(['more', 'winner']);

const cache = new WeakMap();
// 題目變成可以用的盤面。ko 題給的是白棋提子之前的樣子，再讓白棋下一手。
export function setup(puzzle) {
  if (cache.has(puzzle)) return cache.get(puzzle);
  const { size, cells: before } = parse(puzzle.board);
  const color = puzzle.color ?? BLACK, marks = (puzzle.mark ?? []).map((p) => at(size, p));
  let cells = before, last = puzzle.last ? at(size, puzzle.last) : null, taken = [];
  if (puzzle.reply) {
    last = at(size, puzzle.reply);
    const result = place(before, size, last, other(color));
    if (!result.ok) throw new Error(puzzle.id + ' 的上一手不能下');
    cells = result.cells;
    taken = result.captured;
  }
  const state = { size, cells, before, color, marks, last, taken, kind: puzzle.kind };
  state.answers = solve(state, puzzle);
  cache.set(puzzle, state);
  return state;
}

function legal({ size, cells, color }) {
  return cells.flatMap((value, i) => {
    if (value) return [];
    const result = place(cells, size, i, color);
    return result.ok ? [{ i, ...result }] : [];
  });
}

const inDanger = (cells, size, color) => groups(cells, size, color).filter((g) => g.libs.length === 1);
export const isHole = (cells, size, i, color) => cells[i] === EMPTY && neighbors(size)[i].every((n) => cells[n] === color);
// 假眼：旁邊都是自己的棋，可是斜角被對方占了太多，早晚要自己填起來。
export function isFalseEye(cells, size, i, color) {
  if (!isHole(cells, size, i, color)) return false;
  const corners = diagonals(size)[i], bad = corners.filter((d) => cells[d] === other(color)).length;
  return bad >= (corners.length < 4 ? 1 : 2);
}

function solve(state, puzzle) {
  const { size, cells, color, marks } = state, enemy = other(color);
  switch (state.kind) {
    case 'liberties': return groupAt(cells, size, marks[0]).libs;
    case 'team': return groupAt(cells, size, marks[0]).stones;
    case 'danger': return inDanger(cells, size, color).flatMap((g) => g.stones);
    case 'capture': return legal(state).filter((m) => (marks.length ? marks.every((k) => m.captured.includes(k)) : m.captured.length)).map((m) => m.i);
    case 'connect': return legal(state).filter((m) => groupAt(m.cells, size, marks[0]).stones.includes(marks[1])).map((m) => m.i);
    case 'cut': {
      const joins = legal({ size, cells, color: enemy }).filter((m) => groupAt(m.cells, size, marks[0]).stones.includes(marks[1])).map((m) => m.i);
      return joins.length === 1 ? joins.filter((i) => place(cells, size, i, color).ok) : [];
    }
    case 'escape': return legal(state).filter((m) => marks.every((k) => !canCapture(m.cells, size, k, enemy))).map((m) => m.i);
    case 'blocked': return cells.flatMap((value, i) => (value === EMPTY && !place(cells, size, i, color).ok ? [i] : []));
    case 'ko': return legal(state).filter((m) => m.cells.join('') === state.before.join('')).map((m) => m.i);
    case 'double': return legal(state).filter((m) => isDouble(cells, m, size, color)).map((m) => m.i);
    case 'trap': return legal(state).filter((m) => m.captured.includes(marks[0]) || canCapture(m.cells, size, marks[0], enemy)).map((m) => m.i);
    case 'live': return legal(state).filter((m) => !canCapture(m.cells, size, marks[0], enemy, LIFE)).map((m) => m.i);
    case 'kill': return legal(state).filter((m) => canCapture(m.cells, size, marks[0], enemy, LIFE)).map((m) => m.i);
    case 'fakeEye': return cells.flatMap((_, i) => (isFalseEye(cells, size, i, color) ? [i] : []));
    case 'land': { const { owner } = count(cells, size); return owner.flatMap((who, i) => (who === color ? [i] : [])); }
    case 'nobody': { const { owner } = count(cells, size); return owner.flatMap((who, i) => (who === 0 && cells[i] === EMPTY ? [i] : [])); }
    case 'more': { const { stones } = count(cells, size); return [stones[color] - stones[enemy]]; }
    case 'winner': { const { sum } = count(cells, size); return [sum[1] === sum[2] ? 0 : sum[1] > sum[2] ? BLACK : WHITE]; }
    case 'open': return cells.flatMap((value, i) => (value ? [] : [i]));
    default: throw new Error('沒有這種題型：' + state.kind);
  }
}

// 一步同時威脅兩隊，而且對方不管怎麼救，下一步都吃得到其中一隊。
function isDouble(before, move, size, color) {
  const enemy = other(color), fresh = inDanger(move.cells, size, enemy).filter((g) => groupAt(before, size, g.stones[0]).libs.length > 1);
  if (fresh.length < 2 || groupAt(move.cells, size, move.i).libs.length < 2) return false;
  return legal({ size, cells: move.cells, color: enemy }).every((reply) => fresh.some((g) => {
    const left = groupAt(reply.cells, size, g.stones[0]);
    return left.libs.length === 1 && place(reply.cells, size, left.libs[0], color).ok;
  }));
}

export const isRight = (puzzle, i) => setup(puzzle).answers.includes(i);

// 答錯的原因。回傳一句話，show 是要在棋盤上指出來的位置，reply 是對方會下的位置。
export function explain(puzzle, i) {
  const state = setup(puzzle), { size, cells, color, marks, kind } = state, enemy = other(color);
  const mine = colorName(color), theirs = colorName(enemy), nb = neighbors(size);
  const note = puzzle.notes?.[`${Math.floor(i / size)},${i % size}`];
  if (note) return { text: note };
  const target = marks.length ? groupAt(cells, size, marks[0]) : null;
  const slanted = target && target.stones.some((s) => diagonals(size)[s].includes(i));

  if (kind === 'liberties') {
    if (cells[i]) return { text: '這裡已經有棋子了，線走不過去。要找空的點。' };
    if (slanted) return { text: '這一點在斜斜的地方。棋子的線只往上下左右伸，沒有斜線。' };
    return { text: '從有記號的棋子出發，沿著線只走一步，走不到這裡。' };
  }
  if (kind === 'team') {
    if (!cells[i]) return { text: '這裡沒有棋子。要點和它同一隊的棋子。' };
    if (cells[i] !== cells[marks[0]]) return { text: '顏色不一樣，不是同一隊。' };
    if (slanted) return { text: '它在斜斜的地方。沿著線走不過去，所以還沒有牽到手。' };
    return { text: '用手指沿著線走走看，中間斷掉了，沒有牽到手。' };
  }
  if (kind === 'danger') {
    if (cells[i] !== color) return { text: `要找的是${mine}。` };
    const group = groupAt(cells, size, i);
    return { text: `這一隊還有 ${group.libs.length} 口氣，還不急。`, show: group.libs };
  }
  if (cells[i] && kind !== 'land') return { text: '這裡已經有棋子了，要下在空的點。' };
  if (kind === 'blocked') {
    const next = place(cells, size, i, color);
    if (next.captured.length) return { text: `放下去會先把${theirs}拿掉，拿掉以後就有氣了，所以這裡可以下。`, show: next.captured };
    return { text: '這裡放下去還有氣，所以可以下。', show: groupAt(next.cells, size, i).libs };
  }
  if (kind === 'ko') {
    return { text: '這裡可以下。要找的是「放下去，棋盤會變回剛才一模一樣」的那一點。' };
  }
  if (kind === 'fakeEye') {
    if (isHole(cells, size, i, color)) return { text: '這個洞旁邊的棋子都牽著手，是真的。看看另一個洞，旁邊的棋子有沒有連在一起。' };
    return { text: `要點的是${mine}圍起來的洞。` };
  }
  if (kind === 'land') {
    if (cells[i]) return { text: '這裡有棋子。這一題要找的是空的點。' };
    return { text: `從這裡沿著空點走，會碰到${theirs}，所以沒有圍起來。` };
  }
  if (kind === 'nobody') {
    return { text: `這裡已經被${colorName(count(cells, size).owner[i])}圍住了。要找兩邊都碰得到的空點。` };
  }

  // 以下是真的要放一顆棋的題目。
  const next = place(cells, size, i, color);
  if (!next.ok) return { text: `${mine}放在這裡一口氣也沒有，不能下。` };
  const joined = groupAt(next.cells, size, i);
  if (kind === 'capture') {
    const touched = nb[i].filter((n) => cells[n] === enemy).map((n) => groupAt(next.cells, size, n));
    if (!touched.length) return { text: `這一手沒有碰到${theirs}的氣。找一找，哪一隊${theirs}只剩一口氣？` };
    const group = touched[0];
    return { text: `${theirs}還有 ${group.libs.length} 口氣，還拿不起來。`, show: group.libs };
  }
  if (kind === 'connect') {
    if (joined.stones.some((s) => marks.includes(s))) return { text: '接到其中一顆了，可是另一顆還沒有牽到手。' };
    return { text: '斜的不算牽手。看看兩顆棋子之間的線，要從哪一點接過去。' };
  }
  if (kind === 'cut') {
    return { text: `${theirs}下一手還是可以接起來。擋在它們要牽手的那一點。`, reply: state.answers[0] };
  }
  if (kind === 'escape') {
    const lost = marks.map((k) => groupAt(next.cells, size, k)).sort((a, b) => a.libs.length - b.libs.length)[0];
    if (lost.libs.length === 1) return { text: `有記號的${mine}還是只剩一口氣，${theirs}下一手就會吃掉它。`, reply: lost.libs[0] };
    return { text: `現在有 ${lost.libs.length} 口氣，可是${theirs}一路追下去，還是跑不掉。` };
  }
  if (kind === 'double') {
    const hit = inDanger(next.cells, size, enemy).filter((g) => groupAt(cells, size, g.stones[0]).libs.length > 1);
    if (!hit.length) return { text: `這一手還沒有讓任何一隊${theirs}剩一口氣。` };
    if (hit.length === 1) return { text: `只威脅到一隊，${theirs}救它就好了。找一個同時碰到兩隊的點。`, reply: hit[0].libs[0] };
    return { text: `${theirs}可以一步救兩隊。再找找別的點。`, reply: hit[0].libs[0] };
  }
  if (kind === 'trap') {
    const out = wayOut(next.cells, size, marks[0]);
    return { text: `${theirs}下在這裡就跑掉了。想想看要先擋住哪一邊。`, reply: out };
  }
  if (kind === 'live') return { text: `${theirs}下在這裡，${mine}就做不出兩個眼。`, reply: vital(next.cells, size, marks[0], enemy) };
  if (kind === 'kill') return { text: `${theirs}下在這裡，就有兩個眼，吃不掉了。`, reply: wayOut(next.cells, size, marks[0], LIFE) };
  return { text: '再看一次題目。' };
}

function vital(cells, size, target, color) {
  const hit = legal({ size, cells, color }).find((m) => m.captured.includes(target) || canCapture(m.cells, size, target, other(color), LIFE));
  return hit?.i ?? null;
}

// 同一題轉方向、照鏡子、黑白對調，就是新的一題。turn 是 0 到 15。
export function transform(puzzle, turn) {
  const size = puzzle.board.length, swap = turn >= 8;
  const move = ([r, c]) => {
    let p = turn & 4 ? [r, size - 1 - c] : [r, c];
    for (let k = 0; k < (turn & 3); k++) p = [p[1], size - 1 - p[0]];
    return p;
  };
  const grid = Array.from({ length: size }, () => new Array(size));
  puzzle.board.forEach((row, r) => [...row].forEach((mark, c) => {
    const [nr, nc] = move([r, c]);
    grid[nr][nc] = swap ? { x: 'o', o: 'x', '.': '.' }[mark] : mark;
  }));
  const text = (value) => (swap && typeof value === 'string' ? value.replace(/[黑白]/g, (w) => (w === '黑' ? '白' : '黑')) : value);
  const notes = puzzle.notes && Object.fromEntries(Object.entries(puzzle.notes).map(([key, value]) => [move(key.split(',').map(Number)).join(','), text(value)]));
  return {
    ...puzzle, notes,
    board: grid.map((row) => row.join('')),
    color: swap ? other(puzzle.color ?? BLACK) : puzzle.color ?? BLACK,
    mark: puzzle.mark?.map(move), last: puzzle.last && move(puzzle.last), reply: puzzle.reply && move(puzzle.reply),
    prompt: text(puzzle.prompt), hint: text(puzzle.hint), done: text(puzzle.done),
  };
}
