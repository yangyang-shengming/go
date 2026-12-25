import { BLACK, EMPTY, PASS, Game, colorName, count, groupAt, groups, parse, place } from '../rules.js';
import { course } from '../course.js';
import { choices, setup } from '../puzzles.js';
import { createBoard, spotName } from '../board.js';
import { fromSgf } from '../sgf.js';
import { icons, scenes, setScene, world } from '../pebble.js';
import { host as yang, meet } from '../host.js';
import { finale, playGame, road, stretch, stretches } from '../journey.js';
import { watchWords } from '../words.js';
import { startTour } from './tour.js';
import { firstTour, openHelp } from './help.js';
import { fit, grouping, limits, makeDeck } from './deck.js';
import { escape, introOf, live, mountDemo, strip } from './live.js';
import { promises, stories } from './stories.js';
import { guide } from './guide.js';

const main = document.querySelector('#main'), $ = (selector, root = main) => root.querySelector(selector), $$ = (selector) => [...main.querySelectorAll(selector)];
const PREFS = 'go-explorers/teacher/v1';
let prefs = {};
try { prefs = JSON.parse(localStorage.getItem(PREFS)) ?? {}; } catch { /* 沒有存過 */ }
// 舊版只記 60 或 90 分鐘。
prefs = { ...prefs, minutes: fit(prefs.minutes, limits.minutes, prefs.long ? 90 : 60), kids: fit(prefs.kids, limits.kids, 12) };
const keep = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* 不能存也照常用 */ } };
let leave = null, current = course[prefs.lesson - 1] ? prefs.lesson : 1, before = '#', now = null;
const homeward = `<a class="homeward" href="#" aria-label="回主頁">${icons.house}<b>主頁</b></a>`;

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
  if (last) main.onclick = ({ target }) => { if (target.closest('[data-met]')) met(); else if (target.closest('.primary')) { met(); startTour(firstTour); } };
}

// ── 主頁：接著準備哪一堂、八堂課各學什麼、隨時用得到的工具。
const toolbox = [['#0', 'map', '學習地圖', '八堂課會走到哪裡'], ['#board', 'board', '示範棋盤', '擺棋、開孩子的棋譜'], ['#1/hello', 'wave', '自我介紹和班規', '第一堂的開場'], ['../', 'child', '學生站', '孩子在家自己練']];
function hub() {
  const last = course[prefs.lesson - 1], to = last ?? course[0];
  main.className = 'hub';
  main.innerHTML = `<section class="hub-say"><a class="host" href="#hello" aria-label="請羊羊老師再介紹一次">${yang()}</a>
      <div class="bubble"><h1>${last ? '歡迎回來。' : '今天要準備哪一堂？'}</h1><p class="last">${last ? `上次看到第 ${last.id} 堂「${last.title}」。` : '不知道從哪裡開始，就從第 1 堂。'}</p><div class="go"><a class="primary" href="#${to.id}">${last ? '接著準備' : '從第 1 堂開始'}</a></div></div></section>
    <div class="hub-sheet"><div class="hub-lessons">${stretches.map((part) => `<section><h2>${part.say.replace('。', '')}</h2><ol>${part.lessons.map((n) => `<li><a href="#${n}" data-lesson="${n}"><span class="step-stone" data-color="${n % 2 ? 1 : 2}"><b>${n}</b></span><p><b>${course[n - 1].title}</b>${course[n - 1].can}</p></a></li>`).join('')}</ol></section>`).join('')}</div>
      <ul class="toolbox">${toolbox.map(([href, icon, name, what]) => `<li><a href="${href}"><i>${icons[icon]}</i><span><b>${name}</b>${what}</span></a></li>`).join('')}</ul></div>`;
}

// ── 第零章：先看終點，再看路，最後看有什麼可以用。
const tools = [['paper', '備課稿', '每一堂怎麼說、孩子會怎麼反應，還能印一張帶課單。'], ['screen', '上課頁', '投影給全班看。時間和人數不同，簡報就不同。'], ['board', '示範棋盤', '隨手擺棋，也能打開孩子的棋譜。'], ['child', '學生站', '孩子在家自己練，紀錄留在他的裝置裡。']];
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
  leave = meet(main, { ...zero[at], to: zero[at + 1] ? `#0/${at + 1}` : '#1', top: `${homeward}<b>第零章　學習地圖導覽</b>${at ? `<a class="round" href="#0/${at - 1}" aria-label="上一句">${icons.back}</a>` : ''}` });
  main.onclick = ({ target }) => { if (target.closest('[data-tour]')) startTour(firstTour); };
}

