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

// ── 闖關首頁：八堂課就是一張棋譜，做過的那一手才會落在棋盤上。
const kifu = [[2, 4], [4, 2], [4, 4], [2, 2], [1, 3], [5, 3], [3, 5], [3, 1]];

function home() {
  const next = progress.nextPuzzle(data, course), started = Object.keys(data.puzzles).length;
  main.className = 'home';
  main.innerHTML = `
    <section class="map" aria-label="八堂課的地圖">
      <div class="goban-wrap" style="--size:7"><div class="goban kifu">${Array.from({ length: 49 }, (_, i) => {
        const r = Math.floor(i / 7), c = i % 7, k = kifu.findIndex(([a, b]) => a === r && b === c), lesson = course[k];
        const edge = [r === 0 && 'top', r === 6 && 'bottom', c === 0 && 'left', c === 6 && 'right'].filter(Boolean).join(' ');
        if (!lesson) return `<span class="point ${edge}"></span>`;
        const done = progress.lessonDone(data, lesson);
        return `<a class="point ${edge} ${done ? '' : 'todo'} ${next?.lesson === lesson ? 'next' : ''}" data-stone="${k % 2 ? 2 : 1}" href="#${lesson.puzzles.find((p) => !data.puzzles[p.id])?.id ?? lesson.id + 'A'}" aria-label="第 ${lesson.id} 堂 ${lesson.title}，做完 ${done} 題"><b class="stone">${lesson.id}</b></a>`;
      }).join('')}</div></div>
    </section>
    <section class="side">
      <h1>${next ? (started ? '接著下' : '第一手，從這裡開始') : '八堂課都走完了'}</h1>
      ${next ? `<p class="lead"><strong>第 ${next.lesson.id} 堂　${next.lesson.title}</strong>${next.lesson.can}</p>
        <a class="primary" href="#${next.puzzle.id}">${started ? `做第 ${next.lesson.puzzles.indexOf(next.puzzle) + 1} 題` : '開始第一題'}</a>`
      : '<p class="lead">可以去無限題保持手感，或是找人下一盤。</p><a class="primary" href="#play">下一盤棋</a>'}
      <ol class="lessons">${course.map((lesson) => {
        const done = progress.lessonDone(data, lesson);
        return `<li><a href="#${lesson.puzzles.find((p) => !data.puzzles[p.id])?.id ?? lesson.id + 'A'}"><b class="chip ${lesson.id % 2 ? 'black' : 'white'}">${lesson.id}</b><span>${lesson.title}</span><small>${done === 4 ? '做完了' : done ? `${done} / 4` : ''}</small></a></li>`;
      }).join('')}</ol>
    </section>`;
}

// ── 闖關題
function puzzlePage(id) {
  const puzzle = findPuzzle(id), lesson = course[puzzle.lesson - 1], index = lesson.puzzles.findIndex((p) => p.id === id);
  frame(`<p class="where">第 ${lesson.id} 堂　${lesson.title}</p>
    <ol class="steps" aria-label="這一堂的題目">${lesson.puzzles.map((p, k) => `<li><a href="#${p.id}" class="${data.puzzles[p.id] ? 'done' : ''}" ${k === index ? 'aria-current="step"' : ''} aria-label="第 ${k + 1} 題${data.puzzles[p.id] ? '，做過了' : ''}">${k + 1}</a></li>`).join('')}</ol>`);
  mounted = mountPuzzle({
    boardHost: $('.board-host'), panel: $('.panel'), puzzle,
    onSolved(result) {
      progress.solvePuzzle(data, id, result);
      keep();
      $(`.steps li:nth-child(${index + 1}) a`).classList.add('done');
      const left = lesson.puzzles.filter((p) => !data.puzzles[p.id]), following = lesson.puzzles[index + 1];
      const game = lesson.game, link = `#play/${modeKey(game)}/${game.size}`;
      after(following ? [`#${following.id}`, '下一題'] : left.length ? [`#${left[0].id}`, `還有第 ${lesson.puzzles.indexOf(left[0]) + 1} 題沒做`] : [link, `去下棋：${game.name.split('，')[0]}`],
        !following && !left.length && course[lesson.id] ? [`#${course[lesson.id].puzzles[0].id}`, `先看第 ${lesson.id + 1} 堂`] : null);
    },
  });
}

