// 三個電腦對手。小石頭常常漏看，大石頭看到能吃就吃，老石頭會先在心裡把棋下完很多遍再決定。
import { BLACK, WHITE, EMPTY, PASS, count, diagonals, groupAt, neighbors, other, place } from './rules.js';

export const levels = [
  { id: 1, name: '小石頭', about: '剛學會規則，常常漏看' },
  { id: 2, name: '大石頭', about: '看到能吃就會吃' },
  { id: 3, name: '老石頭', about: '會先想好幾步' },
];

// 模擬用的棋盤，直接改陣列，比較快。只擋單純的打劫；完整的重複盤面由 Game 檢查。
class Sim {
  constructor({ size, cells, turn, ko = -1, mode = 'area', target = 1, caps = [0, 0, 0], komi = 0 }) {
    Object.assign(this, { size, turn, ko, mode, target, komi });
    this.cells = Uint8Array.from(cells);
    this.caps = [...caps];
    this.nb = neighbors(size);
    this.dg = diagonals(size);
    this.stamp = new Uint32Array(cells.length);
    this.tick = 0;
    this.stack = new Int16Array(cells.length);
    this.found = 0;
    this.last = -1;
    this.passes = 0;
  }

  copy() { return new Sim(this); }

  // 從 start 開始找氣，找到 limit 個就停。stack 前 found 個是同隊的棋子。
  libs(start, limit) {
    const { cells, nb, stamp, stack } = this, color = cells[start], tick = ++this.tick;
    let total = 0, size = 1;
    stack[0] = start; stamp[start] = tick; this.lib = -1;
    for (let k = 0; k < size; k++) {
      for (const n of nb[stack[k]]) {
        if (stamp[n] === tick) continue;
        if (cells[n] === EMPTY) { stamp[n] = tick; this.lib = n; if (++total >= limit) return total; }
        else if (cells[n] === color) { stamp[n] = tick; stack[size++] = n; }
      }
    }
    this.found = size;
    return total;
  }

  // 下得了就回傳吃掉幾顆，下不了回傳 -1。
  play(i) {
    const { cells, nb, turn } = this, enemy = 3 - turn;
    if (i === PASS) { this.passes++; this.turn = enemy; this.ko = -1; this.last = -1; return 0; }
    if (cells[i] || i === this.ko) return -1;
    cells[i] = turn;
    let taken = 0, single = -1;
    for (const n of nb[i]) {
      if (cells[n] !== enemy || this.libs(n, 1)) continue;
      for (let k = 0; k < this.found; k++) cells[this.stack[k]] = EMPTY;
      taken += this.found;
      single = n;
    }
    if (!taken && !this.libs(i, 1)) { cells[i] = EMPTY; return -1; }
    this.ko = taken === 1 && this.libs(i, 2) === 1 && this.found === 1 ? single : -1;
    this.caps[turn] += taken;
    this.turn = enemy;
    this.last = i;
    this.passes = 0;
    return taken;
  }

  isEye(i, color) {
    const { cells } = this;
    for (const n of this.nb[i]) if (cells[n] !== color) return false;
    let bad = 0;
    for (const d of this.dg[i]) if (cells[d] === 3 - color) bad++;
    return bad < (this.dg[i].length < 4 ? 1 : 2);
  }

  get won() { return this.mode === 'capture' ? (this.caps[1] >= this.target ? 1 : this.caps[2] >= this.target ? 2 : 0) : 0; }
}

// 剛下的那一手附近，有沒有馬上吃得掉或要救的棋。
function urgent(sim) {
  const { last, cells, nb, turn } = sim;
  if (last < 0) return -1;
  if (sim.libs(last, 2) === 1) return sim.lib;
  for (const n of nb[last]) {
    if (cells[n] === turn && sim.libs(n, 2) === 1) {
      const lib = sim.lib;
      let room = 0;
      for (const m of nb[lib]) if (cells[m] === EMPTY) room++;
      if (room >= 2) return lib;
    }
  }
  return -1;
}

function playout(sim, random) {
  const total = sim.cells.length;
  for (let k = total * 3; k > 0 && sim.passes < 2 && !sim.won; k--) {
    const hot = random() < 0.85 ? urgent(sim) : -1;
    if (hot >= 0 && sim.play(hot) >= 0) continue;
    let i = Math.floor(random() * total), tries = total;
    const step = total % 7 ? 7 : 5;
    for (; tries > 0; tries--, i = (i + step) % total) {
      if (sim.cells[i] === EMPTY && !sim.isEye(i, sim.turn) && sim.play(i) >= 0) break;
    }
    if (!tries) sim.play(PASS);
  }
  return sim;
}

