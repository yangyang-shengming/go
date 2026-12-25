import { BLACK, WHITE, PASS, Game, colorName, count, groupAt, groups } from './rules.js';
import { allPuzzles, course, findPuzzle } from './course.js';
import { transform } from './puzzles.js';
import { mountPuzzle } from './puzzle-view.js';
import { createBoard, spotName } from './board.js';
import { levels, lostStones, stateOf } from './robot.js';
import { drills, make } from './makers.js';
import { toSgf } from './sgf.js';
import * as progress from './progress.js';
import { hush } from './speak.js';
import { icons, pebble, scenes, setScene, world } from './pebble.js';
import { meet } from './host.js';
import { playGame, road } from './journey.js';
import { watchWords } from './words.js';

const main = document.querySelector('#main'), $ = (selector, root = main) => root.querySelector(selector);
const data = progress.load();
let mounted = null, leave = null, saveWarned = false;

function keep() {
  if (progress.save(data) || saveWarned) return;
  saveWarned = true;
  const note = document.createElement('p');
  note.className = 'warn';
  note.textContent = '這個瀏覽器不能存紀錄，關掉以後練習會不見。可能是無痕視窗，請換一般視窗打開。';
  main.before(note);
}
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const modes = {
  'capture-1': { mode: 'capture', target: 1, name: '先吃一顆', rule: '先吃到對方一顆棋就贏。' },
  'capture-3': { mode: 'capture', target: 3, name: '先吃三顆', rule: '先吃到對方三顆棋就贏，分幾次吃都可以。' },
  'capture-5': { mode: 'capture', target: 5, name: '先吃五顆', rule: '先吃到對方五顆棋就贏，分幾次吃都可以。' },
  stones: { mode: 'stones', target: 1, name: '數棋子', rule: '下到兩邊都不想下，棋盤上棋子多的贏。' },
  area: { mode: 'area', target: 1, name: '棋子加空點', rule: '下到兩邊都不想下，棋子加上圍住的空點，多的贏。九路白棋先加 7 分，因為黑棋先下比較有利。' },
};
const modeKey = ({ mode, target }) => (mode === 'capture' ? `capture-${target}` : mode);
const modeName = (game) => modes[modeKey(game)]?.name ?? '下棋';

const startOf = (lesson) => lesson.puzzles.find((p) => !data.puzzles[p.id])?.id ?? `${lesson.id}A`;

// ── 第一次來：羊羊老師打招呼，一次一句。
const hello = [
  { say: '嗨，我是羊羊老師。', reply: '嗨！' },
  { say: '歡迎來到圍棋的世界。', reply: '我來了' },
  { say: '這顆棋子，會一直陪你走。', reply: '嗨，棋子', show: (host) => { host.innerHTML = `<div class="friend">${pebble(BLACK, { mood: 'happy' })}</div>`; } },
  { say: '終點在這裡：自己下完一盤棋。', reply: '我想試試', show: (host) => playGame(host) },
  { say: '路有八堂課，一次走一步就好。', reply: '走吧', show: (host) => road(host) },
];
function helloPage(k) {
  const at = hello[k] ? k : 0, last = at === hello.length - 1;
  if (last && !data.prefs.met) { data.prefs.met = true; keep(); }
  leave = meet(main, { ...hello[at], to: last ? `#home/${progress.nextPuzzle(data, course)?.lesson.id ?? 1}` : `#hello/${at + 1}` });
}

