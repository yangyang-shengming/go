import { BLACK, EMPTY, PASS, Game, colorName, count, groupAt, groups, parse, place } from '../rules.js';
import { course } from '../course.js';
import { choices, setup } from '../puzzles.js';
import { mountPuzzle } from '../puzzle-view.js';
import { createBoard, spotName } from '../board.js';
import { fromSgf } from '../sgf.js';
import { icons, scenes, setScene, soften, world } from '../pebble.js';
import { meet } from '../host.js';
import { finale, playGame, road, stretch, stretches } from '../journey.js';
import { startTour } from './tour.js';
import { guide } from './guide.js';

const main = document.querySelector('#main'), $ = (selector, root = main) => root.querySelector(selector), $$ = (selector) => [...main.querySelectorAll(selector)];
const PREFS = 'go-explorers/teacher/v1';
let prefs = { long: false };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch { /* 沒有存過 */ }
const keep = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* 不能存也照常用 */ } };
let leave = null, current = 1, before = '#';

function answerText(puzzle) {
  const { answers, size, cells } = setup(puzzle);
  if (puzzle.kind === 'open') return '沒有標準答案，請孩子說理由';
  if (puzzle.kind === 'more') return `多 ${answers[0]} 顆`;
  if (puzzle.kind === 'winner') { const { sum } = count(cells, size); return `${colorName(answers[0])}（黑 ${sum[1]}，白 ${sum[2]}）`; }
  return answers.map((i) => spotName(i, size)).join('、');
}

function thumb(host, { board, marks = [], answers = [], last = null }) {
  const { size, cells } = parse(board);
  createBoard(host, { size, small: true }).render({ cells, last, still: true, marks: { ...Object.fromEntries(answers.map((i) => [i, 'found'])), ...Object.fromEntries(marks.map((i) => [i, 'target'])) } });
}

// ── 示範：一步一步走。備課頁和上課頁共用。
function mountDemo(host, demo, coords = false) {
  const { size, cells: start } = parse(demo.board), steps = demo.moves ?? [];
  host.innerHTML = `<div class="demo-board"></div>${steps.length ? `<div class="demo-steps"><button type="button" class="round" data-go="-1" aria-label="上一步">${icons.back}</button><span aria-live="polite"></span><button type="button" class="round" data-go="1" aria-label="下一步">${icons.next}</button></div>` : ''}`;
  const board = createBoard($('.demo-board', host), { size, coords });
  let step = 0;
  const show = (still) => {
    let cells = start, last = null, taken = 0;
    for (const move of steps.slice(0, step)) {
      if (!move) { last = null; taken = 0; continue; }
      const next = place(cells, size, move[1] * size + move[2], move[0]);
      cells = next.cells; last = move[1] * size + move[2]; taken = next.captured.length;
    }
    const breath = (demo.libs ?? []).map(([r, c]) => r * size + c).filter((i) => cells[i]).map((i) => groupAt(cells, size, i));
    board.render({ cells, last, still, breath, owner: demo.owner ? count(cells, size).owner : null, marks: Object.fromEntries((demo.marks ?? []).map(([r, c]) => [r * size + c, 'show'])) });
    if (!steps.length) return;
    const move = steps[step - 1];
    $('.demo-steps span', host).textContent = !step ? `共 ${steps.length} 步` : `第 ${step} 步　${move ? colorName(move[0]) + (taken ? `，吃了 ${taken} 顆` : '') : '這一手不下'}`;
    $('[data-go="-1"]', host).disabled = !step;
    $('[data-go="1"]', host).disabled = step === steps.length;
  };
  const go = (by) => { const to = step + by; if (to < 0 || to > steps.length) return false; step = to; show(false); return true; };
  host.addEventListener('click', ({ target }) => { if (target.dataset.go) go(Number(target.dataset.go)); });
  show(true);
  return { go };
}