function margin(sim) {
  const stones = [0, 0, 0];
  sim.cells.forEach((value, i) => {
    if (value) stones[value]++;
    else if (sim.mode !== 'stones') for (const c of [1, 2]) if (sim.isEye(i, c)) stones[c]++;
  });
  return stones[1] - stones[2] - sim.komi;
}

// 對黑棋來說有多好，0 到 1。
function worth(sim) {
  if (sim.mode === 'capture') {
    if (sim.won) return sim.won === BLACK ? 1 : 0;
    return 0.5 + 0.15 * Math.sign(sim.caps[1] - sim.caps[2] || margin(sim));
  }
  const m = margin(sim);
  return 0.8 * (m > 0 ? 1 : m < 0 ? 0 : 0.5) + 0.2 / (1 + Math.exp(-m / (sim.size * 1.5)));
}

// 每一點最後大概是誰的：1 是黑棋，-1 是白棋。
export function forecast({ size, cells, turn }, rounds = 120, random = Math.random) {
  const own = new Float64Array(cells.length);
  for (let k = 0; k < rounds; k++) {
    const sim = playout(new Sim({ size, cells, turn: k % 2 ? turn : other(turn), mode: 'area' }), random);
    sim.cells.forEach((value, i) => {
      const who = value || (sim.isEye(i, BLACK) ? BLACK : sim.isEye(i, WHITE) ? WHITE : 0);
      own[i] += who === BLACK ? 1 : who === WHITE ? -1 : 0;
    });
  }
  return own.map((value) => value / rounds);
}

// 停在對方地盤裡、早晚會被吃掉的棋子。數棋子以前提醒用。
export function lostStones(state, random) {
  const own = forecast(state, 200, random);
  return state.cells.flatMap((value, i) => (value && own[i] * (value === BLACK ? 1 : -1) < -0.7 ? [i] : []));
}

// 每一個可以下的點，先用簡單的道理打分數。
function weigh(state, allowed) {
  const { size, cells, turn, last = -1 } = state, nb = neighbors(size), dg = diagonals(size), sim = new Sim(state);
  const list = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== EMPTY || i === state.ko || sim.isEye(i, turn) || (allowed && !allowed.has(i))) continue;
    const next = place(cells, size, i, turn);
    if (!next.ok) continue;
    const group = groupAt(next.cells, size, i), r = Math.floor(i / size), c = i % size;
    const edge = Math.min(r, c, size - 1 - r, size - 1 - c);
    const crowd = [...nb[i], ...dg[i]].filter((n) => cells[n]).length;
    let score = 1 + (crowd ? 0.8 : 0) + (last >= 0 && (nb[last].includes(i) || dg[last].includes(i)) ? 1 : 0);
    if (edge === 0) score *= crowd ? 0.5 : 0.15;
    if (edge >= 2 && !crowd) score += 0.8;
    const danger = group.libs.length === 1;
    score += next.captured.length * (danger && next.captured.length === 1 ? 2 : 7);
    const seen = new Set();
    for (const n of nb[i]) {
      if (cells[n] === turn && !seen.has(n)) {
        const own = groupAt(cells, size, n);
        own.stones.forEach((s) => seen.add(s));
        if (own.libs.length === 1 && group.libs.length > 1) score += 4 * own.stones.length + (group.libs.length > 2 ? 4 : 0);
      }
      if (next.cells[n] === other(turn) && !seen.has(n)) {
        const foe = groupAt(next.cells, size, n);
        foe.stones.forEach((s) => seen.add(s));
        if (foe.libs.length === 1) score += danger ? 0 : 2 + foe.stones.length;
        else if (foe.libs.length === 2) score += 0.7;
      }
    }
    if (danger && !next.captured.length) score *= 0.06 / group.stones.length;
    list.push({ i, score, next, danger });
  }
  return list;
}

function pickBy(list, value, random) {
  let left = random() * list.reduce((sum, item) => sum + value(item), 0);
  for (const item of list) { left -= value(item); if (left <= 0) return item; }
  return list.at(-1);
}