// ── 主頁：問今天想做什麼，順便說上次做到哪裡。有紀錄了，才多一顆「紀錄」。左上角回到八種棋共用的入口。
const gamesHome = 'https://yangyang-shengming.github.io/board-hub/';
function menu() {
  const solved = Object.keys(data.puzzles).length, next = progress.nextPuzzle(data, course)?.lesson;
  const choices = [['#home/next', BLACK, 'happy', '闖關', next ? `第 ${next.id} 堂，還有 ${4 - progress.lessonDone(data, next)} 題` : '八堂課都走完了'],
    ['#play', WHITE, 'calm', '下棋', data.draft?.moves.length ? '上一盤還沒下完' : '找小石頭，或兩個人下'],
    ...(solved || data.games.length ? [['#log', BLACK, 'think', '紀錄', `做了 ${solved} 題，下了 ${data.games.length} 盤`]] : [])];
  meet(main, { say: '今天想做什麼？', again: '#hello', top: `<a class="back-games" href="${gamesHome}">${icons.back}回到選棋</a>`, show: (host) => {
    host.innerHTML = `<ul class="choose">${choices.map(([href, color, mood, name, what]) => `<li><a href="${href}">${pebble(color, { mood })}<span><b>${name}</b><small>${what}</small></span></a></li>`).join('')}</ul>`;
  } });
}

// ── 一堂課：一個畫面、一顆按鈕。要換別堂，按「第 N 堂」。
function home(asked) {
  const next = progress.nextPuzzle(data, course), started = Object.keys(data.puzzles).length > 0;
  main.className = 'home';
  main.innerHTML = `${world}<section class="hero"></section>
    <dialog class="lessons" aria-label="選一堂課"><div class="picker"></div>${started ? '<a class="quiet" href="#drill">隨便練一題</a>' : ''}</dialog>`;
  const dialog = $('dialog');
  road($('.picker'), { link: (n) => `#home/${n}`, label: (l) => `第 ${l.id} 堂 ${l.title}，做完 ${progress.lessonDone(data, l)} 題`, done: (l) => progress.lessonDone(data, l) });
  const show = (lesson) => {
    const done = lesson && progress.lessonDone(data, lesson);
    setScene($('.world'), scenes[lesson?.id ?? 2]);
    $('.hero').innerHTML = lesson
      ? `<button type="button" class="which" aria-haspopup="dialog">第 ${lesson.id} 堂</button><h1>${lesson.title}</h1><div class="go"><a class="primary" href="#${startOf(lesson)}">${done === 4 ? '再玩一次' : done ? '繼續' : '開始'}</a></div>`
      : `<button type="button" class="which" aria-haspopup="dialog">八堂課</button><h1>八堂課<wbr>都走完了</h1><div class="go"><a class="primary" href="#play">下一盤棋</a><a class="quiet" href="#drill">隨便練一題</a></div>`;
    $('.which').onclick = () => dialog.showModal();
  };
  dialog.onclick = (event) => {
    const picked = event.target.closest('[data-lesson]');
    if (picked) { event.preventDefault(); history.replaceState(null, '', picked.hash); show(course[picked.dataset.lesson - 1]); }
    if (picked || event.target === dialog) dialog.close();
  };
  show(course[asked - 1] ?? next?.lesson);
}

// ── 闖關題
function puzzlePage(id) {
  const puzzle = findPuzzle(id), lesson = course[puzzle.lesson - 1], index = lesson.puzzles.findIndex((p) => p.id === id);
  frame(`#home/${lesson.id}`, `<ol class="steps" aria-label="第 ${lesson.id} 堂的題目">${lesson.puzzles.map((p, k) => `<li><a href="#${p.id}" class="${data.puzzles[p.id] ? 'done' : ''}" ${k === index ? 'aria-current="step"' : ''} aria-label="第 ${k + 1} 題${data.puzzles[p.id] ? '，做過了' : ''}"></a></li>`).join('')}</ol>`);
  mounted = mountPuzzle({
    boardHost: $('.board-host'), panel: $('.panel'), puzzle,
    onSolved(result) {
      progress.solvePuzzle(data, id, result);
      keep();
      $(`.steps li:nth-child(${index + 1}) a`).classList.add('done');
      const left = lesson.puzzles.filter((p) => !data.puzzles[p.id]), following = lesson.puzzles[index + 1];
      const game = lesson.game, link = `#play/${modeKey(game)}/${game.size}`;
      after(following ? [`#${following.id}`, '下一題'] : left.length ? [`#${left[0].id}`, `還有第 ${lesson.puzzles.indexOf(left[0]) + 1} 題沒做`] : [link, `去下棋：${game.name.split('，')[0]}`],
        !following && !left.length && course[lesson.id] ? [`#home/${lesson.id + 1}`, `先看第 ${lesson.id + 1} 堂`] : null);
    },
  });
}