// ── 今天上多久、幾個孩子。一改，流程和簡報就重新排。
const sets = { minutes: ['上多久', '分鐘', 10], kids: ['幾個孩子', '人', 1] };
const setters = () => `<div class="sets">${Object.entries(sets).map(([key, [name, unit, step]]) => `<div class="set"><button type="button" class="round" data-set="${key}" data-by="${-step}" aria-label="${name}，減 ${step}">${icons.minus}</button><label><span>${name}</span><input type="number" inputmode="numeric" name="${key}" min="${limits[key][0]}" max="${limits[key][1]}" value="${prefs[key]}"> ${unit}</label><button type="button" class="round" data-set="${key}" data-by="${step}" aria-label="${name}，加 ${step}">${icons.plus}</button></div>`).join('')}</div>`;
function onSetters(redraw) {
  const change = (key, value) => {
    prefs[key] = fit(value, limits[key], prefs[key]);
    keep();
    $(`[name="${key}"]`).value = prefs[key];
    $$(`[data-set="${key}"]`).forEach((b) => { b.disabled = prefs[key] === limits[key][Number(b.dataset.by) > 0 ? 1 : 0]; });
    redraw();
  };
  $$('.set input').forEach((input) => { input.onchange = () => change(input.name, input.value); });
  $$('[data-set]').forEach((button) => { button.onclick = () => change(button.dataset.set, prefs[button.dataset.set] + Number(button.dataset.by)); });
}
const deckNow = (id) => makeDeck({ id, minutes: prefs.minutes, kids: prefs.kids });
const boards = () => { const { pairs } = grouping(prefs.kids); return `${pairs} 副棋盤`; };
function summary(deck) {
  const sum = (...keys) => deck.filter((s) => keys.includes(s.key)).reduce((total, s) => total + s.minutes, 0);
  return `故事 ${sum('story', 'old')} 分，下棋 ${sum('play')} 分。準備 ${boards()}。`;
}

// ── 一堂課：排好今天的簡報，上課，或備課。
function lessonPage(id) {
  main.className = 'home lesson';
  main.innerHTML = `${world}<section class="hero"><p class="which">第 ${id} 堂</p><h1>${course[id - 1].title}</h1><p class="can">${course[id - 1].can}</p>${setters()}<div class="flow"></div><div class="go"><a class="primary" href="#${id}/live">開始上課</a><a class="quiet" href="#${id}/plan">備課</a></div></section>`;
  setScene($('.world'), scenes[id]);
  const draw = () => { const deck = deckNow(id); $('.flow').innerHTML = `${strip(deck)}<p class="sum" aria-live="polite">${summary(deck)}</p>`; };
  onSetters(draw);
  draw();
}

