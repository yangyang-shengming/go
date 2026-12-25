// 上課頁：照 deck.js 排好的段落，一頁一件事，投影給全班看。
import { colorName, count, groupAt, parse, place } from '../rules.js';
import { course } from '../course.js';
import { mountPuzzle } from '../puzzle-view.js';
import { createBoard } from '../board.js';
import { host as yang } from '../host.js';
import { icons, scenes, setScene, world } from '../pebble.js';
import { grouping, makeDeck, sentences } from './deck.js';
import { guide } from './guide.js';
import { promises, stories } from './stories.js';

const $ = (selector, root) => root.querySelector(selector);
export const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const short = { greet: '認識', recap: '上次', story: '故事', old: '故事', open: '問題', demo: '示範', quiz: '題目', play: '下棋', rest: '休息', close: '收尾' };

// 今天的流程畫成一條，越長時間越多。link 給了，就能按著跳過去。
export function strip(deck, { link, at = -1 } = {}) {
  const items = deck.map((s, k) => {
    const name = `${s.title}，${s.minutes} 分鐘`, look = `<span>${short[s.key]}</span>`;
    return `<li style="flex-grow:${s.minutes}" data-key="${s.key}" title="${name}">${link ? `<a href="${link(k)}" aria-label="${name}" ${k === at ? 'aria-current="step"' : ''}>${look}</a>` : look}</li>`;
  }).join('');
  return `<ol class="strip" ${link ? '' : `role="img" aria-label="${deck.map((s) => `${s.title} ${s.minutes} 分鐘`).join('，')}"`}>${items}</ol>`;
}

// ── 示範：一步一步走。備課頁和上課頁共用。
export function mountDemo(host, demo, { coords = false, end = false } = {}) {
  const { size, cells: start } = parse(demo.board), steps = demo.moves ?? [];
  host.innerHTML = `<div class="demo-board"></div>${steps.length ? `<div class="demo-steps"><button type="button" class="round" data-go="-1" aria-label="上一步">${icons.back}</button><span aria-live="polite"></span><button type="button" class="round" data-go="1" aria-label="下一步">${icons.next}</button></div>` : ''}`;
  const board = createBoard($('.demo-board', host), { size, coords });
  const breathing = (demo.libs ?? []).map(([r, c]) => r * size + c);
  const show = (step, still) => {
    let cells = start, last = null, taken = 0;
    for (const move of steps.slice(0, step)) {
      if (!move) { last = null; taken = 0; continue; }
      const next = place(cells, size, move[1] * size + move[2], move[0]);
      cells = next.cells; last = move[1] * size + move[2]; taken = next.captured.length;
    }
    board.render({ cells, last, still, breath: breathing.filter((i) => cells[i]).map((i) => groupAt(cells, size, i)), owner: demo.owner ? count(cells, size).owner : null, marks: Object.fromEntries((demo.marks ?? []).map(([r, c]) => [r * size + c, 'show'])) });
    if (!steps.length) return;
    const move = steps[step - 1];
    $('.demo-steps span', host).textContent = !step ? `共 ${steps.length} 步` : `第 ${step} 步　${move ? colorName(move[0]) + (taken ? `，吃了 ${taken} 顆` : '') : '這一手不下'}`;
    $('[data-go="-1"]', host).disabled = !step;
    $('[data-go="1"]', host).disabled = step === steps.length;
  };
  const slide = walk(steps.length + 1, show, end);
  host.addEventListener('click', ({ target }) => { if (target.dataset.go) slide.go(Number(target.dataset.go)); });
  return slide;
}

// 一頁裡面有好幾步。走完了 go 會回傳 false，才翻到下一頁。
function walk(total, show, end) {
  let step = end ? total - 1 : 0;
  show(step, true);
  return { total, step: () => step, go(by) { const to = step + by; if (to < 0 || to >= total) return false; step = to; show(step, false); return true; } };
}
const one = (text, where = '') => `<div class="big one ${text.length > 24 ? 'long' : ''}">${where ? `<p class="where">${where}</p>` : ''}<p>${text}</p></div>`;
const lines = (list, where) => (host, end) => walk(list.length, (k) => { host.innerHTML = one(list[k], where); }, end);