// 左邊整塊是棋盤，右邊只放這一步要看的字。
function frame(back, head = '') {
  main.className = 'desk';
  main.innerHTML = `<div class="board-host"></div><div class="task"><div class="top"><a class="close" href="${back}" aria-label="離開">${icons.close}</a>${head}</div><div class="panel"></div><div class="after"></div></div>`;
}
function after(primary, second) {
  const link = ([href, text], kind) => `<a class="${kind}" href="${href}">${text}</a>`;
  $('.after').innerHTML = link(primary, 'primary') + (second ? link(second, 'quiet') : '');
}

// ── 無限題：會了哪一堂，就多開一種；另外混進做過的課程題，轉個方向再考一次。
let drillKind = 'mix', drillCount = 0;
function drillPage() {
  const seen = allPuzzles.filter((p) => data.puzzles[p.id]), reached = Math.max(1, ...seen.map((p) => p.lesson));
  const open = Object.keys(drills).filter((kind) => drills[kind].lesson <= reached);
  if (drillKind !== 'mix' && !open.includes(drillKind)) drillKind = 'mix';
  const reviewable = seen.filter((p) => !['open', 'more', 'winner'].includes(p.kind));
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  let puzzle = null, kind = drillKind;
  if (kind === 'mix' && reviewable.length && drillCount % 3 === 2) {
    // 上次錯比較多的先出來。
    const hard = [...reviewable].sort((a, b) => (data.puzzles[b.id].misses ?? 0) - (data.puzzles[a.id].misses ?? 0)).slice(0, 8);
    puzzle = transform(pick(hard), 1 + Math.floor(Math.random() * 15));
    kind = 'review';
  }
  for (let k = 0; !puzzle && k < 5; k++) { if (drillKind === 'mix') kind = pick(open); puzzle = make(kind, Math.floor(Math.random() * 2 ** 31)); }
  const total = Object.values(data.days[progress.today()] ?? {}).length ? data.days[progress.today()].drills ?? 0 : 0;
  frame('#home/next', `<label class="kind"><select aria-label="想練哪一種">${[['mix', '混合'], ...Object.entries(drills).map(([key, d]) => [key, d.name])].map(([key, name]) => {
      const locked = key !== 'mix' && !open.includes(key);
      return `<option value="${key}" ${key === drillKind ? 'selected' : ''} ${locked ? 'disabled' : ''}>${name}${locked ? `（第 ${drills[key].lesson} 堂）` : ''}</option>`;
    }).join('')}</select></label><p class="where">今天 <b class="today">${total}</b> 題</p>`);
  $('.kind select').onchange = ({ target }) => { drillKind = target.value; route(); };
  mounted = mountPuzzle({
    boardHost: $('.board-host'), panel: $('.panel'), puzzle,
    onSolved() {
      drillCount++;
      progress.solveDrill(data, kind);
      keep();
      $('.today').textContent = data.days[progress.today()].drills;
      $('.after').innerHTML = '<button type="button" class="primary">再來一題</button>';
      $('.after button').onclick = () => { route(); main.focus({ preventScroll: true }); };
    },
  });
}

// ── 下棋
const robot = { worker: null, id: 0 };
function askRobot(state, level) {
  robot.worker ??= new Worker(new URL('./robot-worker.js', import.meta.url), { type: 'module' });
  const id = ++robot.id;
  return new Promise((resolve, reject) => {
    robot.worker.onmessage = ({ data: reply }) => { if (reply.id === robot.id) resolve(reply.move); };
    robot.worker.onerror = () => { robot.worker = null; reject(new Error('電腦對手沒有回應')); };
    robot.worker.postMessage({ id, state, level });
  });
}

