// SGF 是圍棋通用的棋譜格式。匯出的檔案可以用其他圍棋軟體打開。
import { BLACK, WHITE, PASS, EMPTY } from './rules.js';

const letters = 'abcdefghijklmnopqrstuvwxyz';
const spot = (i, size) => (i === PASS ? '' : letters[i % size] + letters[Math.floor(i / size)]);
const safe = (text) => String(text).replace(/[\\\]]/g, '\\$&');

export function toSgf({ size, komi = 0, moves, notes = {}, black = '黑棋', white = '白棋', date = '', result = '', rule = '' }) {
  const head = `(;GM[1]FF[4]CA[UTF-8]SZ[${size}]KM[${komi}]PB[${safe(black)}]PW[${safe(white)}]${date && `DT[${date}]`}${result && `RE[${result}]`}${rule && `GC[${safe(rule)}]`}`;
  return head + moves.map((i, k) => `;${k % 2 ? 'W' : 'B'}[${spot(i, size)}]${notes[k + 1] ? `C[${safe(notes[k + 1])}]` : ''}`).join('') + ')';
}

// 只讀主線，不讀變化圖。讀不懂就丟出說得清楚的錯誤。
export function fromSgf(text) {
  const nodes = [];
  let i = text.indexOf('('), node = null, closed = false;
  if (i < 0) throw new Error('這不是 SGF 棋譜檔。');
  while (i < text.length && !closed) {
    const ch = text[i];
    if (ch === ';') { node = {}; nodes.push(node); i++; }
    else if (ch === ')') closed = true;
    else if (/[A-Z]/.test(ch) && node) {
      let key = '';
      while (/[A-Za-z]/.test(text[i] ?? '')) key += text[i++];
      const values = [];
      for (;;) {
        while (/\s/.test(text[i] ?? '')) i++;
        if (text[i] !== '[') break;
        let value = '';
        for (i++; i < text.length && text[i] !== ']'; i++) { if (text[i] === '\\') i++; value += text[i] ?? ''; }
        i++;
        values.push(value);
      }
      node[key] = values;
    } else i++;
  }
  const root = nodes[0] ?? {}, size = Number(root.SZ?.[0] ?? 19);
  if (![5, 7, 9, 13, 19].includes(size)) throw new Error('只讀得懂 5、7、9、13、19 路的棋譜。');
  const read = (value) => {
    if (!value || (value === 'tt' && size < 20)) return PASS;
    const c = letters.indexOf(value[0]), r = letters.indexOf(value[1]);
    if (c < 0 || r < 0 || c >= size || r >= size) throw new Error('棋譜裡有棋盤外的位置。');
    return r * size + c;
  };
  const cells = new Array(size * size).fill(EMPTY), moves = [], notes = {};
  let turn = null, next = BLACK;
  for (const item of nodes) {
    for (const v of item.AB ?? []) cells[read(v)] = BLACK;
    for (const v of item.AW ?? []) cells[read(v)] = WHITE;
    for (const [key, color] of [['B', BLACK], ['W', WHITE]]) {
      if (!item[key]) continue;
      turn ??= next = color;
      if (color !== next) { moves.push(PASS); next = 3 - next; }
      moves.push(read(item[key][0]));
      next = 3 - next;
      if (item.C) notes[moves.length] = item.C[0];
    }
  }
  return { size, komi: Number(root.KM?.[0]) || 0, cells, turn: turn ?? BLACK, moves, notes, black: root.PB?.[0], white: root.PW?.[0] };
}
