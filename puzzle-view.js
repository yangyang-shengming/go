// 一題的操作和回饋。學生站的闖關、無限題，老師站的上課頁都用這一份。
import { BLACK, WHITE, colorName, groupAt, neighbors, place } from './rules.js';
import { choices, explain, isRight, many, moves, setup } from './puzzles.js';
import { chase } from './solve.js';
import { createBoard } from './board.js';
import { canSpeak, speak } from './speak.js';
import { icons, pebble } from './pebble.js';

const praise = ['對了。', '看到了。', '就是這裡。'];

export function mountPuzzle({ boardHost, panel, puzzle, onSolved, coords = false, reveal = false }) {
  const state = setup(puzzle), { size, color, marks, answers, kind } = state;
  const board = createBoard(boardHost, { size, coords, onPoint: tap });
  let found = new Set(), misses = 0, hints = 0, done = false, timer = 0, view = state.cells;

  panel.innerHTML = `
    <div class="ask"><h2>${puzzle.prompt}</h2><button type="button" class="round" data-do="speak" aria-label="唸題目" hidden>${icons.sound}</button></div>
    ${choices.has(kind) ? `<div class="choices">${puzzle.options.map((value) => `<button type="button" class="stone-button" data-choice="${value}">${label(value)}</button>`).join('')}</div>` : ''}
    <div class="reply"><span class="coach"></span><p class="say" role="status" aria-live="polite"></p></div>
    <div class="actions quiz">
      ${many.has(kind) ? '<button type="button" class="primary" data-do="check">我找完了</button>' : ''}
      <button type="button" data-do="hint">提示</button>
      ${reveal ? '<button type="button" data-do="reveal">公布答案</button>' : ''}
      <button type="button" data-do="again">重來</button>
    </div>`;
  const say = panel.querySelector('.say'), speakButton = panel.querySelector('[data-do="speak"]');
  if (canSpeak()) speakButton.hidden = false;
  const onClick = (event) => {
    const button = event.target.closest('button');
    if (!button || !panel.contains(button)) return;
    if (button.dataset.choice !== undefined) return choose(Number(button.dataset.choice), button);
    ({ speak: () => speak(puzzle.prompt), check, hint, reveal: showAnswer, again: reset })[button.dataset.do]?.();
  };
  panel.addEventListener('click', onClick);
  reset();

  function label(value) {
    if (kind === 'more') return `多 ${value} 顆`;
    return value ? colorName(value) : '一樣多';
  }
  function tell(text, tone = '') {
    say.textContent = text;
    say.dataset.tone = tone;
    panel.querySelector('.coach').innerHTML = tone ? pebble(color || BLACK, { mood: tone === 'good' ? 'happy' : 'think' }) : '';
  }

  function draw(extra = {}) {
    const targetMarks = {};
    if (!['connect', 'cut'].includes(kind) && marks.length) groupAt(view, size, marks[0]).stones.forEach((s) => { targetMarks[s] = 'target'; });
    marks.forEach((s) => { if (view[s]) targetMarks[s] = 'target'; });
    if (kind === 'team') { marks.forEach((s) => { targetMarks[s] = 'target'; }); groupAt(view, size, marks[0]).stones.forEach((s) => { if (!marks.includes(s)) delete targetMarks[s]; }); }
    const chosen = kind === 'liberties' ? {} : Object.fromEntries([...found].filter((i) => !marks.includes(i)).map((i) => [i, 'found']));
    const breath = kind === 'liberties' ? [{ stones: groupAt(state.cells, size, marks[0]).stones, libs: [...found] }] : [];
    board.render({ cells: view, last: state.last, breath, turn: moves.has(kind) && !done ? color : 0, ...extra, marks: { ...targetMarks, ...chosen, ...extra.marks } });
  }

  function reset() {
    clearTimeout(timer);
    found = new Set(kind === 'team' ? marks : []);
    done = false; misses = 0; hints = 0; view = state.cells;
    panel.querySelectorAll('button').forEach((b) => { b.disabled = false; b.classList.remove('wrong', 'right'); });
    tell(moves.has(kind) ? `輪到${colorName(color)}。` : '');
    draw({ still: true });
    if (puzzle.reply) {
      view = state.before;
      draw({ still: true, last: null });
      timer = setTimeout(() => { view = state.cells; draw(); }, 900);
    }
  }

  function tap(i) {
    if (done || choices.has(kind)) return;
    clearTimeout(timer);
    view = state.cells;
    if (kind === 'open') return opinion(i);
    if (many.has(kind)) {
      if (kind === 'team' && marks.includes(i)) return tell('這就是有記號的那一顆，已經算進去了。');
      if (found.has(i)) { found.delete(i); tell(''); return draw(); }
      if (isRight(puzzle, i)) { found.add(i); tell(`找到 ${found.size} 個。`); return draw(); }
      return miss(i);
    }
    if (isRight(puzzle, i)) return finish(i);
    miss(i);
  }

  function miss(i) {
    misses++;
    const { text, show = [], reply } = explain(puzzle, i);
    tell(text, 'watch');
    if (moves.has(kind)) {
      const next = place(state.cells, size, i, color);
      if (next.ok) view = next.cells;
      draw({ last: next.ok ? i : state.last, marks: { ...Object.fromEntries(show.map((s) => [s, 'show'])), ...(next.ok ? {} : { [i]: 'no' }) }, ghost: next.ok && reply != null ? { i: reply, color: 3 - color } : null });
      timer = setTimeout(() => { view = state.cells; draw(); }, 2600);
    } else {
      draw({ marks: { ...Object.fromEntries(show.map((s) => [s, 'show'])), [i]: 'no' } });
      timer = setTimeout(() => draw(), 2600);
    }
  }

  function check() {
    if (done) return;
    const left = answers.filter((i) => !found.has(i)).length;
    if (!left) return finish();
    misses++;
    tell(found.size - (kind === 'team' ? 1 : 0) ? '還沒找完，再找找看。' : '還沒有點出任何位置。', 'watch');
  }

  function choose(value, button) {
    if (done) return;
    if (answers.includes(value)) { button.classList.add('right'); return finish(); }
    misses++;
    button.classList.add('wrong');
    button.disabled = true;
    tell(kind === 'more' ? '再數一次。可以一排一排數，黑棋和白棋分開記。' : '這樣只數到棋子。再加上每一邊圍住的空點。', 'watch');
    draw(kind === 'winner' ? { owner: ownerOf() } : {});
  }

  function ownerOf() {
    const own = new Array(size * size).fill(0);
    const seen = new Set(), nb = neighbors(size);
    state.cells.forEach((v, i) => {
      if (v || seen.has(i)) return;
      const area = [i], touch = new Set();
      seen.add(i);
      for (const a of area) for (const n of nb[a]) { if (state.cells[n]) touch.add(state.cells[n]); else if (!seen.has(n)) { seen.add(n); area.push(n); } }
      if (touch.size === 1) area.forEach((a) => { own[a] = [...touch][0]; });
    });
    return own;
  }

  function opinion(i) {
    const r = Math.floor(i / size), c = i % size, a = Math.min(r, size - 1 - r), b = Math.min(c, size - 1 - c);
    const text = Math.min(a, b) === 0 ? '下在最邊上，少一條路可以走，也圍不到地方。很少人第一步下這裡，你可以試試看為什麼。'
      : a <= 2 && b <= 2 ? '下在角落附近，兩邊的牆會幫你圍，最省棋子。'
        : a >= 3 && b >= 3 ? '下在中間，四面都看得到，可是四面都要自己圍。'
          : '下在邊附近，有一面牆會幫你。';
    view = place(state.cells, size, i, color).cells;
    done = true;
    tell(text + '說說看，你為什麼選這裡？', 'good');
    draw({ last: i });
    onSolved?.({ misses, hints });
  }

  function hint() {
    if (done) return;
    hints++;
    clearTimeout(timer);
    view = state.cells;
    if (hints === 1 || choices.has(kind) || kind === 'open') { tell(puzzle.hint); return draw(kind === 'winner' && hints > 1 ? { owner: ownerOf() } : {}); }
    const next = answers.find((i) => !found.has(i));
    tell(many.has(kind) ? (next === undefined ? '都找到了，按「我找完了」。' : '看看發亮的地方。') : '看看發亮的地方，想想為什麼是這裡。');
    draw({ marks: next === undefined ? {} : { [next]: 'glow' } });
  }

  function showAnswer() {
    if (done) return;
    if (choices.has(kind)) { const button = panel.querySelector(`[data-choice="${answers[0]}"]`); button.classList.add('right'); return finish(undefined, true); }
    if (kind === 'open') return tell('這一題沒有標準答案，請孩子說理由。');
    if (many.has(kind)) { answers.forEach((i) => found.add(i)); return finish(undefined, true); }
    finish(answers[0], true);
  }

  function finish(i, shown = false) {
    done = true;
    clearTimeout(timer);
    panel.querySelectorAll('[data-do="hint"], [data-do="check"], [data-do="reveal"], [data-choice]').forEach((b) => { b.disabled = true; });
    tell(`${shown ? '' : praise[(misses + size + answers.length) % praise.length]}${puzzle.done}`, 'good');
    if (kind === 'winner') draw({ owner: ownerOf() });
    else if (kind === 'danger') { answers.forEach((s) => found.add(s)); draw(); }
    else if (moves.has(kind)) {
      const next = place(state.cells, size, i, color);
      view = next.cells;
      const mine = groupAt(view, size, i);
      draw({ last: i, breath: ['escape', 'connect'].includes(kind) ? [mine] : [] });
      if (['trap', 'kill'].includes(kind)) follow(chase(view, size, marks[0], 3 - color, kind === 'kill' ? { limit: Infinity, depth: 12 } : undefined));
      if (kind === 'double') timer = setTimeout(() => draw({ last: i, marks: Object.fromEntries(neighbors(size)[i].filter((n) => view[n] === 3 - color).flatMap((n) => groupAt(view, size, n).stones).map((s) => [s, 'danger'])) }), 500);
    } else { if (i !== undefined) found.add(i); draw(); }
    if (!shown) onSolved?.({ misses, hints });
  }

  // 答對追吃題以後，把後面幾手演完。
  function follow(line) {
    const [step, ...rest] = line;
    if (!step) return;
    timer = setTimeout(() => {
      const next = place(view, size, step.i, step.color);
      if (!next.ok) return;
      view = next.cells;
      draw({ last: step.i });
      follow(rest);
    }, 750);
  }

  return { reset, destroy() { clearTimeout(timer); panel.removeEventListener('click', onClick); }, colors: { BLACK, WHITE } };
}