const stones = { 0: '兩個人', [BLACK]: '你拿黑棋', [WHITE]: '你拿白棋' }, moods = { 1: 'calm', 2: 'sly', 3: 'old' }, hard = { 1: '簡單', 2: '普通', 3: '很強' };

function playSetup(key, size) {
  if (data.draft?.moves.length) return unfinished(key, size);
  const pref = { rival: 1, side: BLACK, size: 7, mode: 'capture-1', ...data.prefs.play, ...(modes[key] && { mode: key }), ...([7, 9].includes(Number(size)) && { size: Number(size) }) };
  const choice = (name, value, title) => `<label><input type="radio" name="${name}" value="${value}" ${String(pref[name]) === String(value) ? 'checked' : ''}><span>${title}</span></label>`;
  main.className = 'pick';
  main.innerHTML = `<h1>找誰下？</h1>
    <ul class="rivals">${levels.map((l) => `<li><button type="button" data-rival="${l.id}" title="${l.about}">${pebble(WHITE, { mood: moods[l.id] })}<b>${l.name}</b><small>${hard[l.id]}</small></button></li>`).join('')}
      <li><button type="button" data-rival="0"><span class="two">${pebble(BLACK, { mood: 'happy' })}${pebble(WHITE, { mood: 'happy' })}</span><b>兩個人</b><small>一起玩</small></button></li></ul>
    <button type="button" class="now" aria-haspopup="dialog"><span></span><b>換玩法</b></button>
    <dialog class="rules" aria-label="換玩法"><form method="dialog">
      <fieldset><legend>怎樣算贏</legend><div class="picks">${Object.entries(modes).map(([k, m]) => choice('mode', k, m.name)).join('')}</div><p class="about"></p></fieldset>
      <fieldset><legend>棋盤</legend><div class="picks">${choice('size', 7, '七路，比較快')}${choice('size', 9, '九路，比較久')}</div></fieldset>
      <fieldset><legend>你拿</legend><div class="picks">${choice('side', BLACK, '黑棋，先下')}${choice('side', WHITE, '白棋，後下')}</div></fieldset>
      <button class="primary">好了</button></form></dialog>`;
  const form = $('form'), dialog = $('dialog');
  const sync = () => {
    Object.assign(pref, { mode: form.mode.value, size: Number(form.size.value), side: Number(form.side.value) });
    $('.about').textContent = modes[pref.mode].rule;
    $('.now span').textContent = `${modes[pref.mode].name}・${pref.size === 7 ? '七路' : '九路'}・${stones[pref.side]}`;
  };
  form.addEventListener('change', sync);
  sync();
  $('.now').onclick = () => dialog.showModal();
  dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
  $('.rivals').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const picked = { ...pref, rival: Number(button.dataset.rival) };
    data.prefs.play = picked;
    const { mode, target } = modes[picked.mode];
    data.draft = { options: { size: picked.size, mode, target, komi: mode === 'area' && picked.size === 9 ? 7 : 0 }, moves: [], rival: picked.rival, side: picked.rival ? picked.side : 0, undone: 0 };
    keep();
    location.hash = '#game';
  });
}

// 上一盤沒下完，就先只問這一件事，免得點到對手把它蓋掉。
function unfinished(key, size) {
  const { rival } = data.draft;
  main.className = 'pick';
  main.innerHTML = `<div class="waiting">${pebble(WHITE, { mood: moods[rival] ?? 'calm' })}</div><h1>上一盤還沒下完</h1><div class="go"><a class="primary" href="#game">接著下</a><button type="button" class="quiet">不要了，開新的一盤</button></div>`;
  $('.quiet').onclick = () => { data.draft = null; keep(); playSetup(key, size); };
}