function frame(head) {
  main.className = 'desk';
  main.innerHTML = `<div class="board-host"></div><div class="task">${head}<div class="panel"></div><div class="after"></div></div>`;
}
function after(primary, second) {
  const link = ([href, text], kind) => `<a class="${kind}" href="${href}">${text}</a>`;
  $('.after').innerHTML = link(primary, 'primary') + (second ? link(second, 'plain') : '');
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
  frame(`<p class="where">無限題　今天做了 <b class="today">${total}</b> 題</p>
    <div class="tabs" role="group" aria-label="想練哪一種">${[['mix', '混合'], ...Object.entries(drills).map(([key, d]) => [key, d.name])].map(([key, name]) => {
      const locked = key !== 'mix' && !open.includes(key);
      return `<button type="button" data-kind="${key}" aria-pressed="${key === drillKind}" ${locked ? `disabled title="做到第 ${drills[key].lesson} 堂就會打開"` : ''}>${name}${locked ? `<small>第 ${drills[key].lesson} 堂</small>` : ''}</button>`;
    }).join('')}</div>`);
  $('.tabs').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) { drillKind = button.dataset.kind; route(); }
  });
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

function playSetup(key, size) {
  const pref = { rival: 1, side: BLACK, size: 7, mode: 'capture-1', ...data.prefs.play, ...(modes[key] && { mode: key }), ...([7, 9].includes(Number(size)) && { size: Number(size) }) };
  main.className = 'setup';
  const choice = (name, value, title, about = '') => `<label><input type="radio" name="${name}" value="${value}" ${String(pref[name]) === String(value) ? 'checked' : ''}><span><b>${title}</b>${about && `<small>${about}</small>`}</span></label>`;
  main.innerHTML = `<form><h1>下一盤棋</h1>
    ${data.draft ? '<p class="resume">上一盤還沒下完。<button type="button" class="stone-button" data-resume>接著下</button></p>' : ''}
    <fieldset><legend>和誰下</legend><div class="picks">${levels.map((l) => choice('rival', l.id, l.name, l.about)).join('')}${choice('rival', 0, '兩個人', '輪流用這台裝置')}</div></fieldset>
    <fieldset><legend>怎樣算贏</legend><div class="picks">${Object.entries(modes).map(([k, m]) => choice('mode', k, m.name, m.rule)).join('')}</div></fieldset>
    <div class="pair"><fieldset><legend>棋盤</legend><div class="picks">${choice('size', 7, '七路', '一盤比較快')}${choice('size', 9, '九路', '一盤比較長')}</div></fieldset>
    <fieldset class="side-pick"><legend>你拿</legend><div class="picks">${choice('side', BLACK, '黑棋', '先下')}${choice('side', WHITE, '白棋', '後下')}</div></fieldset></div>
    <button class="primary">開始</button></form>`;
  const form = $('form'), sync = () => { $('.side-pick').hidden = form.rival.value === '0'; };
  form.addEventListener('change', sync);
  sync();
  $('[data-resume]')?.addEventListener('click', () => { location.hash = '#game'; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const picked = { rival: Number(form.rival.value), side: Number(form.side.value), size: Number(form.size.value), mode: form.mode.value };
    data.prefs.play = picked;
    const { mode, target } = modes[picked.mode];
    data.draft = { options: { size: picked.size, mode, target, komi: mode === 'area' && picked.size === 9 ? 7 : 0 }, moves: [], rival: picked.rival, side: picked.rival ? picked.side : 0, undone: 0 };
    keep();
    location.hash = '#game';
  });
}

