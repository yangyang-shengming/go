// 圍棋的規則。棋盤是一維陣列：0 空、1 黑、2 白。
export const EMPTY = 0, BLACK = 1, WHITE = 2, PASS = -1;
export const other = (color) => 3 - color;
export const colorName = (color) => (color === BLACK ? '黑棋' : '白棋');

const near = new Map();
export function neighbors(size) {
  if (!near.has(size)) {
    near.set(size, Array.from({ length: size * size }, (_, i) => {
      const r = Math.floor(i / size), c = i % size, list = [];
      if (r > 0) list.push(i - size);
      if (c > 0) list.push(i - 1);
      if (c < size - 1) list.push(i + 1);
      if (r < size - 1) list.push(i + size);
      return list;
    }));
  }
  return near.get(size);
}

const slant = new Map();
export function diagonals(size) {
  if (!slant.has(size)) {
    slant.set(size, Array.from({ length: size * size }, (_, i) => {
      const r = Math.floor(i / size), c = i % size, list = [];
      for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        if (r + dr >= 0 && r + dr < size && c + dc >= 0 && c + dc < size) list.push((r + dr) * size + c + dc);
      }
      return list;
    }));
  }
  return slant.get(size);
}

export function parse(rows) {
  const size = rows.length;
  if (rows.some((row) => row.length !== size)) throw new Error('棋盤不是正方形：' + rows.join('/'));
  const cells = [...rows.join('')].map((mark) => {
    const color = { '.': EMPTY, x: BLACK, o: WHITE }[mark];
    if (color === undefined) throw new Error('看不懂的棋子：' + mark);
    return color;
  });
  return { size, cells };
}

// 同一隊的棋子（上下左右連著），和這一隊的氣。
export function groupAt(cells, size, start) {
  const color = cells[start], nb = neighbors(size), stones = [start], libs = new Set(), seen = new Set(stones);
  if (!color) return { color, stones: [], libs: [] };
  for (let k = 0; k < stones.length; k++) {
    for (const n of nb[stones[k]]) {
      if (cells[n] === EMPTY) libs.add(n);
      else if (cells[n] === color && !seen.has(n)) { seen.add(n); stones.push(n); }
    }
  }
  return { color, stones: stones.sort((a, b) => a - b), libs: [...libs].sort((a, b) => a - b) };
}

export function groups(cells, size, color) {
  const seen = new Set(), list = [];
  cells.forEach((value, i) => {
    if (!value || seen.has(i) || (color && value !== color)) return;
    const group = groupAt(cells, size, i);
    group.stones.forEach((s) => seen.add(s));
    list.push(group);
  });
  return list;
}

// 放一顆棋。先拿掉對方沒有氣的棋子，自己還是沒有氣就不能下。
export function place(cells, size, i, color) {
  if (cells[i] !== EMPTY) return { ok: false, reason: 'occupied' };
  const next = cells.slice(), captured = [];
  next[i] = color;
  for (const n of neighbors(size)[i]) {
    if (next[n] !== other(color)) continue;
    const group = groupAt(next, size, n);
    if (!group.libs.length) for (const s of group.stones) { next[s] = EMPTY; captured.push(s); }
  }
  if (!captured.length && !groupAt(next, size, i).libs.length) return { ok: false, reason: 'suicide' };
  return { ok: true, cells: next, captured };
}

// 數子：盤上的棋子，加上只被自己圍住的空點。owner 記每個空點是誰的，0 是誰的都不是。
export function count(cells, size) {
  const nb = neighbors(size), owner = new Array(cells.length).fill(0), seen = new Set();
  const total = { stones: [0, 0, 0], land: [0, 0, 0] };
  cells.forEach((value, i) => {
    if (value) { total.stones[value]++; return; }
    if (seen.has(i)) return;
    const area = [i], touch = new Set();
    seen.add(i);
    for (let k = 0; k < area.length; k++) {
      for (const n of nb[area[k]]) {
        if (cells[n]) touch.add(cells[n]);
        else if (!seen.has(n)) { seen.add(n); area.push(n); }
      }
    }
    const who = touch.size === 1 ? [...touch][0] : 0;
    area.forEach((a) => { owner[a] = who; });
    total.land[who] += area.length;
  });
  return { ...total, owner, sum: [0, total.stones[1] + total.land[1], total.stones[2] + total.land[2]] };
}

// 玩法。capture：先吃到 target 顆就贏。stones：數盤上的棋子。area：棋子加上圍住的空點。
export class Game {
  constructor({ size = 7, mode = 'capture', target = 1, komi = 0, cells = null, turn = BLACK } = {}) {
    Object.assign(this, { size, mode, target, komi });
    this.start = { cells: cells ? cells.slice() : new Array(size * size).fill(EMPTY), turn };
    this.reset();
  }

  static from(options, moves) {
    const game = new Game(options);
    for (const move of moves) if (!game.play(move).ok) throw new Error('棋譜裡有不能下的一手：' + move);
    return game;
  }

  reset() {
    this.cells = this.start.cells.slice();
    this.turn = this.start.turn;
    this.moves = [];
    this.caps = [0, 0, 0];
    this.passes = 0;
    this.over = null;
    this.lastCaptured = [];
    this.seen = new Set([this.cells.join('')]);
  }

  // 只試，不真的下。盤面和以前任何一次一樣就不能下，打劫也包在這裡面。
  test(i, color = this.turn) {
    const result = place(this.cells, this.size, i, color);
    if (result.ok && this.seen.has(result.cells.join(''))) return { ok: false, reason: 'repeat' };
    return result;
  }

  play(i) {
    const color = this.turn;
    if (this.over && this.over.by !== 'pass') return { ok: false, reason: 'over' };
    if (i === PASS) {
      this.passes++;
      this.lastCaptured = [];
      this.moves.push(PASS);
      this.turn = other(color);
      if (this.passes >= 2) this.finish();
      return { ok: true, captured: [] };
    }
    const result = this.test(i);
    if (!result.ok) return result;
    this.over = null;
    this.passes = 0;
    this.cells = result.cells;
    this.seen.add(this.cells.join(''));
    this.caps[color] += result.captured.length;
    this.lastCaptured = result.captured;
    this.moves.push(i);
    this.turn = other(color);
    if (this.mode === 'capture' && this.caps[color] >= this.target) this.over = { winner: color, by: 'capture' };
    return result;
  }

  finish() {
    const [, black, white] = this.totals();
    this.over = { by: 'pass', winner: black === white ? 0 : black > white ? BLACK : WHITE, black, white };
  }

  totals() {
    if (this.mode === 'capture') return this.caps;
    const result = count(this.cells, this.size);
    return this.mode === 'stones' ? result.stones : [0, result.sum[1], result.sum[2] + this.komi];
  }

  resume() { this.over = null; this.passes = 0; }

  undo(steps = 1) {
    const moves = this.moves.slice(0, Math.max(0, this.moves.length - steps));
    this.reset();
    moves.forEach((move) => this.play(move));
  }

  get last() { const i = this.moves.at(-1); return i === undefined || i === PASS ? null : i; }
  get options() { return { size: this.size, mode: this.mode, target: this.target, komi: this.komi }; }
}