function gamePage() {
  const draft = data.draft;
  let game;
  try { game = Game.from(draft.options, draft.moves); } catch { data.draft = null; keep(); location.hash = '#play'; return; }
  const { rival, side } = draft, level = levels.find((l) => l.id === rival), rules = modes[modeKey(draft.options)];
  let busy = false, looking = null, aid = data.prefs.aid ?? true, counted = false, alive = true, asking = null;
  frame('#play', `<p class="where">${rules.name}</p>`);
  const pips = game.mode === 'capture' ? game.target : 0;
  const board = createBoard($('.board-host'), { size: game.size, onPoint: tap });
  $('.panel').innerHTML = `<div class="bowls">${[BLACK, WHITE].map((c) => `<div class="bowl" data-color="${c}"><span class="face">${pebble(c, { mood: level && c !== side ? moods[rival] : 'calm' })}</span><b>${level ? (c === side ? '你' : level.name) : colorName(c)}</b><small></small></div>`).join('')}</div>
    <p class="say" role="status" aria-live="polite"></p><div class="actions"></div>`;
  $('.panel').addEventListener('click', (event) => ({ pass: () => move(PASS), undo, aid: toggleAid, again, resume: carryOn, count: settle })[event.target.closest('button')?.dataset.do]?.());
  leave = () => { alive = false; robot.id++; };
  update((game.moves.length ? '' : rules.rule) + turnText());
  if (game.over) finish(); else robotTurn();

  function turnText() { return level ? (game.turn === side ? `輪到你，你是${colorName(side)}。` : `${level.name}在想……`) : `輪到${colorName(game.turn)}。`; }
  function tell(text, tone = '') { const say = $('.say'); if (say) { say.textContent = text; say.dataset.tone = tone; } }

  function update(text, tone, extra = {}) {
    const marks = {};
    if (aid && !game.over) groups(game.cells, game.size).filter((g) => g.libs.length === 1).forEach((g) => g.stones.forEach((s) => { marks[s] = 'danger'; }));
    board.render({ cells: game.cells, last: game.last, turn: game.over || busy ? 0 : game.turn, breath: looking !== null && game.cells[looking] ? [groupAt(game.cells, game.size, looking)] : [], ...extra, marks: { ...marks, ...extra.marks } });
    main.querySelectorAll('.bowl').forEach((bowl) => {
      const color = Number(bowl.dataset.color);
      bowl.classList.toggle('now', !game.over && game.turn === color);
      $('small', bowl).innerHTML = pips ? `<span class="pips" role="img" aria-label="吃了 ${game.caps[color]} 顆，要吃 ${pips} 顆">${Array.from({ length: pips }, (_, k) => `<i class="${k < game.caps[color] ? 'on' : ''}"></i>`).join('')}</span>` : `吃了 ${game.caps[color]} 顆`;
    });
    if (text !== undefined) tell(text, tone);
    const over = Boolean(game.over) && !asking;
    $('.actions').innerHTML = asking ? '<button type="button" class="primary" data-do="resume">繼續下</button><button type="button" data-do="count">就這樣數</button>'
      : over ? '<button type="button" data-do="again">再下一盤</button>'
        : `<button type="button" data-do="undo" ${busy || !game.moves.length ? 'disabled' : ''}>退回</button><button type="button" data-do="pass" ${busy ? 'disabled' : ''}>這一手不下</button><button type="button" class="switch" role="switch" data-do="aid" aria-checked="${aid}">危險提醒</button>`;
  }

  function tap(i) {
    if (busy || game.over) return;
    if (game.cells[i]) {
      looking = looking === i ? null : i;
      const group = groupAt(game.cells, game.size, i);
      return update(looking === null ? turnText() : `這一隊有 ${group.stones.length} 顆棋子，${group.libs.length} 口氣。`);
    }
    move(i);
  }

  function move(i) {
    if (busy || game.over) return;
    const who = game.turn, result = game.play(i);
    looking = null;
    if (!result.ok) {
      const why = { suicide: '放在這裡一口氣也沒有，不能下。', repeat: '這是打劫，不能馬上搶回來。先下別的地方。' }[result.reason] ?? '這裡不能下。';
      return update(why, 'watch', { marks: { [i]: 'no' } });
    }
    record();
    if (game.over) return finish();
    update(narrate(who, i, result.captured.length));
    robotTurn();
  }

  function narrate(who, i, taken) {
    const name = level && who !== side ? level.name : level ? '你' : colorName(who);
    if (i === PASS) return `${name}這一手不下。${level && who !== side ? '你也不下的話，這盤就結束。' : level ? '' : `${turnText()}`}`;
    if (taken) return `${name}吃了 ${taken} 顆。${level && who === side ? '' : turnText()}`;
    return turnText();
  }

  async function robotTurn() {
    if (!level || game.over || game.turn === side) return;
    busy = true;
    update();
    const started = performance.now();
    let i;
    try { i = await askRobot(stateOf(game), rival); } catch {
      if (!alive) return;
      busy = false;
      return update('電腦對手沒有回應。請重新整理，這盤棋會留著。', 'watch');
    }
    await new Promise((done) => setTimeout(done, Math.max(0, 550 - (performance.now() - started))));
    if (!alive) return;
    busy = false;
    const who = game.turn, result = game.play(i);
    record();
    if (game.over) return finish();
    update(narrate(who, i, result.captured?.length));
  }

  function undo() {
    if (busy) return;
    // 和電腦下的時候，退回到自己上一次下以前。
    let steps = 1;
    if (level) while (steps < game.moves.length && (game.moves.length - steps) % 2 !== (side === BLACK ? 0 : 1)) steps++;
    game.undo(steps);
    draft.undone++;
    looking = null;
    record();
    update(turnText());
    robotTurn();
  }
  function toggleAid() { aid = !aid; data.prefs.aid = aid; keep(); update(aid ? '只剩一口氣的棋子會有紅圈。' : '紅圈關掉了，要自己數氣。'); }
  function record() { draft.moves = game.moves.slice(); keep(); }
  function again() { data.draft = { ...draft, moves: [], undone: 0 }; keep(); route(); }
  function carryOn() { asking = null; game.resume(); update('好，繼續下。' + turnText()); robotTurn(); }
  function settle() { asking = null; finish(true); }

  function finish(sure = false) {
    if (!sure && game.over.by === 'pass' && game.mode !== 'capture' && !counted) {
      const lost = lostStones(stateOf(game));
      if (lost.length) {
        asking = lost;
        return update(`先別數。有記號的 ${lost.length} 顆棋子好像救不回來了，可是還在棋盤上，會被算進去。要先把它們吃掉嗎？`, 'watch', { marks: Object.fromEntries(lost.map((i) => [i, 'show'])) });
      }
    }
    counted = true;
    const { winner, by } = game.over;
    if (winner) $(`.bowl[data-color="${winner}"] .face`).innerHTML = pebble(winner, { mood: 'happy' });
    const name = winner && (level ? (winner === side ? '你' : level.name) : colorName(winner));
    let text = winner ? `${name}贏了。` : '平手。';
    if (by === 'capture') text += `先吃到 ${game.target} 顆。`;
    else if (game.mode === 'capture') text += `兩邊都不下了，黑棋吃了 ${game.caps[1]} 顆，白棋吃了 ${game.caps[2]} 顆。`;
    else {
      const total = count(game.cells, game.size);
      text += game.mode === 'stones' ? `黑棋 ${total.stones[1]} 顆，白棋 ${total.stones[2]} 顆。`
        : `黑棋 ${total.stones[1]} 顆加 ${total.land[1]} 個空點，共 ${total.sum[1]}。白棋 ${total.stones[2]} 顆加 ${total.land[2]} 個空點${game.komi ? `，再加 ${game.komi}` : ''}，共 ${total.sum[2] + game.komi}。`;
    }
    const id = Date.now().toString(36);
    progress.addGame(data, { id, at: new Date().toISOString(), ...game.options, moves: game.moves.slice(), rival, side, undone: draft.undone, winner, notes: {} });
    data.draft = null;
    keep();
    update(text, winner && level && winner !== side ? '' : 'good', game.mode === 'area' && by === 'pass' ? { owner: count(game.cells, game.size).owner } : {});
    after([`#log/${id}`, '走回去看這盤'], null);
    leave = null;
  }
}