function gamePage() {
  const draft = data.draft;
  let game;
  try { game = Game.from(draft.options, draft.moves); } catch { data.draft = null; keep(); location.hash = '#play'; return; }
  const { rival, side } = draft, level = levels.find((l) => l.id === rival), rules = modes[modeKey(draft.options)];
  let busy = false, looking = null, aid = data.prefs.aid ?? true, counted = false, alive = true, asking = null;
  frame(`<p class="where">${level ? `和${level.name}下` : '兩個人下'}　${rules.name}</p><p class="rule">${rules.rule}</p>`);
  const board = createBoard($('.board-host'), { size: game.size, onPoint: tap });
  $('.panel').innerHTML = `<div class="bowls">${[BLACK, WHITE].map((c) => `<div class="bowl" data-color="${c}"><b class="chip ${c === BLACK ? 'black' : 'white'}"></b><span>${colorName(c)}${level ? (c === side ? '（你）' : `（${level.name}）`) : ''}</span><small></small></div>`).join('')}</div>
    <p class="say" role="status" aria-live="polite"></p><div class="actions"></div>`;
  $('.panel').addEventListener('click', (event) => ({ pass: () => move(PASS), undo, aid: toggleAid, quit, again, resume: carryOn, count: settle })[event.target.closest('button')?.dataset.do]?.());
  leave = () => { alive = false; robot.id++; };
  update(turnText());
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
      $('small', bowl).textContent = `吃了 ${game.caps[color]} 顆`;
    });
    if (text !== undefined) tell(text, tone);
    const over = Boolean(game.over) && !asking;
    $('.actions').innerHTML = asking ? '<button type="button" class="primary" data-do="resume">繼續下</button><button type="button" data-do="count">就這樣數</button>'
      : over ? '<button type="button" data-do="again">再下一盤</button>'
        : `<button type="button" data-do="pass" ${busy ? 'disabled' : ''}>這一手不下</button><button type="button" data-do="undo" ${busy || !game.moves.length ? 'disabled' : ''}>退回</button><button type="button" data-do="aid" aria-pressed="${aid}">危險提醒</button><button type="button" data-do="quit">不下了</button>`;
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
  function quit() {
    if (game.moves.length > 6 && !confirm('這盤還沒下完，真的不下了嗎？')) return;
    data.draft = null; keep(); location.hash = '#play';
  }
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
    const { winner, by } = game.over, name = winner && (level ? (winner === side ? '你' : level.name) : colorName(winner));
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
  const solved = Object.keys(data.puzzles).length, drilled = Object.values(data.drills).reduce((a, b) => a + b, 0);
  const days = Array.from({ length: 14 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 13 + k); return progress.today(d); });
  main.innerHTML = `<h1>我的紀錄</h1>
    <p class="totals">課程題 <b>${solved}</b> / 32　無限題 <b>${drilled}</b>　對局 <b>${data.games.length}</b> 盤</p>
    <ul class="days" aria-label="最近十四天">${days.map((day) => { const n = Object.values(data.days[day] ?? {}).reduce((a, b) => a + b, 0); return `<li class="${n ? 'on' : ''}" title="${day}：${n ? `練習 ${n} 次` : '沒有練習'}"><span>${Number(day.slice(8))}</span></li>`; }).join('')}</ul>
    <section><h2>下過的棋</h2>${data.games.length ? `<ul class="games">${data.games.map((g) => `<li><a href="#log/${g.id}"><b>${outcome(g)}</b><span>${g.rival ? `和${rivalName(g)}` : '兩個人'}　${modeName(g)}　${g.size}路　${g.moves.length}手</span><small>${stamp(g.at)}${Object.keys(g.notes ?? {}).length ? '　有寫想法' : ''}</small></a></li>`).join('')}</ul>` : '<p>還沒有對局。下完一盤就會自動記在這裡。</p><a class="plain" href="#play">去下棋</a>'}</section>
    <section><h2>給老師看</h2><p>這段文字只有數字和你寫的想法。要不要傳給老師，由你和家人決定。</p><textarea class="report" readonly rows="6" aria-label="練習紀錄文字"></textarea><div class="actions"><button type="button" data-do="copy">複製文字</button></div></section>
    <section><h2>換裝置或備份</h2><div class="actions"><button type="button" data-do="export">存成檔案</button><label class="file">從檔案讀回來<input type="file" accept=".json,application/json"></label><button type="button" data-do="wipe" class="quiet">全部清掉</button></div><p class="say" role="status" aria-live="polite"></p></section>`;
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
  frame(`<p class="where">${stamp(saved.at)}　${saved.rival ? `和${rivalName(saved)}` : '兩個人'}　${modeName(saved)}　${outcome(saved)}</p>`);
  const board = createBoard($('.board-host'), { size: saved.size });
  $('.panel').innerHTML = `
    <h2 class="move" aria-live="polite"></h2>
    <div class="scrub"><button type="button" class="round" data-go="-1" aria-label="上一手">◀</button><input type="range" min="0" max="${total}" aria-label="第幾手"><button type="button" class="round" data-go="1" aria-label="下一手">▶</button></div>
    <form><label for="note">這一手，你當時在想什麼？</label><div class="tabs chips">${['我得意的一手', '這裡沒看到危險', '重來的話想換地方'].map((t) => `<button type="button">${t}</button>`).join('')}</div>
      <textarea id="note" rows="3" maxlength="200"></textarea><div class="actions"><button class="primary">記下來</button><button type="button" data-do="sgf">存成棋譜檔</button></div></form>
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
  const known = { home, drill: drillPage, play: () => playSetup(a, b), game: () => (data.draft ? gamePage() : playSetup()), log: () => (a ? replayPage(a) : logPage()) };
  if (findPuzzle(page)) puzzlePage(page); else (known[page] ?? home)();
  const nav = findPuzzle(page) || !known[page] ? 'home' : page === 'game' ? 'play' : page;
  document.querySelectorAll('[data-nav]').forEach((link) => { if (link.dataset.nav === nav) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
}
addEventListener('hashchange', () => { if (location.hash === '#main') return; route(); scrollTo(0, 0); });
route();