function search(state, options, { time, rounds, random }) {
  const sum = options.reduce((s, item) => s + item.score, 0);
  const root = { n: 0, kids: options.map((item) => ({ i: item.i, p: item.score / sum, n: 0, w: 0, kids: null })) };
  const end = Date.now() + time;
  for (let k = 0; k < rounds && (k % 16 || Date.now() < end); k++) {
    const sim = new Sim(state), path = [root];
    let node = root;
    while (node.kids?.length && !sim.won && sim.passes < 2) {
      const base = Math.sqrt(node.n + 1), color = sim.turn;
      let best = null, top = -Infinity;
      for (const kid of node.kids) {
        const q = kid.n ? kid.w / kid.n : 0.45;
        const value = q + 1.3 * kid.p * base / (1 + kid.n);
        if (value > top) { top = value; best = kid; }
      }
      // 樹上的點都檢查過才放進來；萬一還是下不了，就從這裡直接模擬，不能原地重試。
      if (sim.play(best.i) < 0) { best.w -= 1e6; best.n++; break; }
      best.color = color;
      node = best;
      path.push(node);
    }
    if (!node.kids && node.n >= 3 && !sim.won && sim.passes < 2) {
      const list = weigh({ ...state, cells: Array.from(sim.cells), turn: sim.turn, last: sim.last, ko: sim.ko });
      const all = list.reduce((s, item) => s + item.score, 0);
      node.kids = list.length ? list.map((item) => ({ i: item.i, p: item.score / all, n: 0, w: 0, kids: null })) : [{ i: PASS, p: 1, n: 0, w: 0, kids: null }];
    }
    const black = worth(playout(sim, random));
    for (const step of path) { step.n++; if (step.color) step.w += step.color === BLACK ? black : 1 - black; }
  }
  return root.kids.reduce((a, b) => (b.n > a.n ? b : a));
}

// state：size、cells、turn、mode、target、caps、komi、last、passed（對方剛剛不下），legal 是 Game 允許的位置。
export function choose(state, { level = 1, time = 900, rounds = 20000, random = Math.random } = {}) {
  const { turn, mode, size, cells } = state, me = turn === BLACK ? 1 : -1;
  let list = weigh(state, state.legal && new Set(state.legal));

  if (mode === 'capture') {
    const need = state.target - state.caps[turn], win = list.find((item) => item.next.captured.length >= need);
    if (win && (level > 1 || random() < 0.75)) return win.i;
    if (level > 1) {
      const risk = state.target - state.caps[other(turn)];
      const safe = list.filter(({ next }) => !groupsInDanger(next.cells, size, turn).some((g) => g.stones.length >= risk));
      if (safe.length) list = safe;
    }
    if (!list.length) return PASS;
  } else {
    if (!list.length) return PASS;
    const own = forecast(state, level === 3 ? 160 : 80, random);
    const now = count(cells, size), lead = me * (mode === 'stones' ? now.stones[1] - now.stones[2] : now.sum[1] - now.sum[2] - state.komi);
    if (state.passed && lead > 0) return PASS;
    if (own.every((value) => Math.abs(value) > 0.75)) {
      // 地盤都定了：先把對方留在裡面的棋子收乾淨，再決定要不要停。
      const clean = list.filter(({ i, danger }) => !danger && neighbors(size)[i].some((n) => cells[n] === other(turn) && own[n] * me > 0.7));
      if (clean.length) return clean.sort((a, b) => b.score - a.score)[0].i;
      if (mode !== 'stones') return PASS;
      // 數棋子的玩法要把自己的空位填滿，但是留下兩個眼。
      const mine = list.filter(({ i, danger }) => !danger && own[i] * me > 0.75).slice(0, 12);
      for (const { i, next } of mine) {
        const after = forecast({ size, cells: next.cells, turn: other(turn) }, 60, random);
        if (next.cells.every((value, k) => value !== turn || after[k] * me > 0.7)) return i;
      }
      return PASS;
    }
  }

  if (level === 1) return pickBy(list, ({ score }) => Math.sqrt(score) + 0.6, random).i;
  if (level === 2) {
    const careful = list.map((item) => ({ ...item, score: Math.max(0.05, item.score - 3 * groupsInDanger(item.next.cells, size, turn).reduce((s, g) => s + g.stones.length, 0)) }));
    const top = Math.max(...careful.map(({ score }) => score));
    return pickBy(careful.filter(({ score }) => score >= top * 0.6), ({ score }) => score, random).i;
  }
  return search(state, list, { time, rounds, random }).i;
}

function groupsInDanger(cells, size, color) {
  const seen = new Set(), list = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== color || seen.has(i)) continue;
    const group = groupAt(cells, size, i);
    group.stones.forEach((s) => seen.add(s));
    if (group.libs.length === 1) list.push(group);
  }
  return list;
}

export function stateOf(game) {
  const legal = game.cells.flatMap((value, i) => (value === EMPTY && game.test(i).ok ? [i] : []));
  return { size: game.size, cells: game.cells, turn: game.turn, mode: game.mode, target: game.target, caps: game.caps, komi: game.komi, last: game.last ?? -1, passed: game.moves.at(-1) === PASS, legal };
}