// ── 我的紀錄
const stamp = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const rivalName = (game) => levels.find((l) => l.id === game.rival)?.name;
function outcome(game) {
  if (!game.winner) return '平手';
  return game.rival ? (game.winner === game.side ? '贏' : '輸') : `${colorName(game.winner)}贏`;
}

function logPage() {
  main.className = 'log';
  const days = Array.from({ length: 14 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 13 + k); return progress.today(d); });
  const count14 = days.filter((day) => Object.values(data.days[day] ?? {}).some(Boolean)).length;
  main.innerHTML = `<h1>${count14 ? `最近玩了 ${count14} 天` : '從今天開始'}</h1>
    <ul class="days" aria-label="最近十四天">${days.map((day) => { const n = Object.values(data.days[day] ?? {}).reduce((a, b) => a + b, 0); return `<li class="${n ? 'on' : ''}" title="${day}：${n ? `練習 ${n} 次` : '沒有練習'}"><span>${Number(day.slice(8))}</span></li>`; }).join('')}</ul>
    <section class="sheet-box"><h2>下過的棋</h2>${data.games.length ? `<ul class="games">${data.games.map((g) => `<li><a href="#log/${g.id}">${pebble(g.rival ? WHITE : BLACK, { mood: g.rival ? moods[g.rival] : 'happy' })}<span><b>${g.rival ? `和${rivalName(g)}` : '兩個人'}</b><small>${modeName(g)}・${stamp(g.at)}${Object.keys(g.notes ?? {}).length ? '・有寫想法' : ''}</small></span><strong>${outcome(g)}</strong></a></li>`).join('')}</ul>` : '<p class="empty">下完一盤，就會記在這裡。</p>'}
      <details><summary>給老師看</summary><p>這段文字只有數字和你寫的想法。要不要傳給老師，由你和家人決定。</p><textarea class="report" readonly rows="6" aria-label="練習紀錄文字"></textarea><div class="actions"><button type="button" data-do="copy">複製文字</button></div></details>
      <details><summary>換裝置或備份</summary><p>紀錄只存在這台裝置，不會上傳。</p><div class="actions"><button type="button" data-do="export">存成檔案</button><label class="file">從檔案讀回來<input type="file" accept=".json,application/json"></label><button type="button" data-do="wipe" class="danger">全部清掉</button></div><p class="say" role="status" aria-live="polite"></p></details></section>`;
  $('.report').value = progress.report(data, course);
  const tell = (text, tone = '') => { $('.say').textContent = text; $('.say').dataset.tone = tone; };
  $('[data-do="copy"]').onclick = async (event) => {
    try { await navigator.clipboard.writeText($('.report').value); event.target.textContent = '複製好了'; } catch { $('.report').select(); event.target.textContent = '已選取，請按複製'; }
  };
  $('[data-do="export"]').onclick = () => download(`圍棋練習紀錄_${progress.today()}.json`, JSON.stringify(data));
  $('[data-do="wipe"]').onclick = () => {
    if (!confirm('題目、對局和想法都會清掉，不能復原。要先「存成檔案」嗎？按「確定」就直接清掉。')) return;
    Object.assign(data, progress.clean({ version: 1 })); keep(); route();
  };
  $('input[type="file"]').onchange = async (event) => {
    let incoming = null;
    try { incoming = progress.clean(JSON.parse(await event.target.files[0].text())); } catch { /* 下面會說明 */ }
    if (!incoming) return tell('這個檔案不是圍棋練習紀錄，沒有改動任何東西。', 'watch');
    Object.assign(data, progress.merge(data, incoming)); keep(); route();
    $('.file').closest('details').open = true;
    tell('讀回來了，和這台裝置的紀錄合在一起。', 'good');
  };
}