// ── 備課：分頁看，一次一頁。
const parts = {
  plan: ['流程', (lesson, item, deck) => `${setters()}${strip(deck)}
    <div class="fold"><details name="plan"><summary><b class="min">課前</b><span>先準備好</span></summary><p><b>下課時，孩子${lesson.can}</b></p><p>今天 ${prefs.kids} 個孩子，準備 ${boards()}。${grouping(prefs.kids).pair}</p>${item.prepare.map((t) => `<p>${t}</p>`).join('')}</details>
    ${deck.map((row) => `<details name="plan"><summary><b class="min">${row.minutes} 分</b><span>${row.title}</span></summary><p>${row.how}</p></details>`).join('')}</div>
    <div class="actions"><a class="primary" href="#${lesson.id}/live">看今天的簡報</a><button type="button" data-do="print">印帶課單</button></div>
    <p class="note">這份流程還沒有試教過，時間請依你的班級調整。</p>`],
  hello: ['自我介紹、班規', () => { const intro = introOf(prefs); return `<form class="intro"><label>孩子怎麼叫你<input name="name" maxlength="12" value="${escape(intro.name)}"></label>
    <label>想跟孩子說的話<small>一行一句，上課時一次出現一句。可以說一件你自己喜歡的東西。</small><textarea name="words" rows="3">${escape(intro.words.join('\n'))}</textarea></label>
    <label>我們的約定<small>一行一條。四條剛剛好。</small><textarea name="rules" rows="5">${escape(intro.rules.join('\n'))}</textarea></label></form>
    <div class="actions"><a class="primary" href="#1/live/1">看上課的樣子</a><button type="button" data-do="intro">改回原本的</button></div>
    <p class="note" role="status">改了就會存起來，只存在這台電腦。</p>`; }, 1],
  story: ['故事', (lesson, item) => `<h2>開場的故事：${stories[lesson.id].title}</h2><ol class="beats">${stories[lesson.id].beats.map(([text]) => `<li>${text}</li>`).join('')}</ol><p class="note">一次一句。最後一句是問題，停下來讓孩子猜，不公布答案。</p>
    <h2>${item.story.kind}：${item.story.title}</h2><p class="story">${item.story.text}</p><p class="q">${item.story.ask}</p><p class="note">${prefs.minutes >= 75 ? '今天時間夠，簡報裡有這一段。' : '上 75 分鐘以上，簡報才會放這一段。'}出處：${item.story.source}。還沒有逐字核對原文，正式使用前請再查一次。</p>`],
  demo: ['示範', (lesson, item) => `<div class="demos">${item.demos.map((d) => `<figure><div class="demo"></div><figcaption><h2>${d.title}</h2><p>${d.say}</p>${d.ask ? `<p class="q">${d.ask}</p>` : ''}</figcaption></figure>`).join('')}</div>`],
  say: ['怎麼說', (lesson, item) => `<h2>說完故事，照著唸</h2>${item.open.map((t) => `<blockquote>${t}</blockquote>`).join('')}
    <h2>換一種說法</h2><p class="swap"><s>${item.slip[0]}</s><b>${item.slip[1]}</b></p>
    <h2>收尾，問這一句</h2><blockquote>${item.close[0]}</blockquote><div class="fold"><details><summary><span>可以這樣回答</span></summary><p>${item.close[1]}</p></details></div>`],
  kids: ['孩子的反應', (lesson, item) => [['孩子卡住了', item.stuck], ['孩子會問', item.ask]].map(([name, list]) => `<h2>${name}</h2><div class="fold">${list.map(([q, a]) => `<details><summary><span>${q}</span></summary><p>${a}</p></details>`).join('')}</div>`).join('')],
  quiz: ['四題', (lesson) => `<div class="tabs"><button type="button" data-do="answers" aria-pressed="false">顯示答案</button></div>
    <div class="demos four">${lesson.puzzles.map((p) => `<figure><div class="thumb"></div><figcaption><p><b>${p.id}</b>　${p.prompt}</p><p class="answer" hidden>${answerText(p)}${p.done ? `。${p.done}` : ''}</p></figcaption></figure>`).join('')}</div>
    <p class="note">做完四題，對局玩「${lesson.game.name}」。學生站的「下棋」可以選一樣的玩法。</p>`],
};
function prep(id, part = 'plan') {
  const mine = Object.entries(parts).filter(([, [, , only]]) => !only || only === id);
  if (!mine.some(([key]) => key === part)) part = 'plan';
  const lesson = course[id - 1], item = guide[id], deck = deckNow(id);
  main.className = 'prep';
  main.innerHTML = `<header class="head"><p class="which">第 ${id} 堂</p><h1>${lesson.title}</h1><p class="line">${item.line}</p></header>
    <div class="sheet-box"><nav class="parts" aria-label="備課內容">${mine.map(([key, [name]]) => `<a href="#${id}/${key}" ${key === part ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
      <article class="part part-${part}">${parts[part][1](lesson, item, deck)}</article></div>${sheet(lesson, item, deck)}`;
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
  onSetters(() => { const y = scrollY, key = document.activeElement?.dataset?.by, set = document.activeElement?.dataset?.set; prep(id, part); scrollTo(0, y); if (key) $(`[data-set="${set}"][data-by="${key}"]`)?.focus({ preventScroll: true }); });
  if ($('.intro')) $('.intro').oninput = () => {
    const form = $('.intro').elements, list = (name, most) => form[name].value.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, most);
    prefs.intro = { ...(form.name.value.trim() && { name: form.name.value.trim() }), words: list('words', 6), ...(list('rules', 6).length && { rules: list('rules', 6) }) };
    keep();
  };
  main.onclick = ({ target }) => {
    const button = target.closest('button');
    if (button?.dataset.do === 'print') print();
    if (button?.dataset.do === 'intro') { delete prefs.intro; keep(); prep(id, part); }
    if (button?.dataset.do === 'answers') {
      const open = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', open);
      button.textContent = open ? '收起答案' : '顯示答案';
      $$('.answer').forEach((p) => { p.hidden = !open; });
      drawThumbs('.thumb', open);
    }
  };
}

// 只有列印才看得到的 A4 帶課單。照今天的時間和人數印。
function sheet(lesson, item, deck) {
  const intro = introOf(prefs);
  return `<div class="sheet"><h1>第 ${lesson.id} 堂　${lesson.title}</h1><p><b>${prefs.minutes} 分鐘，${prefs.kids} 個孩子，${boards()}。</b>${item.line}</p>
    <table><tbody>${deck.map((row) => `<tr><th>${row.minutes} 分</th><td><b>${row.title}</b>　${row.how}</td></tr>`).join('')}</tbody></table>
    <div class="sheet-cols"><div>${lesson.id === 1 ? `<h2>我們的約定</h2><p>${intro.rules.map(escape).join('')}</p>` : ''}<h2>故事　${stories[lesson.id].title}</h2><p>${stories[lesson.id].beats.map(([t]) => t).join('')}</p><h2>說完故事</h2><p>${item.open.join('')}</p><h2>卡住的時候</h2>${item.stuck.map(([q, a]) => `<p><b>${q}</b>：${a}</p>`).join('')}</div>
    <div><h2>四題的答案</h2><div class="sheet-boards">${lesson.puzzles.map((p) => `<div><div class="sheet-board"></div><p><b>${p.id}</b> ${answerText(p)}</p></div>`).join('')}</div></div></div>
    <h2>收尾</h2><p>${item.close[0]}　${item.close[1]}</p>${deck.some((s) => s.key === 'old') ? `<h2>${item.story.kind}　${item.story.title}</h2><p>${item.story.text}<b>問：</b>${item.story.ask}（${item.story.source}）</p>` : ''}</div>`;
}

// ── 示範棋盤：老師自由擺，也可以打開孩子的棋譜。
let table = { size: 9, cells: null, brush: 'turn', turn: BLACK, past: [], coords: true, show: '' };
function boardPage() {
  table.cells ??= new Array(table.size ** 2).fill(EMPTY);
  main.className = 'desk table';
  main.innerHTML = `<div class="board-host"></div><div class="task"><div class="top">${homeward}${before === '#' ? '' : `<a class="quiet" href="${before}">回到剛才</a>`}<button type="button" class="round" data-help aria-label="怎麼用">${icons.help}</button></div>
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
  leave?.(); leave = null; now = null; main.onclick = null;
  const [page, mode, at] = location.hash.slice(1).split('/');
  const id = Number(page);
  let nav = 'hub';
  if (page === 'board') { boardPage(); nav = 'board'; }
  else if (page === 'hello' || (!page && !prefs.met)) { helloPage(Number(mode)); nav = 'meet'; }
  else if (page === '0') { zeroPage(Number(mode)); nav = 'meet'; }
  else if (!course[id - 1]) hub();
  else {
    current = id;
    if (prefs.lesson !== id) { prefs.lesson = id; keep(); }
    nav = mode === 'live' ? 'live' : mode ? 'prep' : 'home';
    if (nav === 'live') leave = live(main, { id, at: Number(at) || 0, prefs, onPart: (part) => { now = part; } }); else if (nav === 'prep') prep(id, mode); else lessonPage(id);
  }
  if (page !== 'board') before = location.hash || '#';
  document.body.dataset.page = nav;
}
addEventListener('hashchange', () => { if (location.hash === '#main') return; const old = `${document.body.dataset.page}${current}`; route(); if (old !== `${document.body.dataset.page}${current}`) scrollTo(0, 0); });
document.addEventListener('click', ({ target }) => { if (!target.closest('[data-help]')) return; if (!prefs.met) met(); openHelp(current, now); });
watchWords();
route();
