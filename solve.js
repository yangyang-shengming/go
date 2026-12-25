// 小範圍的「吃不吃得掉」。只給題目用，棋盤小、棋子少，所以可以把每一種下法都試完。
import { groupAt, neighbors, other, place, EMPTY, PASS } from './rules.js';

// target 這一隊，輪到 turn 下，攻的一方吃不吃得掉。
// limit：輪到攻方時還有這麼多口氣，就算逃掉了（追吃題用 3；死活題用 Infinity）。
export function canCapture(cells, size, target, turn, { limit = 3, depth = 18 } = {}) {
  return search(cells, size, target, turn, limit, depth, new Set([cells.join('')]), new Map());
}

function search(cells, size, target, turn, limit, depth, path, memo) {
  if (cells[target] === EMPTY) return true;
  if (depth === 0) return false;
  const defender = cells[target], attacker = other(defender), group = groupAt(cells, size, target);
  if (turn === attacker && group.libs.length >= limit) return false;
  const key = cells.join('') + turn + depth;
  if (memo.has(key)) return memo.get(key);
  let result;
  if (turn === attacker) {
    result = attackMoves(cells, size, group).some((i) => step(i, attacker));
  } else {
    result = [...defendMoves(cells, size, group, limit), PASS].every((i) => step(i, defender));
  }
  memo.set(key, result);
  return result;

  function step(i, color) {
    if (i === PASS) return search(cells, size, target, other(color), limit, depth - 1, path, memo);
    const next = place(cells, size, i, color);
    const text = next.ok && next.cells.join('');
    // 下不了的手：對攻方來說沒有用，對守方來說也救不了自己。
    if (!next.ok || path.has(text)) return color === defender;
    if (next.captured.includes(target)) return true;
    path.add(text);
    const value = search(next.cells, size, target, other(color), limit, depth - 1, path, memo);
    path.delete(text);
    return value;
  }
}

function attackMoves(cells, size, group) {
  if (group.libs.length === 1) return group.libs;
  const nb = neighbors(size), moves = new Set(group.libs);
  for (const lib of group.libs) for (const n of nb[lib]) if (cells[n] === EMPTY) moves.add(n);
  return [...moves];
}

function defendMoves(cells, size, group, limit) {
  const nb = neighbors(size), moves = new Set(), checked = new Set();
  for (const stone of group.stones) {
    for (const n of nb[stone]) {
      if (cells[n] !== other(group.color) || checked.has(n)) continue;
      const enemy = groupAt(cells, size, n);
      enemy.stones.forEach((s) => checked.add(s));
      if (enemy.libs.length === 1) moves.add(enemy.libs[0]);
    }
  }
  group.libs.forEach((lib) => moves.add(lib));
  // 死活題的眼位可能有守方還沒碰到的空點，一起試。
  if (limit === Infinity) for (const lib of group.libs) for (const n of nb[lib]) if (cells[n] === EMPTY) moves.add(n);
  return [...moves];
}

// 答對以後演給孩子看：守方盡量逃，攻方一路追到吃掉。
export function chase(cells, size, target, turn, options) {
  const line = [], seen = new Set([cells.join('')]);
  let board = cells, color = turn;
  const attacker = other(cells[target]);
  while (board[target] !== EMPTY && line.length < 20) {
    const group = groupAt(board, size, target);
    let pick = null;
    if (color === attacker) {
      for (const i of attackMoves(board, size, group)) {
        const next = place(board, size, i, color);
        if (next.ok && !seen.has(next.cells.join('')) && (next.captured.includes(target) || canCapture(next.cells, size, target, other(color), options))) { pick = { i, next }; break; }
      }
    } else {
      let best = -1;
      for (const i of group.libs) {
        const next = place(board, size, i, color);
        if (!next.ok) continue;
        const room = groupAt(next.cells, size, target).libs.length;
        if (room > best) { best = room; pick = { i, next }; }
      }
    }
    if (!pick) { if (color === attacker) break; color = other(color); continue; }
    line.push({ i: pick.i, color });
    board = pick.next.cells;
    seen.add(board.join(''));
    color = other(color);
  }
  return line;
}

// 答錯以後說得出原因：守方下哪裡就逃掉了。
export function wayOut(cells, size, target, options) {
  const defender = cells[target], group = groupAt(cells, size, target);
  for (const i of defendMoves(cells, size, group, options?.limit ?? 3)) {
    const next = place(cells, size, i, defender);
    if (next.ok && !canCapture(next.cells, size, target, other(defender), options)) return i;
  }
  return null;
}