// 有畫面的故事：上面是棋子，下面是一句話。畫面不換掉，棋子才會自己長大、縮小。
function tale(beats, where = '') {
  return (host, end) => {
    host.innerHTML = `<div class="home tale">${world}<section class="hero">${where ? `<p class="which">${where}</p>` : ''}<h1 aria-live="polite"></h1></section></div>`;
    return walk(beats.length, (k) => { $('h1', host).textContent = beats[k][0]; setScene($('.world', host), beats[k][1]); }, end);
  };
}
// 先問，等孩子說，再按一下看答案。
const asking = (where, question, answer, bye = '') => (host, end) => walk(bye ? 3 : 2, (k) => {
  host.innerHTML = k === 2 ? one(bye) : `<div class="big ask-all"><p class="where">${where}</p><h1>${question}</h1><p class="closing" ${k ? '' : 'data-wait'}>${answer}</p></div>`;
}, end);

export const introOf = (prefs) => ({ name: '羊羊老師', words: ['這八堂課，我會陪你們一起下棋。', '下錯沒關係，我們一起看發生了什麼事。'], rules: promises, ...prefs.intro });

function greeting(intro, group) {
  const says = [`嗨，我是${intro.name}。`, ...intro.words].map(escape);
  return [
    (host, end) => {
      host.innerHTML = `<div class="hello-all"><div class="host">${yang({ wave: true })}</div><div class="bubble"><h1 aria-live="polite"></h1></div></div>`;
      return walk(says.length, (k) => { $('h1', host).innerHTML = says[k]; }, end);
    },
    lines(['輪到你們了。', group.meet]),
    (host, end) => {
      host.innerHTML = `<div class="big rules-all"><h1>我們的約定</h1><ol>${intro.rules.map((t) => `<li data-wait><b></b><span>${escape(t)}</span></li>`).join('')}</ol></div>`;
      return walk(intro.rules.length + 1, (k) => host.querySelectorAll('li').forEach((li, n) => li.toggleAttribute('data-wait', n >= k)), end);
    },
  ];
}

function pairing(kids, group) {
  const pair = (k) => `<li><i></i><i></i>${group.odd && k === group.pairs - 1 ? '<i class="judge"></i>' : ''}</li>`;
  return (host) => { host.innerHTML = `<div class="big"><h1>找一個對手</h1><ol class="pairs ${group.pairs > 8 ? 'many' : ''}" aria-hidden="true">${Array.from({ length: group.pairs }, (_, k) => pair(k)).join('')}</ol><p>${group.pair}</p></div>`; };
}

function timer(host, { title, minutes, where, note }) {
  host.innerHTML = `<div class="big timing"><p class="where">${where}</p><h1>${title}</h1><p class="clock" role="timer">${minutes}:00</p><div class="actions"><button type="button" class="primary" data-clock="run">開始計時</button><button type="button" data-clock="more">加 5 分鐘</button><button type="button" data-clock="reset">重來</button></div><p class="small">${note}</p></div>`;
  let left = minutes * 60, until = 0, tick = 0;
  const stop = () => { clearInterval(tick); until = 0; const run = $('[data-clock="run"]', host); if (run) run.textContent = '開始計時'; };
  const show = () => {
    if (until) left = Math.max(0, Math.round((until - Date.now()) / 1000));
    $('.clock', host).textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '時間到';
    $('[data-clock="run"]', host).textContent = until ? '暫停' : '開始計時';
    if (until && !left) stop();
  };
  host.onclick = ({ target }) => {
    const action = target.dataset.clock;
    if (action === 'run') { if (until) { show(); stop(); } else if (left) { until = Date.now() + left * 1000; tick = setInterval(show, 250); } }
    if (action === 'more') { left += 300; if (until) until += 300000; }
    if (action === 'reset') { stop(); left = minutes * 60; }
    if (action) show();
  };
  return { stop };
}