// ── 封面：羊羊老師打招呼，一次一句，再帶著走一圈。
const hello = [
  { say: '嗨，我是羊羊老師。', reply: '嗨！' },
  { say: '恭喜你，來到圍棋的備課頁。', reply: '謝謝' },
  { say: '接下來有八堂圍棋課，我們一起準備。', reply: '好' },
  { say: '開始以前，我先帶你走一圈。', reply: '走吧', more: '<a class="quiet" href="#" data-met>我自己看</a>' },
];
const met = () => { prefs.met = true; keep(); };
function helloPage(k) {
  const at = hello[k] ? k : 0, last = at === hello.length - 1;
  meet(main, { ...hello[at], to: last ? '#' : `#hello/${at + 1}` });
  if (last) main.onclick = ({ target }) => { if (target.closest('[data-met]')) met(); else if (target.closest('.primary')) { met(); startTour(); } };
}

// ── 最前面：只問今天是哪一堂。
function start() {
  meet(main, { say: '今天要準備哪一堂？', again: '#hello', show: (host) => road(host, { from: 0, link: (n) => (n ? `#${n}` : '#0') }) });
}

// ── 第零章：先看終點，再看路，最後看有什麼可以用。
const tools = [['paper', '備課稿', '每一堂怎麼說、孩子會怎麼反應，還能印一張帶課單。'], ['screen', '上課頁', '投影給全班看，一頁一件事。'], ['board', '示範棋盤', '隨手擺棋，也能打開孩子的棋譜。'], ['house', '學生站', '孩子在家自己練，紀錄留在他的裝置裡。']];
const zero = [
  { say: '第零章，學習地圖。先看終點，再看路怎麼走。', reply: '看終點' },
  { say: '這是終點：孩子自己下完一盤棋。', reply: '然後呢', show: (host) => playGame(host) },
  { say: `下完自己數。黑棋 ${finale.black}，白棋 ${finale.white}，黑棋贏。`, reply: '還有嗎', show: (host) => playGame(host, { from: finale.moves.length, owner: true }) },
  { say: '也說得出，這一手為什麼下在這裡。', reply: '看路怎麼走', show: (host) => playGame(host, { from: finale.key - 1, to: finale.key, pace: 1200 }) },
  { say: '路有八堂課，分成三段。', reply: '第一段', show: (host) => road(host, { split: true }) },
  ...stretches.map((part, k) => ({ say: part.say, reply: ['第二段', '第三段', '有什麼可以用？'][k], show: (host) => stretch(host, k) })),
  { say: '路上有四樣東西幫你。', reply: '準備第 1 堂', more: '<button type="button" class="quiet" data-tour>再帶我走一圈</button>', show: (host) => { host.innerHTML = `<ul class="goals tools">${tools.map(([icon, name, what], k) => `<li><span class="step-stone" data-color="${k === 0 || k === 3 ? 1 : 2}"><b>${icons[icon]}</b></span><p><b>${name}</b>${what}</p></li>`).join('')}</ul>`; } },
];
function zeroPage(k) {
  const at = zero[k] ? k : 0;
  if (!prefs.met) met();
  leave = meet(main, { ...zero[at], to: zero[at + 1] ? `#0/${at + 1}` : '#1', top: `<a class="close" href="#" aria-label="離開">${icons.close}</a><b>第零章　學習地圖導覽</b>${at ? `<a class="round" href="#0/${at - 1}" aria-label="上一句">${icons.back}</a>` : ''}` });
  main.onclick = ({ target }) => { if (target.closest('[data-tour]')) startTour(); };
}

// ── 一堂課：上課，或備課。
function lessonPage(id) {
  main.className = 'home';
  main.innerHTML = `${world}<section class="hero"><p class="which">第 ${id} 堂</p><h1>${soften(course[id - 1].title)}</h1><div class="go"><a class="primary" href="#${id}/live">開始上課</a><a class="quiet" href="#${id}/plan">備課</a></div></section>`;
  setScene($('.world'), scenes[id]);
}