function download(name, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

function replayPage(id) {
  const saved = data.games.find((g) => g.id === id);
  if (!saved) { location.hash = '#log'; return; }
  const total = saved.moves.length;
  let step = Number(Object.keys(saved.notes ?? {})[0]) || total;
  frame('#log', `<p class="where">${saved.rival ? `和${rivalName(saved)}` : '兩個人'}・${outcome(saved)}</p>`);
  const board = createBoard($('.board-host'), { size: saved.size });
  $('.panel').innerHTML = `
    <h2 class="move" aria-live="polite"></h2>
    <div class="scrub"><button type="button" class="round" data-go="-1" aria-label="上一手">${icons.back}</button><input type="range" min="0" max="${total}" aria-label="第幾手"><button type="button" class="round" data-go="1" aria-label="下一手">${icons.next}</button></div>
    <form><label for="note">這一手，你在想什麼？</label><div class="chips">${['我得意的一手', '這裡沒看到危險', '重來的話想換地方'].map((t) => `<button type="button">${t}</button>`).join('')}</div>
      <textarea id="note" rows="2" maxlength="200"></textarea><div class="actions"><button class="primary">記下來</button><button type="button" class="quiet" data-do="sgf">存成棋譜檔</button></div></form>
    <p class="say" role="status" aria-live="polite"></p><ul class="noted"></ul>`;
  const range = $('input[type="range"]'), note = $('#note');
  const show = () => {
    const game = Game.from(saved, saved.moves.slice(0, step)), i = saved.moves[step - 1], who = step % 2 ? BLACK : WHITE;
    board.render({ cells: game.cells, last: game.last, still: false });
    range.value = step;
    $('.move').textContent = step ? `第 ${step} 手　${colorName(who)}${i === PASS ? '這一手不下' : `下在 ${spotName(i, saved.size)}`}${game.lastCaptured.length ? `，吃了 ${game.lastCaptured.length} 顆` : ''}` : '還沒開始下';
    note.value = saved.notes[step] ?? '';
    note.disabled = !step;
    $('.noted').innerHTML = Object.entries(saved.notes).map(([k, text]) => `<li><button type="button" data-step="${k}">第 ${k} 手</button> ${escape(text)}</li>`).join('');
  };
  const go = (to) => { step = Math.min(total, Math.max(0, to)); $('.say').textContent = ''; show(); };
  range.oninput = () => go(Number(range.value));
  $('.panel').addEventListener('click', ({ target }) => {
    if (target.dataset.go) go(step + Number(target.dataset.go));
    if (target.dataset.step) go(Number(target.dataset.step));
    if (target.closest('.chips') && target.type === 'button' && step) { note.value = [note.value, target.textContent].filter(Boolean).join('，'); note.focus(); }
    if (target.dataset.do === 'sgf') {
      const names = saved.rival ? { [saved.side]: '我', [3 - saved.side]: rivalName(saved) } : { 1: '黑棋', 2: '白棋' };
      download(`圍棋_${saved.at.slice(0, 10)}_${saved.id}.sgf`, toSgf({ ...saved, black: names[1], white: names[2], date: saved.at.slice(0, 10), rule: modeName(saved) }));
    }
  });
  $('form').onsubmit = (event) => {
    event.preventDefault();
    const text = note.value.trim();
    if (text) saved.notes[step] = text; else delete saved.notes[step];
    keep(); show();
    $('.say').textContent = text ? '記下來了。' : '這一手沒有寫東西。';
  };
  show();
}

// ── 換頁
function route() {
  mounted?.destroy(); mounted = null;
  leave?.(); leave = null;
  hush();
  const [page, a, b] = decodeURIComponent(location.hash.slice(1) || 'home').split('/');
  const known = { home: () => (a ? home(Number(a)) : data.prefs.met ? menu() : helloPage(0)), hello: () => helloPage(Number(a)), drill: drillPage, play: () => playSetup(a, b), game: () => (data.draft ? gamePage() : playSetup()), log: () => (a ? replayPage(a) : logPage()) };
  if (findPuzzle(page)) puzzlePage(page); else (known[page] ?? known.home)();
  document.body.dataset.page = main.className.split(' ')[0];
}
addEventListener('hashchange', () => { if (location.hash === '#main') return; route(); scrollTo(0, 0); });
watchWords();
route();