// 每一段變成幾頁。
export function slidesOf(id, prefs) {
  const lesson = course[id - 1], item = guide[id], group = grouping(prefs.kids), deck = makeDeck({ id, minutes: prefs.minutes, kids: prefs.kids });
  const cover = (host) => { host.innerHTML = `<div class="home">${world}<section class="hero"><p class="which">第 ${id} 堂</p><h1>${lesson.title}</h1></section></div>`; setScene($('.world', host), scenes[id]); };
  const pages = {
    greet: () => [cover, ...greeting(introOf(prefs), group)],
    recap: () => [cover, asking('上次學了什麼？', guide[id - 1]?.close[0], guide[id - 1]?.close[1])],
    story: () => [tale(stories[id].beats)],
    old: () => [lines([item.story.title, ...sentences(item.story.text), item.story.ask], item.story.kind)],
    open: () => [lines(item.open.flatMap(sentences))],
    demo: () => item.demos.map((demo) => (host, end) => {
      host.innerHTML = `<div class="stage"></div><div class="talk"><h1>${demo.title}</h1><p>${demo.say}</p>${demo.ask ? `<p class="q">${demo.ask}</p>` : ''}</div>`;
      return mountDemo($('.stage', host), demo, { coords: true, end });
    }),
    quiz: () => lesson.puzzles.map((puzzle) => (host) => {
      host.innerHTML = `<div class="stage"></div><div class="talk"><p class="where">${puzzle.id}　${group.answer}</p><div class="panel"></div></div>`;
      const mounted = mountPuzzle({ boardHost: $('.stage', host), panel: $('.panel', host), puzzle, coords: true, reveal: true });
      return { stop: () => mounted.destroy() };
    }),
    play: (s) => [...(s.round === 0 && prefs.kids > 1 ? [pairing(prefs.kids, group)] : []), (host) => timer(host, { title: s.name, minutes: s.minutes, where: s.round ? `第 ${s.round + 1} 輪` : '兩個人一起', note: s.round || prefs.kids === 1 ? s.note : '開始前敬禮。下完再敬禮，換人先下。' })],
    rest: (s) => [(host) => timer(host, { title: '喝水，動一動', minutes: s.minutes, where: '休息', note: '回來的時候，先把棋盤擺好。' })],
    close: () => [asking('最後一個問題', item.close[0], item.close[1], '收棋子，互相說謝謝。')],
  };
  return { deck, slides: deck.flatMap((s, part) => pages[s.key](s).map((draw) => ({ part, draw }))) };
}

// 往回翻的時候，停在上一頁的最後一步。
let backwards = false;
export function live(main, { id, at = 0, prefs, onPart }) {
  const { deck, slides } = slidesOf(id, prefs);
  at = Math.min(slides.length - 1, Math.max(0, at));
  const { part, draw } = slides[at];
  onPart(deck[part]);
  main.className = 'live';
  main.innerHTML = `<div class="slide"></div>
    <div class="bar"><a class="close" href="#${id}" aria-label="下課，回到這一堂">${icons.close}</a>
      ${strip(deck, { at: part, link: (k) => `#${id}/live/${slides.findIndex((s) => s.part === k)}` })}
      <button type="button" class="round" data-help aria-label="怎麼用">${icons.help}</button>
      <button type="button" class="round" data-full aria-label="全螢幕">${icons.full}</button>
      <button type="button" class="round" data-turn="-1" aria-label="上一步">${icons.back}</button>
      <button type="button" class="round go-next" data-turn="1" aria-label="下一步">${icons.next}</button></div>`;
  const slide = draw($('.slide', main), backwards) ?? {};
  backwards = false;
  const buttons = () => {
    const more = (by) => (slide.total && slide.step() + by >= 0 && slide.step() + by < slide.total) || slides[at + by];
    main.querySelectorAll('[data-turn]').forEach((b) => { b.disabled = !more(Number(b.dataset.turn)); });
  };
  const turn = (by) => {
    if (slide.go?.(by)) return buttons();
    if (!slides[at + by]) return;
    backwards = by < 0;
    location.hash = `#${id}/live/${at + by}`;
  };
  main.onclick = ({ target }) => {
    if (target.dataset.turn) turn(Number(target.dataset.turn));
    if (target.dataset.go) buttons();
    if (target.dataset.full !== undefined) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  };
  // 簡報筆送的是 PageDown。
  const onKey = (event) => {
    if (event.target.closest?.('input, textarea, .goban, dialog')) return;
    const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    turn(by);
  };
  document.addEventListener('keydown', onKey);
  buttons();
  return () => { document.removeEventListener('keydown', onKey); slide.stop?.(); };
}