// ── 備課：分頁看，一次一頁。
const parts = {
  plan: ['流程', (lesson, item, k) => `<div class="tabs" role="group" aria-label="上課長度"><button type="button" data-long="0" aria-pressed="${!prefs.long}">60 分鐘</button><button type="button" data-long="1" aria-pressed="${prefs.long}">90 分鐘</button></div>
    <div class="fold"><details name="plan"><summary><b class="min">課前</b>先準備好</summary><p><b>下課時，孩子${lesson.can}</b></p>${item.prepare.map((t) => `<p>${t}</p>`).join('')}</details>
    ${item.plan.map((row) => `<details name="plan"><summary><b class="min">${row.time[k]} 分</b>${row.title}</summary><p>${row.how}</p></details>`).join('')}</div>
    <div class="actions"><button type="button" data-do="print">印帶課單</button></div>
    <p class="note">這份流程還沒有試教過，時間請依你的班級調整。</p>`],
  demo: ['示範', (lesson, item) => `<div class="demos">${item.demos.map((d) => `<figure><div class="demo"></div><figcaption><h2>${d.title}</h2><p>${d.say}</p>${d.ask ? `<p class="q">${d.ask}</p>` : ''}</figcaption></figure>`).join('')}</div>`],
  say: ['怎麼說', (lesson, item) => `<h2>開場，照著唸</h2>${item.open.map((t) => `<blockquote>${t}</blockquote>`).join('')}
    <h2>換一種說法</h2><p class="swap"><s>${item.slip[0]}</s><b>${item.slip[1]}</b></p>
    <h2>收尾，問這一句</h2><blockquote>${item.close[0]}</blockquote><div class="fold"><details><summary>可以這樣回答</summary><p>${item.close[1]}</p></details></div>`],
  kids: ['孩子的反應', (lesson, item) => [['孩子卡住了', item.stuck], ['孩子會問', item.ask]].map(([name, list]) => `<h2>${name}</h2><div class="fold">${list.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`).join('')],
  quiz: ['四題', (lesson) => `<div class="tabs"><button type="button" data-do="answers" aria-pressed="false">顯示答案</button></div>
    <div class="demos four">${lesson.puzzles.map((p) => `<figure><div class="thumb"></div><figcaption><p><b>${p.id}</b>　${p.prompt}</p><p class="answer" hidden>${answerText(p)}${p.done ? `。${p.done}` : ''}</p></figcaption></figure>`).join('')}</div>
    <p class="note">做完四題，對局玩「${lesson.game.name}」。學生站的「下棋」可以選一樣的玩法。</p>`],
  story: ['故事', (lesson, item) => `<h2>${item.story.title}</h2><p class="story">${item.story.text}</p><p class="q">${item.story.ask}</p><p class="note">${item.story.kind}，出處：${item.story.source}。還沒有逐字核對原文，正式使用前請再查一次。</p>`],
};
function prep(id, part = 'plan') {
  if (!parts[part]) part = 'plan';
  const lesson = course[id - 1], item = guide[id], k = prefs.long ? 1 : 0;
  main.className = 'prep';
  main.innerHTML = `<header class="head"><h1>${soften(lesson.title)}</h1><p class="line">${soften(item.line)}</p></header>
    <div class="sheet-box"><nav class="parts" aria-label="備課內容">${Object.entries(parts).map(([key, [name]]) => `<a href="#${id}/${key}" ${key === part ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
      <article class="part part-${part}">${parts[part][1](lesson, item, k)}</article></div>${sheet(lesson, item, k)}`;
  $('.parts [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
  $$('.demo').forEach((host, n) => mountDemo(host, item.demos[n]));
  const drawThumbs = (selector, open) => $$(selector).forEach((host, n) => {
    const p = lesson.puzzles[n], s = setup(p);
    if (p.kind === 'open') return thumb(host, { board: p.board });
    const rows = Array.from({ length: s.size }, (_, r) => s.cells.slice(r * s.size, (r + 1) * s.size).map((v) => '.xo'[v]).join(''));
    thumb(host, { board: rows, marks: s.marks, last: s.last, answers: open && !choices.has(p.kind) ? s.answers.filter((i) => !s.marks.includes(i)) : [] });
  });
  drawThumbs('.thumb', false);
  drawThumbs('.sheet-board', true);
  main.onclick = ({ target }) => {
    const button = target.closest('button');
    if (button?.dataset.long) { prefs.long = button.dataset.long === '1'; keep(); const y = scrollY; prep(id, part); scrollTo(0, y); }
    if (button?.dataset.do === 'print') print();
    if (button?.dataset.do === 'answers') {
      const open = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', open);
      button.textContent = open ? '收起答案' : '顯示答案';
      $$('.answer').forEach((p) => { p.hidden = !open; });
      drawThumbs('.thumb', open);
    }
  };
}

// 只有列印才看得到的 A4 帶課單。
function sheet(lesson, item, k) {
  return `<div class="sheet"><h1>第 ${lesson.id} 堂　${lesson.title}</h1><p><b>一句話：</b>${item.line}</p>
    <table><tbody>${item.plan.map((row) => `<tr><th>${row.time[k]} 分</th><td><b>${row.title}</b>　${row.how}</td></tr>`).join('')}</tbody></table>
    <div class="sheet-cols"><div><h2>開場</h2>${item.open.map((t) => `<p>${t}</p>`).join('')}<h2>卡住的時候</h2>${item.stuck.map(([q, a]) => `<p><b>${q}</b>：${a}</p>`).join('')}</div>
    <div><h2>四題的答案</h2><div class="sheet-boards">${lesson.puzzles.map((p) => `<div><div class="sheet-board"></div><p><b>${p.id}</b> ${answerText(p)}</p></div>`).join('')}</div></div></div>
    <h2>收尾</h2><p>${item.close[0]}　${item.close[1]}</p><p><b>對局：</b>${lesson.game.name}</p><h2>故事　${item.story.title}</h2><p>${item.story.text}</p><p><b>問：</b>${item.story.ask}（${item.story.kind}，${item.story.source}）</p></div>`;
}

// ── 上課：一頁一件事，投影用。
function live(id, at = 0) {
  const lesson = course[id - 1], item = guide[id], minutes = item.plan[3].time[prefs.long ? 1 : 0];
  const slides = [
    { name: '開場', draw: (host) => opening(host, lesson, item.open) },
    ...item.demos.map((demo) => ({ name: demo.title, draw(host) {
      host.innerHTML = `<div class="stage"></div><div class="talk"><h1>${demo.title}</h1><p>${demo.say}</p>${demo.ask ? `<p class="q">${demo.ask}</p>` : ''}</div>`;
      return mountDemo($('.stage', host), demo, true);
    } })),
    ...lesson.puzzles.map((puzzle) => ({ name: puzzle.id, draw(host) {
      host.innerHTML = `<div class="stage"></div><div class="talk"><p class="where">${puzzle.id}</p><div class="panel"></div></div>`;
      const mounted = mountPuzzle({ boardHost: $('.stage', host), panel: $('.panel', host), puzzle, coords: true, reveal: true });
      return { stop: () => mounted.destroy() };
    } })),
    { name: '對局', draw: (host) => timer(host, lesson, minutes) },
    { name: '故事', draw: (host) => { host.innerHTML = `<div class="big left"><p class="where">${item.story.kind}</p><h1>${item.story.title}</h1><p>${item.story.text}</p><p class="q">${item.story.ask}</p></div>`; } },
    { name: '收尾', draw: (host) => { host.innerHTML = `<div class="big"><h1>${item.close[0]}</h1><button type="button" class="stone-button">看看我們怎麼說</button><p class="closing" hidden>${item.close[1]}</p></div>`; $('.big button', host).onclick = (event) => { event.target.hidden = true; $('.closing', host).hidden = false; }; } },
  ];
  at = Math.min(slides.length - 1, Math.max(0, at));
  main.className = 'live';
  main.innerHTML = `<div class="slide"></div>
    <div class="bar"><a class="close" href="#${id}" aria-label="下課，回到這一堂">${icons.close}</a>
      <ol>${slides.map((s, k) => `<li><a href="#${id}/live/${k}" ${k === at ? 'aria-current="step"' : ''} class="${k < at ? 'past' : ''}" title="${s.name}" aria-label="${s.name}"></a></li>`).join('')}</ol>
      <button type="button" class="round" data-full aria-label="全螢幕">${icons.full}</button>
      <button type="button" class="round" data-turn="-1" aria-label="上一步" ${at ? '' : 'disabled'}>${icons.back}</button>
      <button type="button" class="round go-next" data-turn="1" aria-label="下一步" ${at === slides.length - 1 ? 'disabled' : ''}>${icons.next}</button></div>`;
  const slide = slides[at].draw($('.slide')) ?? {};
  const turn = (by) => { const to = at + by; if (to >= 0 && to < slides.length) location.hash = `#${id}/live/${to}`; };
  main.onclick = ({ target }) => {
    const by = Number(target.dataset.turn);
    // 示範還有下一步就先走步驟，走完才翻頁。簡報筆也一樣。
    if (by && !slide.go?.(by)) turn(by);
    if (target.dataset.full !== undefined) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  };
  // 簡報筆送的是 PageDown。
  const onKey = (event) => {
    if (event.target.closest?.('input, textarea, .goban')) return;
    const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    if (!slide.go?.(by)) turn(by);
  };
  document.addEventListener('keydown', onKey);
  leave = () => { document.removeEventListener('keydown', onKey); slide.stop?.(); };
}

// 開場：先只有這一堂的名字，按一下出現一句，讓孩子有時間猜。
function opening(host, lesson, open) {
  const lines = open.join('').match(/[^。？！]+[。？！]/g);
  let step = 0;
  const show = () => {
    host.innerHTML = step ? `<div class="big one"><p>${soften(lines[step - 1])}</p></div>` : `<div class="home">${world}<section class="hero"><p class="which">第 ${lesson.id} 堂</p><h1>${soften(lesson.title)}</h1></section></div>`;
    if (!step) setScene($('.world', host), scenes[lesson.id]);
  };
  show();
  return { go(by) { const to = step + by; if (to < 0 || to > lines.length) return false; step = to; show(); return true; } };
}

function timer(host, lesson, minutes) {
  host.innerHTML = `<div class="big"><p class="where">兩人對下</p><h1>${lesson.game.name}</h1><p class="clock" role="timer">${minutes}:00</p><div class="actions"><button type="button" class="primary" data-clock="run">開始計時</button><button type="button" data-clock="more">加 5 分鐘</button><button type="button" data-clock="reset">重來</button></div><p class="small">開始前敬禮。下完再敬禮，換人先下。</p></div>`;
  let left = minutes * 60, until = 0, tick = 0;
  const show = () => { if (until) left = Math.max(0, Math.round((until - Date.now()) / 1000)); $('.clock', host).textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '時間到'; $('[data-clock="run"]', host).textContent = until ? '暫停' : '開始計時'; if (until && !left) stop(); };
  const stop = () => { clearInterval(tick); until = 0; if ($('.clock', host)) $('[data-clock="run"]', host).textContent = '開始計時'; };
  host.onclick = ({ target }) => {
    const action = target.dataset.clock;
    if (action === 'run') { if (until) { show(); stop(); } else if (left) { until = Date.now() + left * 1000; tick = setInterval(show, 250); } }
    if (action === 'more') { left += 300; if (until) until += 300000; }
    if (action === 'reset') { stop(); left = minutes * 60; }
    if (action) show();
  };
  return { stop };
}

// ── 示範棋盤：老師自由擺，也可以打開孩子的棋譜。
let table = { size: 9, cells: null, brush: 'turn', turn: BLACK, past: [], coords: true, show: '' };
function boardPage() {
  table.cells ??= new Array(table.size ** 2).fill(EMPTY);
  main.className = 'desk table';
  main.innerHTML = `<div class="board-host"></div><div class="task"><div class="top"><a class="close" href="${before}" aria-label="回去">${icons.close}</a></div>
    <div class="brushes" role="group" aria-label="點棋盤會放什麼">${[['turn', '輪流'], ['1', '黑棋'], ['2', '白棋'], ['0', '拿走']].map(([k, t]) => `<button type="button" data-brush="${k}"><i></i>${t}</button>`).join('')}</div>
    <p class="say" role="status" aria-live="polite"></p>
    <div class="replay" hidden><div class="scrub"><button type="button" class="round" data-step="-1" aria-label="上一手">${icons.back}</button><input type="range" min="0" aria-label="第幾手"><button type="button" class="round" data-step="1" aria-label="下一手">${icons.next}</button></div><p class="kid"></p></div>
    <div class="actions"><button type="button" data-do="breath">看氣</button><button type="button" data-do="danger">找叫吃</button><button type="button" data-do="count">數一數</button><button type="button" data-do="undo">退回</button><button type="button" data-do="clear">清空</button></div>
    <details><summary>換棋盤、擺題目、開棋譜</summary><div class="more"><label>棋盤大小 <select>${[5, 7, 9, 13, 19].map((n) => `<option ${n === table.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>擺課程題 <select data-load><option value="">選一題</option>${course.map((l) => `<optgroup label="第 ${l.id} 堂　${l.title}">${l.puzzles.filter((p) => p.kind !== 'open').map((p) => `<option>${p.id}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label class="file">打開孩子的棋譜（.sgf）<input type="file" accept=".sgf"></label></div></details></div>`;
  let board, looking = null, record = null, step = 0;
  const say = (text, tone = '') => { $('.say').textContent = text; $('.say').dataset.tone = tone; };
  const build = () => { board = createBoard($('.board-host'), { size: table.size, coords: true, onPoint: tap }); draw(true); };
  const push = () => { table.past.push({ cells: table.cells, turn: table.turn, last: table.last }); if (table.past.length > 300) table.past.shift(); };
  const turnNow = () => (table.brush === 'turn' ? table.turn : Number(table.brush));

  function draw(still = false) {
    const { size, cells } = table, danger = table.show === 'danger' ? groups(cells, size).filter((g) => g.libs.length === 1).flatMap((g) => g.stones) : [];
    board.render({ cells, last: table.last ?? null, still, turn: turnNow(), breath: looking !== null && cells[looking] ? [groupAt(cells, size, looking)] : [], owner: table.show === 'count' ? count(cells, size).owner : null, marks: Object.fromEntries(danger.map((i) => [i, 'danger'])) });
    $$('[data-brush]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.brush === table.brush));
    ['breath', 'danger', 'count'].forEach((k) => $(`[data-do="${k}"]`).setAttribute('aria-pressed', table.show === k));
    $('[data-do="undo"]').disabled = !table.past.length;
    if (table.show === 'count') { const t = count(cells, size); say(`黑棋 ${t.stones[1]} 顆加 ${t.land[1]} 個空點，共 ${t.sum[1]}。白棋 ${t.stones[2]} 顆加 ${t.land[2]} 個空點，共 ${t.sum[2]}。`); }
  }
  function tap(i) {
    const { size, cells } = table;
    if (table.show === 'breath' && cells[i]) { looking = i; const g = groupAt(cells, size, i); say(`這一隊有 ${g.stones.length} 顆棋子，${g.libs.length} 口氣。`); return draw(); }
    if (table.brush === '0') { if (!cells[i]) return; push(); table.cells = cells.with(i, EMPTY); table.last = null; return draw(); }
    if (cells[i]) return say('這裡已經有棋子了。要拿走的話，先選「拿走棋子」。', 'watch');
    const color = turnNow(), next = place(cells, size, i, color);
    if (!next.ok) return say(`${colorName(color)}放在 ${spotName(i, size)} 一口氣也沒有，不能下。`, 'watch');
    if (table.brush === 'turn' && next.cells.join('') === table.past.at(-1)?.cells.join('')) return say('這是打劫，不能馬上搶回來。', 'watch');
    push();
    table.cells = next.cells; table.last = i; table.turn = 3 - color;
    say(next.captured.length ? `${colorName(color)}吃了 ${next.captured.length} 顆。` : table.brush === 'turn' ? `輪到${colorName(table.turn)}。` : '');
    draw();
  }
  function reset(size, cells = new Array(size * size).fill(EMPTY), turn = BLACK) {
    Object.assign(table, { size, cells, turn, past: [], last: null, show: '' });
    looking = null;
    build();
  }
  function showStep(to) {
    step = Math.min(record.moves.length, Math.max(0, to));
    let game;
    try { game = Game.from(record.options, record.moves.slice(0, step)); } catch { return say('這份棋譜有不能下的一手，後面看不了。', 'watch'); }
    Object.assign(table, { cells: game.cells, turn: game.turn, last: game.last, past: [] });
    $('.replay input').value = step;
    const move = record.moves[step - 1];
    $('.kid').textContent = `第 ${step} 手${step ? (move === PASS ? '，不下' : '') : ''}${record.notes[step] ? `　孩子寫：「${record.notes[step]}」` : ''}`;
    draw();
  }
  main.onclick = ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    if (button.dataset.brush) { table.brush = button.dataset.brush; if (table.show === 'breath') table.show = ''; say(table.brush === 'turn' ? `輪到${colorName(table.turn)}。` : ''); draw(); }
    if (button.dataset.step) showStep(step + Number(button.dataset.step));
    const action = button.dataset.do;
    if (action === 'undo') { Object.assign(table, table.past.pop()); say(''); draw(); }
    if (action === 'clear') { push(); Object.assign(table, { cells: new Array(table.size ** 2).fill(EMPTY), turn: BLACK, last: null, show: '' }); say('清空了。按「退回一步」可以拿回來。'); draw(); }
    if (['breath', 'danger', 'count'].includes(action)) {
      table.show = table.show === action ? '' : action;
      looking = null;
      say({ breath: '點一顆棋子，看它那一隊的氣。', danger: '有紅圈的棋子只剩一口氣。' }[table.show] ?? '');
      draw();
    }
  };
  $('select').onchange = ({ target }) => { $('.replay').hidden = true; reset(Number(target.value)); say(''); };
  $('[data-load]').onchange = ({ target }) => {
    const puzzle = course.flatMap((l) => l.puzzles).find((p) => p.id === target.value);
    if (!puzzle) return;
    const s = setup(puzzle);
    $('.replay').hidden = true;
    reset(s.size, s.cells.slice(), s.color);
    // 打劫題要記得上一個盤面，才擋得住馬上搶回來。
    if (puzzle.reply) { table.past = [{ cells: s.before.slice(), turn: 3 - s.color, last: null }]; table.last = s.last; draw(true); }
    $('select').value = s.size;
    say(puzzle.prompt);
  };
  $('.replay input').oninput = ({ target }) => showStep(Number(target.value));
  $('input[type="file"]').onchange = async ({ target }) => {
    try {
      const sgf = fromSgf(await target.files[0].text());
      record = { ...sgf, options: { size: sgf.size, mode: 'area', komi: sgf.komi, cells: sgf.cells, turn: sgf.turn } };
      reset(sgf.size, sgf.cells.slice(), sgf.turn);
      $('select').value = sgf.size;
      $('.replay').hidden = false;
      $('.replay input').max = sgf.moves.length;
      const noted = Number(Object.keys(sgf.notes)[0]);
      say(`打開了，共 ${sgf.moves.length} 手。${noted ? `孩子在第 ${noted} 手寫了想法。` : ''}`, 'good');
      showStep(noted || 0);
    } catch (error) { say(error.message, 'watch'); }
    target.value = '';
  };
  build();
  say(table.brush === 'turn' ? `輪到${colorName(table.turn)}。` : '');
}

function route() {
  leave?.(); leave = null; main.onclick = null;
  const [page, mode, at] = location.hash.slice(1).split('/');
  const id = Number(page);
  let nav = 'meet';
  if (page === 'board') { boardPage(); nav = 'board'; }
  else if (page === 'hello' || (!page && !prefs.met)) helloPage(Number(mode));
  else if (page === '0') zeroPage(Number(mode));
  else if (!course[id - 1]) start();
  else {
    current = id;
    nav = mode === 'live' ? 'live' : mode ? 'prep' : 'home';
    if (nav === 'live') live(id, Number(at) || 0); else if (nav === 'prep') prep(id, mode); else lessonPage(id);
  }
  if (page !== 'board') before = location.hash || '#';
  document.body.dataset.page = nav;
}
addEventListener('hashchange', () => { if (location.hash === '#main') return; const old = `${document.body.dataset.page}${current}`; route(); if (old !== `${document.body.dataset.page}${current}`) scrollTo(0, 0); });
route();
